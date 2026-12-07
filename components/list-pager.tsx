"use client";

import { pageCount } from "@/lib/paging";

export function ListPager({
  page,
  total,
  pageSize,
  query: preserved,
  pathname,
  pageKey = "page",
}: {
  page: number;
  total: number;
  pageSize: number;
  query: string;
  pathname: string;
  pageKey?: string;
}) {
  const pages = pageCount(total, pageSize);
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const href = (next: number) => {
    const query = new URLSearchParams(preserved);
    if (next <= 1) query.delete(pageKey);
    else query.set(pageKey, String(next));
    const text = query.toString();
    return text ? `${pathname}?${text}` : pathname;
  };

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-muted-foreground">
        {total === 0 ? "No rows" : `${from}–${to} of ${total}`}
      </p>
      <div className="flex gap-2">
        {page > 1 ? <PagerLink href={href(page - 1)}>Previous</PagerLink> : null}
        <span className="px-1 py-1.5 text-muted-foreground">
          Page {page} of {pages}
        </span>
        {page < pages ? <PagerLink href={href(page + 1)}>Next</PagerLink> : null}
      </div>
    </div>
  );
}

function PagerLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      className="rounded-md border border-border bg-card px-3 py-1.5 font-medium"
      onClick={(event) => {
        event.preventDefault();
        window.location.assign(href);
      }}
    >
      {children}
    </a>
  );
}
