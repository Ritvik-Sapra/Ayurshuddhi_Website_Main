import type { ReactNode } from "react";
import { cn } from "@/frontend/lib/cn";

type FormFieldProps = {
  label: string;
  /** id of the control inside `children`. */
  htmlFor: string;
  error?: string;
  optional?: boolean;
  className?: string;
  children: ReactNode;
};

/** Figma: Form/Field. Label above, glass control below. Errors are announced and tied to the control. */
export function FormField({
  label,
  htmlFor,
  error,
  optional,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={htmlFor} className="text-body text-cream">
        {label}
        {optional ? <span className="text-cream/85"> (optional)</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-small text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Shared styling for inputs, selects and textareas inside a FormField. 16px text below md: iOS
 * Safari zooms the page into any field under 16px when it is focused.
 */
export const controlClass =
  "w-full rounded-sm bg-glass-strong px-6 py-4 text-body text-white placeholder:text-white/70 md:text-small " +
  "transition-colors duration-150 hover:bg-cream/15 focus-visible:bg-cream/15 " +
  "aria-[invalid=true]:bg-error/10 aria-[invalid=true]:outline aria-[invalid=true]:outline-2 aria-[invalid=true]:outline-error-border " +
  "[color-scheme:dark]";

/**
 * An underlined link inside form copy (the sign-up agreement, "Log in", "Create an account"). The
 * vertical padding makes a 44px tap target around 20px text without moving it: padding on an
 * inline element doesn't change the line layout. Not inside a checkbox's <label>, where it would
 * spill over the neighbouring lines and turn taps meant to tick the box into opening the link.
 */
export const textLinkClass = "py-3 underline underline-offset-2 in-[label]:py-0";
