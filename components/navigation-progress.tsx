"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/** A thin bar appears as soon as an in-app link is clicked, until the next page renders. */
export function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const query = search.toString();
  const here = query ? `${pathname}?${query}` : pathname;
  const [startedOn, setStartedOn] = useState<string | null>(null);
  const active = startedOn !== null && startedOn === here;

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setStartedOn(null), 12000);
    return () => window.clearTimeout(timer);
  }, [active]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest("a");
      if (!link) return;
      const href = link.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("/api/") || link.target === "_blank" || link.hasAttribute("download")) return;
      const next = new URL(href, window.location.href);
      if (next.origin !== window.location.origin) return;
      if (next.pathname === window.location.pathname && next.search === window.location.search) return;
      setStartedOn(`${window.location.pathname}${window.location.search}`);
    };
    const onSubmit = (event: SubmitEvent) => {
      if (event.defaultPrevented) return;
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      if (form.method.toLowerCase() !== "get") return;
      setStartedOn(`${window.location.pathname}${window.location.search}`);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("submit", onSubmit);
    };
  }, []);

  if (!active) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-[60] h-1 overflow-hidden bg-primary/20" role="progressbar" aria-label="Loading page">
      <div className="navigation-bar h-full w-1/3 bg-primary" />
    </div>
  );
}
