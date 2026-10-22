"use client";

import { useState } from "react";
import { InfoPanel } from "@/frontend/components/ui/InfoPanel";
import { InfoIcon } from "@/frontend/components/ui/icons";

type TileHeaderProps = {
  id: string;
  label: string;
  help: string;
  /** Accessible name of the ⓘ button, e.g. "What does “Visits today” mean?". */
  buttonLabel: string;
};

/** A stat tile's label with an ⓘ button that opens a small vanilla explanation. */
export function TileHeader({ id, label, help, buttonLabel }: TileHeaderProps) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm text-ink-muted">{label}</h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-help`}
          aria-label={buttonLabel}
          onClick={() => setOpen((value) => !value)}
          className="-mr-3 -my-3 flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:text-ink"
        >
          <InfoIcon />
        </button>
      </div>
      <div id={`${id}-help`} hidden={!open} className="mt-2">
        <InfoPanel className="text-sm">
          <p>{help}</p>
        </InfoPanel>
      </div>
    </div>
  );
}
