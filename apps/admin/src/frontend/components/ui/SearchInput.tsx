"use client";

import { useEffect, useRef } from "react";

type SearchInputProps = {
  label: string;
  placeholder: string;
  defaultValue: string;
  hint: string;
};

/** Search box for a list page. Pressing "/" anywhere on the page jumps to it. */
export function SearchInput({ label, placeholder, defaultValue, hint }: SearchInputProps) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, select, [contenteditable]");
      if (event.key !== "/" || typing || event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      ref.current?.focus();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="flex flex-1 flex-col gap-1">
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor="search-box" className="text-sm font-semibold">
          {label}
        </label>
        <span id="search-hint" className="hidden text-xs text-ink-muted sm:inline">
          {hint}
        </span>
      </div>
      <input
        ref={ref}
        id="search-box"
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="search"
        aria-describedby="search-hint"
        className="min-h-11 w-full rounded-card border border-ink-muted bg-canvas px-4 text-base text-ink placeholder:text-ink-muted sm:min-h-9"
      />
    </div>
  );
}
