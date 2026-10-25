"use client";

import { useState, type ChangeEvent, type ComponentProps } from "react";
import { cn } from "@/frontend/lib/cn";
import { countedLength } from "@ayurshuddhi/shared/schemas/limits";

type CountedTextareaProps = Omit<ComponentProps<"textarea">, "maxLength" | "value"> & {
  id: string;
  /** The limit; the same constant the Zod schema and the database CHECK use (LIMITS). */
  max: number;
  /** The current text when a form library owns it (watch the field); leave out for an uncontrolled textarea. */
  value?: string;
};

/** Share of the limit at which the counter warns. */
const WARN_AT = 0.9;

/**
 * A textarea that stops at `max` characters and shows "n / max", counted the way the schemas count
 * (trimmed, NFC). From 90% the counter turns bold with "nearly full" (and at the limit "limit
 * reached"), so the warning is never colour alone. A screen reader hears it only when the 90% and
 * 100% marks are crossed (one fixed sentence each), never on every keystroke.
 */
export function CountedTextarea({
  id,
  max,
  value,
  className,
  onChange,
  "aria-describedby": describedBy,
  ...props
}: CountedTextareaProps) {
  const [typed, setTyped] = useState("");
  const length = countedLength(value ?? typed);
  const level = length >= max ? "full" : length >= max * WARN_AT ? "warn" : "ok";
  const countId = `${id}-count`;

  return (
    <>
      <textarea
        id={id}
        maxLength={max}
        className={className}
        aria-describedby={cn(describedBy, countId)}
        onChange={(event: ChangeEvent<HTMLTextAreaElement>) => {
          setTyped(event.target.value);
          onChange?.(event);
        }}
        {...props}
      />
      <p
        id={countId}
        data-level={level}
        className={cn(
          "text-right text-small text-cream/85",
          level !== "ok" && "font-semibold text-accent-soft",
        )}
      >
        {length} / {max}
        {level === "warn" ? " · nearly full" : null}
        {level === "full" ? " · limit reached" : null}
      </p>
      <span role="status" aria-live="polite" className="sr-only">
        {level === "full"
          ? `Character limit reached: ${max} characters.`
          : level === "warn"
            ? `You have used 90% of the ${max} character limit.`
            : ""}
      </span>
    </>
  );
}
