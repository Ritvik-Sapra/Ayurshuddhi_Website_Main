"use client";

import { buttonClass } from "@/frontend/lib/ui";

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={buttonClass.primary}>
      {label}
    </button>
  );
}
