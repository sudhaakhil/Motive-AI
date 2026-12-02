"use client";

import { useId, useMemo, useRef, useState } from "react";
import { cn } from "@/components/ui";

export type ComboOption = { value: string; label: string; hint?: string };

/**
 * Accessible searchable dropdown (WAI-ARIA combobox pattern).
 * Keyboard: ↑/↓ to move, Enter to select, Esc to close.
 */
export function Combobox({
  id,
  options,
  value,
  onChange,
  placeholder,
  disabled,
  loading,
  emptyText = "No matches",
  extraOption,
}: {
  id: string;
  options: ComboOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
  emptyText?: string;
  /** Always-visible last option, e.g. "Other / add custom model" */
  extraOption?: ComboOption;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
    // Prefer prefix matches
    const sorted = q
      ? [...list].sort((a, b) => Number(!a.label.toLowerCase().startsWith(q)) - Number(!b.label.toLowerCase().startsWith(q)))
      : list;
    const limited = sorted.slice(0, 60);
    return extraOption ? [...limited, extraOption] : limited;
  }, [options, query, extraOption]);

  const selected = options.find((o) => o.value === value) ?? (extraOption?.value === value ? extraOption : undefined);

  function choose(opt: ComboOption) {
    onChange(opt.value);
    setQuery("");
    setOpen(false);
  }

  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && filtered[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        disabled={disabled}
        placeholder={loading ? "Loading…" : selected ? selected.label : placeholder}
        value={open ? query : selected?.label ?? ""}
        onFocus={() => {
          setOpen(true);
          setActive(0);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActive((a) => Math.min(a + 1, filtered.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && open) {
            e.preventDefault();
            if (filtered[active]) choose(filtered[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className="h-11 w-full rounded-xl border border-white/15 bg-black px-3.5 text-sm text-white placeholder:text-white/40 focus:border-white focus:outline-none disabled:opacity-50"
      />
      {open && !disabled && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-white/20 bg-black py-1 shadow-2xl"
        >
          {loading && <li className="px-3.5 py-2.5 text-sm text-white/50">Loading…</li>}
          {!loading && filtered.length === 0 && <li className="px-3.5 py-2.5 text-sm text-white/50">{emptyText}</li>}
          {!loading &&
            filtered.map((opt, i) => (
              <li
                key={`${opt.value}-${i}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={opt.value === value}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(opt);
                }}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-sm",
                  i === active ? "bg-white text-black" : "text-white/85",
                  opt === extraOption && "border-t border-white/10"
                )}
              >
                <span>{opt.label}</span>
                {opt.hint && <span className={cn("text-[11px]", i === active ? "text-black/60" : "text-white/35")}>{opt.hint}</span>}
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
