"use client";

import { useState, type ComponentProps } from "react";
import { CheckCircleIcon, CircleIcon, EyeIcon, EyeOffIcon } from "@/frontend/components/ui/icons";
import { FormField, controlClass } from "@/frontend/components/ui/FormField";
import { passwordFieldCopy as copy } from "@/frontend/content/password";
import { cn } from "@/frontend/lib/cn";
import { PASSWORD_RULES } from "@ayurshuddhi/shared/schemas/password";

type PasswordFieldProps = Omit<ComponentProps<"input">, "type" | "value" | "id"> & {
  id: string;
  label: string;
  /** The current text (watch the field). The checklist is computed from it. */
  value: string;
  error?: string;
  /** Show the live rule checklist (a new password). Off for the confirm field. */
  checklist?: boolean;
  /** The password to match: the field shows a live "Passwords match" check instead of the rules. */
  matches?: string;
};

function Item({ met, flagged, children }: { met: boolean; flagged: boolean; children: string }) {
  return (
    <li
      data-met={met}
      className={cn(
        "flex items-center gap-2 text-small text-cream/85",
        flagged && !met && "text-error",
      )}
    >
      {met ? <CheckCircleIcon /> : <CircleIcon />}
      <span>
        <span className="sr-only">{met ? copy.met : copy.notMet}</span>
        {children}
      </span>
    </li>
  );
}

/**
 * A new-password input: a show/hide toggle (the value is kept), an optional live checklist of
 * PASSWORD_RULES, or a live match check against another field. Every status is an icon plus text,
 * never colour alone. Not for the log-in form, which accepts any existing password.
 */
export function PasswordField({
  id,
  label,
  value,
  error,
  checklist = false,
  matches,
  className,
  "aria-describedby": describedBy,
  ...props
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const listId = `${id}-rules`;
  const hasList = checklist || matches !== undefined;

  return (
    <FormField label={label} htmlFor={id} error={error}>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={cn(error && `${id}-error`, hasList && listId, describedBy)}
          className={cn(controlClass, "pr-14", className)}
          {...props}
        />
        <button
          type="button"
          aria-pressed={visible}
          aria-label={copy.show}
          onClick={() => setVisible((shown) => !shown)}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-cream/85 hover:text-cream focus-visible:text-cream"
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
      {checklist ? (
        <ul id={listId} aria-label={copy.checklistLabel} className="flex flex-col gap-1">
          {PASSWORD_RULES.map((rule) => (
            <Item key={rule.id} met={rule.test(value)} flagged={Boolean(error)}>
              {rule.label}
            </Item>
          ))}
        </ul>
      ) : null}
      {matches !== undefined ? (
        <ul id={listId} className="flex flex-col gap-1">
          <Item met={value !== "" && value === matches} flagged={Boolean(error)}>
            {copy.matchLabel}
          </Item>
        </ul>
      ) : null}
    </FormField>
  );
}
