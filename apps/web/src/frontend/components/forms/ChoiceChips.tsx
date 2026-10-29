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
  /**
   * Below md, one row that scrolls sideways (snapping, the next chip peeking in) instead of
   * wrapping, for long lists such as the 14 days on /book. From md up the chips wrap as usual.
   */
  strip?: boolean;
};

/**
 * A radio group drawn as chips (glass controls, filled cream when chosen). Native radios, so
 * arrow keys move between options and the group is announced with its legend.
 */
export function ChoiceChips({
  legend,
  name,
  options,
  registration,
  error,
  strip,
}: ChoiceChipsProps) {
  return (
    <fieldset
      className="group/chips flex min-w-0 flex-col gap-2"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${name}-error` : undefined}
    >
      <legend className="mb-2 text-body text-cream">{legend}</legend>
      <div
        className={cn(
          "flex flex-wrap gap-3",
          // Bleeds into the card's padding so chips scroll right to its edge.
          strip &&
            "-mx-6 snap-x snap-mandatory scroll-px-6 flex-nowrap gap-2 overflow-x-auto px-6 pb-1 md:mx-0 md:snap-none md:flex-wrap md:gap-3 md:overflow-visible md:px-0 md:pb-0",
        )}
      >
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              // `relative` holds the sr-only radio inside the chip (and inside the strip's scroll
              // box): positioned against an ancestor outside it, it would widen the whole page.
              "relative inline-flex min-h-11 cursor-pointer items-center rounded-sm bg-glass-strong px-5 text-small text-cream",
              "transition-colors duration-150 hover:bg-cream/15",
              "group-aria-[invalid=true]/chips:outline group-aria-[invalid=true]/chips:outline-2 group-aria-[invalid=true]/chips:outline-error-border",
              "has-[:checked]:bg-cream has-[:checked]:text-green-dark",
              "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent",
              "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60",
              // Phones: a compact two-line chip; an unavailable day is an empty dashed box.
              strip &&
                "shrink-0 snap-start flex-col justify-center px-4 py-1 text-center md:flex-row md:px-5 md:py-0 md:text-left",
              strip &&
                "max-md:has-[:disabled]:bg-transparent max-md:has-[:disabled]:outline max-md:has-[:disabled]:outline-1 max-md:has-[:disabled]:-outline-offset-1 max-md:has-[:disabled]:outline-dashed max-md:has-[:disabled]:outline-cream/50",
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
                <span className={cn("ml-2 text-xs/4", strip && "ml-0 block md:ml-2 md:inline")}>
                  {option.note}
                </span>
              </>
            ) : null}
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${name}-error`} role="alert" className="text-small text-error">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
