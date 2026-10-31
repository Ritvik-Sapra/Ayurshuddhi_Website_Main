"use client";

import { useId, useState } from "react";
import { cn } from "@/frontend/lib/cn";
import { ChevronTile } from "@/frontend/components/ui/icons";
import { StaggerGroup, StaggerItem } from "@/frontend/components/ui/Stagger";
import type { FaqEntry } from "@/frontend/content/services";

type AccordionProps = {
  items: FaqEntry[];
  className?: string;
};

/**
 * Figma: FAQ/Item. One panel open at a time, first open by default. Panels slide open/closed together (see .faq-panel).
 * Each header is a real button with aria-expanded; panels are labelled regions.
 */
export function Accordion({ items, className }: AccordionProps) {
  const baseId = useId();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <StaggerGroup as="ul" className={cn("flex flex-col gap-6 lg:gap-8", className)}>
      {items.map((item, index) => {
        const open = openIndex === index;
        const buttonId = `${baseId}-btn-${index}`;
        const panelId = `${baseId}-panel-${index}`;
        const number = String(index + 1).padStart(2, "0");
        return (
          <StaggerItem
            as="li"
            key={item.question}
            className={cn(
              "faq-item flex flex-col rounded-sm",
              open ? "bg-green p-4 text-cream" : "p-0 text-green",
            )}
          >
            <h3 className="font-sans font-normal">
              <button
                id={buttonId}
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenIndex(open ? null : index)}
                className={cn(
                  // Phones: a real 44px row with the question left-aligned. From md up the Figma
                  // layout, with the ::after stretching the hit area to 44px instead.
                  "group/faq relative flex min-h-11 w-full items-center gap-4 text-left text-faq md:min-h-0",
                  "after:absolute after:-inset-y-2 after:inset-x-0 after:content-['']",
                )}
              >
                <span className="shrink-0">{number}.</span>
                <span className="min-w-0 flex-1 text-left transition-transform duration-150 group-hover/faq:translate-x-0.5 motion-reduce:transform-none md:text-center">
                  {item.question}
                </span>
                <ChevronTile direction={open ? "up" : "down"} />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              data-open={open}
              inert={!open}
              className="faq-panel"
            >
              <div>
                <p className="faq-answer pt-5 text-left text-body md:mx-auto md:max-w-[318px] md:text-center">
                  {item.answer}
                </p>
              </div>
            </div>
          </StaggerItem>
        );
      })}
    </StaggerGroup>
  );
}
