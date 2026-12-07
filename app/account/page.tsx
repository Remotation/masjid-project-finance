import { PasswordForm } from "@/components/password-form";
import { Flash } from "@/components/flash";
import { PageHeader } from "@/components/page-header";
import { Shell } from "@/components/shell";
import { roleLabel } from "@/lib/access";
import { requireActiveUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "My account" };

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireActiveUser();
  const params = await searchParams;
  const saved = one(params.saved);

  return (
    <Shell role={user.role} username={user.username}>
      <PageHeader
        eyebrow="Signed in"
        title="My account"
        lede={`${user.username} · ${roleLabel(user.role)}. Change the password for this login. An admin can also reset it from Users.`}
      />
      <Flash saved={saved} />
      <PasswordForm />
    </Shell>
  );
}

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
