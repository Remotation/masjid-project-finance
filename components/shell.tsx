import { HandCoins, Landmark, LayoutDashboard, Receipt } from "lucide-react";
import { NavLink } from "@/components/nav-link";
import { SignOutButton } from "@/components/sign-out-button";
import { APP_NAME, ORG_NAME } from "@/lib/constants";

const links = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/heads", label: "Heads", icon: Landmark },
  { href: "/donors", label: "Donors", icon: HandCoins },
  { href: "/expenses", label: "Expenses", icon: Receipt },
];

function Brand() {
  return (
    <div className="px-1">
      <p className="font-display text-xl leading-tight text-primary">{APP_NAME}</p>
      <p className="mt-1 text-xs text-muted-foreground">{ORG_NAME} · renovation accounts</p>
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to accounts
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar md:flex">
        <div className="border-b border-sidebar-border px-5 py-5">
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
          <SignOutButton className="w-full justify-start" />
        </div>
      </aside>

      <div className="md:pl-64">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-content-bg/95 px-4 py-3 backdrop-blur md:hidden">
          <div>
            <p className="font-display text-lg leading-none text-primary">{APP_NAME}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">{ORG_NAME}</p>
          </div>
          <SignOutButton />
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl px-4 py-6 pb-28 sm:px-6 md:py-8 md:pb-10">
          {children}
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-2 pt-1 backdrop-blur md:hidden"
        style={{ paddingBottom: "max(0.4rem, env(safe-area-inset-bottom))" }}
        aria-label="Accounts"
      >
        <div className="grid grid-cols-4">
          {links.map((link) => (
            <NavLink key={link.href} href={link.href} compact>
              <link.icon className="size-4" aria-hidden />
              {link.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
