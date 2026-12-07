"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6">
      <p className="text-xs font-medium tracking-[0.16em] text-primary uppercase">Masjid Project Finance</p>
      <h1 className="mt-2 font-display text-4xl">The accounts could not be loaded</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Check the database connection, then try again. Nothing on this screen was changed.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 w-fit rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
      >
        Try again
      </button>
    </main>
  );
}
