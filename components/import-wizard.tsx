"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { importFile, type ImportFormState } from "@/lib/import-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: ImportFormState = { error: null, rows: [] };

export function ImportWizard({ entity }: { entity: string }) {
  const fileRef = useRef<File | null>(null);
  const [fileLabel, setFileLabel] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const bound = importFile.bind(null, entity);
  const [state, dispatch, pending] = useActionState(async (prev: ImportFormState, formData: FormData) => {
    const incoming = formData.get("file");
    if (incoming instanceof File && incoming.size > 0) fileRef.current = incoming;
    if (fileRef.current) formData.set("file", fileRef.current);
    return bound(prev, formData);
  }, initial);
  const valid = state.rows.filter((row) => row.status === "ok").length;
  const invalid = state.rows.length - valid;

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const incoming = formData.get("file");
        const file = incoming instanceof File && incoming.size > 0 ? incoming : fileRef.current;
        if (!file || file.size === 0) {
          setFileError("Choose a CSV or Excel file.");
          return;
        }
        const lower = file.name.toLowerCase();
        if (!lower.endsWith(".csv") && !lower.endsWith(".xlsx")) {
          setFileError("Upload a .csv or .xlsx file.");
          return;
        }
        if (file.size > 2_000_000) {
          setFileError("Import files must be 2 MB or smaller.");
          return;
        }
        setFileError(null);
        formData.set("file", file);
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const intent = submitter instanceof HTMLButtonElement ? submitter.value : "preview";
        formData.set("intent", intent || "preview");
        startTransition(() => {
          dispatch(formData);
        });
      }}
    >
      {state.error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      ) : null}
      <div className="grid gap-2">
        <Label htmlFor="file">CSV or Excel file</Label>
        <Input
          id="file"
          name="file"
          type="file"
          accept=".csv,.xlsx,text/csv"
          className="h-11"
          onChange={(event) => {
            const next = event.target.files?.[0];
            if (next) {
              fileRef.current = next;
              setFileLabel(next.name);
              setFileError(null);
            }
          }}
        />
        {fileLabel ? (
          <p className="text-sm">
            Selected file: <span className="font-medium">{fileLabel}</span>. It stays attached if the check fails, even if this box looks empty.
          </p>
        ) : null}
        {fileError ? (
          <p role="alert" className="text-xs text-red-700">
            {fileError}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="intent" value="preview" variant="secondary" loading={pending} loadingText="Checking...">
          Check file
        </Button>
        {valid > 0 ? (
          <Button type="submit" name="intent" value="commit" formNoValidate loading={pending} loadingText="Importing...">
            Import {valid} valid {valid === 1 ? "row" : "rows"}
          </Button>
        ) : null}
      </div>
      {state.rows.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <caption className="px-3 py-2 text-left text-muted-foreground">
              {valid} ready, {invalid} with errors. Only valid rows are saved, and only after you confirm.
            </caption>
            <thead className="border-b border-border bg-secondary/50 text-xs tracking-wide uppercase">
              <tr>
                <th className="px-3 py-2 font-medium">Row</th>
                <th className="px-3 py-2 font-medium">Result</th>
                <th className="px-3 py-2 font-medium">Detail</th>
              </tr>
            </thead>
            <tbody>
              {state.rows.map((row) => (
                <tr key={row.row} className="border-b border-border last:border-0">
                  <td className="px-3 py-2 tabular-nums">{row.row}</td>
                  <td className={row.status === "ok" ? "px-3 py-2 text-emerald-800" : "px-3 py-2 text-red-700"}>
                    {row.status === "ok" ? row.action : "Error"}
                  </td>
                  <td className="px-3 py-2">
                    <span className="font-medium">{row.summary}</span>
                    <span className="mt-0.5 block text-muted-foreground">{row.message}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </form>
  );
}
