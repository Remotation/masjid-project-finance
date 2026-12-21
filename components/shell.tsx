import Image from "next/image";
import Link from "next/link";
import { BarChart3, HandCoins, Landmark, LayoutDashboard, Receipt, Tags, Users } from "lucide-react";
import { NavLink } from "@/components/nav-link";
import { SignOutButton } from "@/components/sign-out-button";
import type { AppRole } from "@/lib/access";
import { roleLabel } from "@/lib/access";

function linksFor(role: AppRole) {
  const links = [
    { href: "/", label: "Overview", icon: LayoutDashboard },
    { href: "/heads", label: "Heads", icon: Landmark },
  ];
  if (role === "admin") links.push({ href: "/subheads", label: "Subheads", icon: Tags });
  links.push(
    { href: "/donors", label: "Donors", icon: HandCoins },
    { href: "/expenses", label: "Expenses", icon: Receipt },
    { href: "/reports", label: "Reports", icon: BarChart3 }
  );
  if (role === "admin") links.push({ href: "/users", label: "Users", icon: Users });
  if (role === "donor") return [];
  return links;
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" prefetch={false} className={compact ? "block shrink-0" : "block px-1"}>
      <Image
        src="/brand/qutbi-logo.png"
        alt="قطبي مسجد Project"
        width={1100}
        height={651}
        priority
        className={compact ? "h-16 w-auto" : "h-auto w-full"}
      />
    </Link>
  );
}

export function Shell({
  role,
  username,
  children,
}: {
  role: AppRole;
  username: string;
  children: React.ReactNode;
}) {
  const links = linksFor(role);

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to accounts
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar print:hidden md:flex">
        <div className="border-b border-sidebar-border px-4 py-4">
          <Brand />
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-3" aria-label="Accounts">
          {links.map((link) => (
            <NavLink key={link.href} href={link.href}>
              <link.icon className="size-4" aria-hidden />
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-sidebar-border p-3">
          <p className="px-3 text-sm font-medium">{username}</p>
          <p className="px-3 pb-2 text-xs text-muted-foreground">{roleLabel(role)}</p>
          <NavLink href="/account">My account</NavLink>
          <SignOutButton className="w-full justify-start" />
        </div>
      </aside>

      <div className="print:pl-0 md:pl-64">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border bg-content-bg/95 px-4 py-2 backdrop-blur print:hidden md:hidden">
          <Brand compact />
          <div className="min-w-0 text-right">
            <p className="truncate text-[11px] text-muted-foreground">
              {username} · {roleLabel(role)}
            </p>
          <div className="flex items-center gap-1">
            <a href="/account" className="rounded-md px-2 py-1 text-sm font-medium text-primary">
              Account
            </a>
            <SignOutButton />
          </div>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl px-4 py-6 pb-28 sm:px-6 md:py-8 md:pb-10">
          {children}
        </main>
      </div>

      {links.length > 0 ? (
        <nav
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-1 pt-1 backdrop-blur print:hidden md:hidden"
          style={{ paddingBottom: "max(0.4rem, env(safe-area-inset-bottom))" }}
          aria-label="Accounts"
        >
          <div className="grid" style={{ gridTemplateColumns: `repeat(${links.length}, minmax(0, 1fr))` }}>
            {links.map((link) => (
              <NavLink key={link.href} href={link.href} compact>
                <link.icon className="size-4" aria-hidden />
                {link.label}
              </NavLink>
            ))}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
