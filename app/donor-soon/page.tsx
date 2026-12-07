import Link from "next/link";
import { requireActiveUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Donor access" };

/** Placeholder only. The donor portal itself is not built yet. */
export default async function DonorSoonPage() {
  const user = await requireActiveUser();
  if (user.role !== "donor") {
    const { redirect } = await import("next/navigation");
    redirect("/");
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6">
      <p className="text-xs font-medium tracking-[0.16em] text-primary uppercase">Qutbi Masjid</p>
      <h1 className="mt-2 font-display text-4xl">Donor access is not open yet</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        This username is reserved for a later view of your own pledge, the heads it funded, and the invoices. It does not open the committee books.
      </p>
      <Link href="/account" prefetch={false} className="mt-6 text-sm font-medium text-primary underline-offset-4 hover:underline">
        Change password
      </Link>
    </main>
  );
}
