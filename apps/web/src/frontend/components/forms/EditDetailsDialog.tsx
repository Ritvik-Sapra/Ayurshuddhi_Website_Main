"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { notifyMemberChanged } from "@/frontend/components/layout/MemberProvider";
import { Button } from "@/frontend/components/ui/Button";
import { FormField, controlClass } from "@/frontend/components/ui/FormField";
import type { ProfileCopy } from "@/frontend/content/profile";
import {
  profileDetailsSchema,
  type ProfileDetailsInput,
} from "@ayurshuddhi/shared/schemas/profileDetails";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";

type EditDetailsDialogProps = {
  /** Server Action that saves the details; passed in from the page so this layer never imports the backend. */
  action: (input: unknown) => Promise<FormResult>;
  initial: ProfileDetailsInput;
  /** Shown read-only: the email is the sign-in and is not changed here. */
  email: string;
  triggerLabel: string;
  copy: ProfileCopy["edit"];
};

const secondaryButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-sm bg-glass-strong px-5 text-small text-cream " +
  "transition-colors duration-150 hover:bg-cream/15";

/** "Edit Details": opens a native dialog with the name and phone fields; saving refreshes the page. */
export function EditDetailsDialog({
  action,
  initial,
  email,
  triggerLabel,
  copy,
}: EditDetailsDialogProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileDetailsInput>({
    resolver: zodResolver(profileDetailsSchema),
    defaultValues: initial,
  });

  // The native dialog follows `open`; its own close (Escape) reports back through onClose.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const onSubmit = handleSubmit(async (values) => {
    const result = await action(values).catch(() => null);
    if (!result?.ok) {
      const fieldErrors = result && !result.ok ? (result.fieldErrors ?? {}) : {};
      let shown = false;
      for (const field of ["fullName", "phone"] as const) {
        const message = fieldErrors[field]?.[0];
        if (message) {
          setError(field, { message });
          shown = true;
        }
      }
      if (!shown) setError("root", { message: result?.message ?? copy.errorMessage });
      return;
    }
    reset(values);
    setOpen(false);
    // The page re-renders from the database; the menu asks /api/me for the new name.
    notifyMemberChanged();
    router.refresh();
  });

  return (
    <>
      <Button onClick={() => setOpen(true)}>{triggerLabel}</Button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        // Closing by Escape, Cancel or saving all drop unsaved edits.
        onClose={() => {
          setOpen(false);
          reset(initial);
        }}
        className="m-auto w-full max-w-md rounded-sm bg-green-dark p-6 text-cream backdrop:bg-scrim"
      >
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h2 id={titleId} className="text-h5">
              {copy.title}
            </h2>
            <p className="text-small">{copy.intro}</p>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-small">{copy.emailLabel}</span>
            <span className="wrap-break-word text-body">{email}</span>
          </div>

          <FormField label={copy.nameLabel} htmlFor="edit-name" error={errors.fullName?.message}>
            <input
              id="edit-name"
              type="text"
              autoComplete="name"
              placeholder={copy.namePlaceholder}
              aria-invalid={errors.fullName ? true : undefined}
              aria-describedby={errors.fullName ? "edit-name-error" : undefined}
              className={controlClass}
              {...register("fullName")}
            />
          </FormField>

          <FormField label={copy.phoneLabel} htmlFor="edit-phone" error={errors.phone?.message}>
            <input
              id="edit-phone"
              type="tel"
              autoComplete="tel"
              placeholder={copy.phonePlaceholder}
              aria-invalid={errors.phone ? true : undefined}
              aria-describedby={errors.phone ? "edit-phone-error" : undefined}
              className={controlClass}
              {...register("phone")}
            />
          </FormField>

          {errors.root?.message ? (
            <p role="alert" className="text-small text-accent-soft">
              {errors.root.message}
            </p>
          ) : null}

          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>
              {copy.cancelLabel}
            </button>
            <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
              {isSubmitting ? copy.savingLabel : copy.saveLabel}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
