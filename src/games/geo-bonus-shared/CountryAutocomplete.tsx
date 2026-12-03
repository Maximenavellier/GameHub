"use client";

import { useMemo, useState } from "react";
import { CornerDownLeft, Search } from "lucide-react";
import type { GeoCountry } from "./countries";

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

interface CountryAutocompleteProps {
  countries: GeoCountry[];
  excludeIsos?: Set<string>;
  disabled?: boolean;
  placeholder?: string;
  onSelect: (country: GeoCountry) => void;
}

export function CountryAutocomplete({
  countries,
  excludeIsos,
  disabled = false,
  placeholder = "Tapez le nom d'un pays...",
  onSelect,
}: CountryAutocompleteProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);

  const matches = useMemo(() => {
    const q = norm(query);
    if (!q) return [];
    return countries
      .filter((c) => !excludeIsos?.has(c.isoNumeric) && norm(c.name).includes(q))
      .slice(0, 7);
  }, [countries, excludeIsos, query]);

  const choose = (country: GeoCountry) => {
    onSelect(country);
    setQuery("");
    setOpen(false);
    setHi(0);
  };

  return (
    <div className="relative w-full">
      <div className="flex items-center gap-2 rounded-xl border-2 border-[#1A355B] bg-[#FFFDF8] px-3.5 py-2.5 focus-within:border-[#C8553D]">
        <Search size={16} className="shrink-0 text-[#5C6B80]" />
        <input
          type="text"
          value={query}
          disabled={disabled}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setHi(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setHi((i) => (matches.length > 0 ? (i + 1) % matches.length : 0));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setHi((i) =>
                matches.length > 0
                  ? (i - 1 + matches.length) % matches.length
                  : 0
              );
            } else if (e.key === "Enter" && matches.length > 0) {
              e.preventDefault();
              choose(matches[hi] ?? matches[0]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full bg-transparent text-sm font-semibold text-[#1A355B] placeholder:text-[#7D8A9C] focus:outline-none disabled:opacity-50"
        />
        {matches.length > 0 && open ? (
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              choose(matches[hi] ?? matches[0]);
            }}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[#1A355B] px-2.5 py-1 font-mono text-xs font-bold text-white"
          >
            <CornerDownLeft size={13} />
            <span>OK</span>
          </button>
        ) : null}
      </div>

      {open && query.trim().length > 0 ? (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-56 overflow-y-auto rounded-xl border-2 border-[#1A355B] bg-[#FFFDF8] p-1.5 shadow-[0_6px_0_0_#1A355B]"
        >
          {matches.length === 0 ? (
            <p className="px-3 py-2 text-xs text-[#6B7280]">Aucun pays trouvé.</p>
          ) : (
            matches.map((c, idx) => (
              <button
                key={c.isoNumeric}
                type="button"
                role="option"
                aria-selected={idx === hi}
                onMouseEnter={() => setHi(idx)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(c);
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-semibold ${
                  idx === hi
                    ? "bg-[#1A355B] text-white"
                    : "text-[#1A355B] hover:bg-[#EAE1CE]"
                }`}
              >
                <span>{c.name}</span>
                <span className="font-mono text-[11px] uppercase opacity-70">
                  {c.iso2}
                </span>
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
