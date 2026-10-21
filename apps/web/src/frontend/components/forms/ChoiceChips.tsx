import type { UseFormRegisterReturn } from "react-hook-form";
import { cn } from "@/frontend/lib/cn";

type ChoiceChipsProps = {
  legend: string;
  /** id prefix; the error paragraph is `${name}-error`. */
  name: string;
  /** `note` is shown after the label, e.g. "Unavailable" on a disabled option. */
  options: readonly { value: string; label: string; disabled?: boolean; note?: string }[];
  registration: UseFormRegisterReturn;
  error?: string;
};

/**
 * A radio group drawn as chips (glass controls, filled cream when chosen). Native radios, so
 * arrow keys move between options and the group is announced with its legend.
 */
export function ChoiceChips({ legend, name, options, registration, error }: ChoiceChipsProps) {
  return (
    <fieldset
      className="flex flex-col gap-2"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${name}-error` : undefined}
    >
      <legend className="mb-2 text-body text-cream">{legend}</legend>
      <div className="flex flex-wrap gap-3">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "inline-flex min-h-11 cursor-pointer items-center rounded-sm bg-glass-strong px-5 text-small text-cream",
              "transition-colors duration-150 hover:bg-cream/15",
              "has-[:checked]:bg-cream has-[:checked]:text-green-dark",
              "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent",
              "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60",
            )}
          >
            <input
              type="radio"
              value={option.value}
              disabled={option.disabled}
              className="sr-only"
              {...registration}
            />
            {option.label}
            {/* The space keeps "Mon 26 Oct Unavailable" two words for screen readers. */}
            {option.note ? (
              <>
                {" "}
                <span className="ml-2 text-xs/4">{option.note}</span>
              </>
            ) : null}
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${name}-error`} role="alert" className="text-small text-accent-soft">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
