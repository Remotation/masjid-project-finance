"use client";

import { useEffect, useState } from "react";

type Choice = { id: string; name: string };

export function RecordPicker({
  name,
  kind,
  label,
  initialId = "",
  initialName = "",
  onSelect,
}: {
  name: string;
  kind: "heads" | "donors";
  label: string;
  initialId?: string;
  initialName?: string;
  onSelect?: (id: string, name: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(initialId);
  const [selectedName, setSelectedName] = useState(initialName);
  const [options, setOptions] = useState<Choice[]>([]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      const params = new URLSearchParams({ kind, q: query });
      void fetch(`/api/choices?${params.toString()}`)
        .then((response) => (response.ok ? response.json() : []))
        .then((rows: Choice[]) => setOptions(Array.isArray(rows) ? rows : []))
        .catch(() => setOptions([]));
    }, 180);
    return () => window.clearTimeout(handle);
  }, [kind, query]);

  return (
    <div className="grid gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <input type="hidden" name={name} value={selectedId} />
      <input
        value={query || selectedName}
        onChange={(event) => {
          setQuery(event.target.value);
          setSelectedId("");
          setSelectedName("");
        }}
        placeholder={kind === "donors" ? "Search donors" : "Search heads"}
        className="field"
        aria-label={label}
        autoComplete="off"
      />
      {selectedId ? <span className="text-xs text-muted-foreground">Selected: {selectedName}</span> : null}
      {query && options.length > 0 ? (
        <ul className="max-h-48 overflow-auto rounded-md border border-border bg-card">
          {options.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left hover:bg-accent"
                onClick={() => {
                  setSelectedId(option.id);
                  setSelectedName(option.name);
                  setQuery("");
                  setOptions([]);
                  onSelect?.(option.id, option.name);
                }}
              >
                {option.name}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
