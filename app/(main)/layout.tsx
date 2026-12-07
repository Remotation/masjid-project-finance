import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <Shell role={user.role} username={user.username}>
      {children}
    </Shell>
  );
}
