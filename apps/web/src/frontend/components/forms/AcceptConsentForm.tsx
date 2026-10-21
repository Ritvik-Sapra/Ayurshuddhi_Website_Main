"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm, type Resolver } from "react-hook-form";
import { ConsentField } from "@/frontend/components/forms/ConsentField";
import { Button } from "@/frontend/components/ui/Button";
import type { ProfileCopy } from "@/frontend/content/profile";
import { grantConsentSchema } from "@ayurshuddhi/shared/schemas/consent";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";

type AcceptConsentFormProps = {
  action: (input: unknown) => Promise<FormResult>;
  copy: ProfileCopy["consent"];
};

type Values = { consent: boolean };

/** Accept the current Terms and Privacy Policy again, on /profile. The box starts unticked. */
export function AcceptConsentForm({ action, copy }: AcceptConsentFormProps) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    // The schema only accepts `true`; the form holds a boolean that starts false.
    resolver: zodResolver(grantConsentSchema) as unknown as Resolver<Values>,
    defaultValues: { consent: false },
  });

  const onSubmit = handleSubmit(async (values) => {
    const result = await action(values).catch(() => null);
    if (!result?.ok) {
      setError("root", { message: result?.message ?? copy.errorMessage });
      return;
    }
    router.refresh();
  });

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      <ConsentField id="profile-consent" error={errors.consent?.message} {...register("consent")} />
      {errors.root?.message ? (
        <p role="alert" className="text-small text-accent-soft">
          {errors.root.message}
        </p>
      ) : null}
      <Button
        type="submit"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
        className="w-full md:w-fit"
      >
        {isSubmitting ? copy.acceptingLabel : copy.acceptLabel}
      </Button>
    </form>
  );
}
