import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { del, get, put } from "@vercel/blob";

/**
 * Invoice files. Dubbl stored receipts on S3 (lib/s3.ts). This keeps that
 * backend and adds Vercel Blob, which is the straightforward store on Vercel.
 * Local disk is only for development.
 */

const MAX_BYTES = 8 * 1024 * 1024;

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export type StoredInvoice = {
  key: string;
  name: string;
  contentType: string;
};

export type StorageMode = "blob" | "s3" | "local";

export function storageMode(): StorageMode {
  if (process.env.BLOB_READ_WRITE_TOKEN) return "blob";
  if (
    process.env.S3_BUCKET &&
    process.env.S3_ACCESS_KEY_ID &&
    process.env.S3_SECRET_ACCESS_KEY
  ) {
    return "s3";
  }
  return "local";
}

function normalizeType(type: string, filename: string): string | null {
  const lower = type.toLowerCase();
  if (lower === "image/jpg") return "image/jpeg";
  if (ALLOWED_TYPES.has(lower)) return lower;
  const ext = path.extname(filename).toLowerCase();
  const fromExt: Record<string, string> = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
  };
  return fromExt[ext] ?? null;
}

function extensionFor(contentType: string): string {
  switch (contentType) {
    case "application/pdf":
      return ".pdf";
    case "image/jpeg":
      return ".jpg";
    case "image/png":
      return ".png";
    case "image/webp":
      return ".webp";
    case "image/gif":
      return ".gif";
    default:
      return "";
  }
}

function localRoot(): string {
  return path.resolve(process.cwd(), process.env.LOCAL_UPLOAD_DIR || "./data/invoices");
}

function assertLocalAllowed() {
  if (process.env.VERCEL) {
    throw new Error(
      "Invoice storage is not configured. Set BLOB_READ_WRITE_TOKEN or the S3_* variables."
    );
  }
}

function s3Client() {
  return new S3Client({
    region: process.env.S3_REGION || "us-east-1",
    endpoint: process.env.S3_ENDPOINT || undefined,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
    },
    forcePathStyle: Boolean(process.env.S3_ENDPOINT),
  });
}

export async function saveInvoice(file: File): Promise<StoredInvoice> {
  if (file.size === 0) throw new Error("The invoice file is empty.");
  if (file.size > MAX_BYTES) throw new Error("Invoice files must be 8 MB or smaller.");

  const contentType = normalizeType(file.type, file.name);
  if (!contentType) {
    throw new Error("Upload a PDF or an image (JPEG, PNG, WebP, or GIF).");
  }

  const safeName = path.basename(file.name).slice(0, 180) || `invoice${extensionFor(contentType)}`;
  const key = `invoices/${randomUUID()}${extensionFor(contentType)}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  const mode = storageMode();

  if (mode === "blob") {
    const blob = await put(key, bytes, {
      access: "private",
      token: process.env.BLOB_READ_WRITE_TOKEN,
      contentType,
    });
    return { key: blob.pathname || blob.url, name: safeName, contentType };
  }

  if (mode === "s3") {
    await s3Client().send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: key,
        Body: bytes,
        ContentType: contentType,
      })
    );
    return { key, name: safeName, contentType };
  }

  assertLocalAllowed();
  const destination = path.join(localRoot(), key);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
  return { key, name: safeName, contentType };
}

export async function readInvoice(key: string): Promise<Buffer> {
  if (!key || key.includes("..") || path.isAbsolute(key)) {
    throw new Error("Invalid invoice key.");
  }
  const mode = storageMode();

  if (mode === "blob") {
    const result = await get(key, {
      access: "private",
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    if (!result || result.statusCode !== 200 || !result.stream) {
      throw new Error("Invoice file not found.");
    }
    const reader = result.stream.getReader();
    const chunks: Uint8Array[] = [];
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(next.value);
    }
    return Buffer.concat(chunks);
  }

  if (mode === "s3") {
    const response = await s3Client().send(
      new GetObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: key,
      })
    );
    if (!response.Body) throw new Error("Invoice file not found.");
    return Buffer.from(await response.Body.transformToByteArray());
  }

  assertLocalAllowed();
  const full = path.join(localRoot(), key);
  if (!full.startsWith(localRoot())) throw new Error("Invalid invoice key.");
  return readFile(full);
}

export async function deleteInvoice(key: string | null | undefined): Promise<void> {
  if (!key) return;
  const mode = storageMode();
  try {
    if (mode === "blob") {
      await del(key, { token: process.env.BLOB_READ_WRITE_TOKEN });
      return;
    }
    if (mode === "s3") {
      await s3Client().send(
        new DeleteObjectCommand({
          Bucket: process.env.S3_BUCKET,
          Key: key,
        })
      );
      return;
    }
    if (process.env.VERCEL) return;
    const full = path.join(localRoot(), key);
    if (full.startsWith(localRoot())) await unlink(full);
  } catch (error) {
    console.error("Could not delete invoice file:", error);
  }
}
