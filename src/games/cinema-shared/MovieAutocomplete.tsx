"use client";

import { useMemo, useState } from "react";
import { Film, Search, CornerDownLeft } from "lucide-react";
import type { CinemaMovie } from "./types";
import { searchLocalMovies } from "./tmdb";

interface MovieAutocompleteProps {
  onSelect: (movie: CinemaMovie) => void;
  excludeIds?: Set<string>;
  disabled?: boolean;
  placeholder?: string;
}

export function MovieAutocomplete({
  onSelect,
  excludeIds,
  disabled = false,
  placeholder = "Tapez le titre d'un film...",
}: MovieAutocompleteProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);

  const suggestions = useMemo(
    () => searchLocalMovies(query, excludeIds),
    [query, excludeIds]
  );

  const pickMovie = (movie: CinemaMovie) => {
    onSelect(movie);
    setQuery("");
    setOpen(false);
    setHighlighted(0);
  };

  return (
    <div className="relative w-full">
      <div className="flex items-center gap-2 rounded-xl border-2 border-[#353948] bg-[#191B22] px-3.5 py-2.5 transition-colors focus-within:border-[#E0B04B]">
        <Search size={17} className="shrink-0 text-[#9CA3B5]" />
        <input
          type="text"
          value={query}
          disabled={disabled}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setHighlighted(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setHighlighted((i) =>
                suggestions.length > 0 ? (i + 1) % suggestions.length : 0
              );
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setHighlighted((i) =>
                suggestions.length > 0
                  ? (i - 1 + suggestions.length) % suggestions.length
                  : 0
              );
            } else if (e.key === "Enter" && suggestions.length > 0) {
              e.preventDefault();
              pickMovie(suggestions[highlighted] ?? suggestions[0]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          placeholder={placeholder}
          aria-label="Rechercher un film"
          autoComplete="off"
          className="w-full bg-transparent text-sm font-medium text-[#F4F2EC] placeholder:text-[#7B8194] focus:outline-none disabled:opacity-50"
        />
        {suggestions.length > 0 && open ? (
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              pickMovie(suggestions[highlighted] ?? suggestions[0]);
            }}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#E0B04B] bg-[#E0B04B] px-2.5 py-1 font-mono text-xs font-bold text-[#121318]"
          >
            <CornerDownLeft size={13} />
            <span>OK</span>
          </button>
        ) : null}
      </div>

      {open && query.trim().length > 0 ? (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-64 overflow-y-auto rounded-xl border-2 border-[#353948] bg-[#191B22] p-1.5 shadow-[0_8px_0_0_#0A0B0E]"
        >
          {suggestions.length === 0 ? (
            <p className="px-3 py-2.5 text-xs text-[#9CA3B5]">
              Aucun film trouvé dans le catalogue.
            </p>
          ) : (
            suggestions.map((movie, idx) => {
              const active = idx === highlighted;
              return (
                <button
                  key={movie.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setHighlighted(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pickMovie(movie);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                    active
                      ? "bg-[#E0B04B] text-[#121318]"
                      : "text-[#F4F2EC] hover:bg-[#232632]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Film
                      size={14}
                      className={active ? "text-[#121318]" : "text-[#E0B04B]"}
                    />
                    <span className="truncate font-display text-sm font-semibold">
                      {movie.title}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-xs ${
                      active ? "text-[#121318]/80" : "text-[#8F96A8]"
                    }`}
                  >
                    {movie.year}
                  </span>
                </button>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
