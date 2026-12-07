import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6">
      <p className="text-xs font-medium tracking-[0.16em] text-primary uppercase">Masjid Project Finance</p>
      <h1 className="mt-2 font-display text-4xl">That page is not in the books</h1>
      <p className="mt-2 text-sm text-muted-foreground">The record may have been deleted, or the address is wrong.</p>
      <Link href="/" prefetch={false} className="mt-6 text-sm font-medium text-primary underline-offset-4 hover:underline">
        Back to the overview
      </Link>
    </main>
  );
}
