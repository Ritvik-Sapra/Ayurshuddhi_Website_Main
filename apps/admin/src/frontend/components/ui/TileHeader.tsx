"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { InfoIcon } from "@/frontend/components/ui/icons";

/** How long the pointer must rest on the ⓘ before the explanation appears. */
const HOVER_DELAY_MS = 500;
/** A little longer than the leave animation (200ms), so the bubble is removed once it has shrunk. */
const LEAVE_MS = 220;
/** Grace period for the pointer to cross from the ⓘ onto the bubble (or back) without it closing. */
const GRACE_MS = 200;
/** Space kept between the bubble and the window edge, and between the bubble and the ⓘ. */
const MARGIN = 8;
const GAP = 10;
/** Distance from the bubble's edge to the middle of its tail. */
const TAIL_INSET = 20;

type TileHeaderProps = {
  id: string;
  label: string;
  help: string;
  /** Accessible name of the ⓘ button, e.g. "What does “Visits today” mean?". */
  buttonLabel: string;
};

/**
 * A stat tile's label with an ⓘ button. Resting the pointer on it for half a second shows the
 * explanation in a cloud bubble. It stays while the pointer is on the ⓘ or on the bubble itself, and
 * hides when the pointer leaves both (or on scroll, resize, Escape). Keyboard
 * focus shows it at once, and a tap toggles it on touch screens.
 *
 * The bubble is drawn in <body> at a position worked out from the ⓘ and the window size, so no
 * tile edge or scroll area can clip it: it opens above and to the right, flips to the left when
 * there is no room on the right, and drops below when there is no room above.
 */
export function TileHeader({ id, label, help, buttonLabel }: TileHeaderProps) {
  // "leaving" keeps the bubble on screen while it plays its shrinking animation.
  const [phase, setPhase] = useState<"closed" | "open" | "leaving">("closed");
  const open = phase === "open";
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const button = useRef<HTMLButtonElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const tailDown = useRef<HTMLSpanElement>(null);
  const tailUp = useRef<HTMLSpanElement>(null);

  const leaveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const stop = () => {
    clearTimeout(timer.current);
    clearTimeout(leaveTimer.current);
  };
  const show = () => setPhase("open");
  /** The pointer is on the ⓘ or on the bubble: keep it open. */
  const keep = () => clearTimeout(leaveTimer.current);
  /** The pointer left one of them: close unless it reaches the other within the grace period. */
  const scheduleHide = () => {
    clearTimeout(timer.current);
    clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(hide, GRACE_MS);
  };
  const hide = () => {
    stop();
    setPhase((current) => (current === "open" ? "leaving" : current));
  };
  useEffect(() => stop, []);

  // While open: hide on anything that would leave the bubble pointing at the wrong place.
  useEffect(() => {
    if (!open) return;
    const close = () => setPhase("closed");
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  useEffect(() => {
    if (phase !== "leaving") return;
    const done = setTimeout(() => setPhase("closed"), LEAVE_MS);
    return () => clearTimeout(done);
  }, [phase]);

  // Place the bubble before the browser paints it (it starts invisible).
  useLayoutEffect(() => {
    const target = button.current?.getBoundingClientRect();
    const box = bubble.current;
    if (!open || !target || !box || !tailDown.current || !tailUp.current) return;

    const width = box.offsetWidth;
    const height = box.offsetHeight;
    const viewWidth = document.documentElement.clientWidth;
    const centre = target.left + target.width / 2;

    // To the right of the ⓘ by default; to its left when that would run off the window.
    let left = centre - TAIL_INSET;
    if (left + width > viewWidth - MARGIN) left = centre + TAIL_INSET - width;
    left = Math.min(Math.max(left, MARGIN), viewWidth - width - MARGIN);

    // Above by default; below when there is no room above.
    const above = target.top - height - GAP >= MARGIN;
    box.style.left = `${left}px`;
    box.style.top = `${above ? target.top - height - GAP : target.bottom + GAP}px`;

    const tail = `${Math.min(Math.max(centre - left, TAIL_INSET), width - TAIL_INSET) - 6}px`;
    tailDown.current.style.left = tail;
    tailDown.current.style.display = above ? "block" : "none";
    tailUp.current.style.left = tail;
    tailUp.current.style.display = above ? "none" : "block";
    // Grow out of the tail: the animation starts from where the bubble points at the ⓘ.
    box.style.transformOrigin = `${centre - left}px ${above ? "100%" : "0"}`;
    box.style.setProperty("--pop-shift", above ? "6px" : "-6px");
    box.style.visibility = "visible";
  }, [open]);

  return (
    <div className="flex items-start justify-between gap-2">
      <h3 className="text-sm text-ink-muted">{label}</h3>
      <button
        ref={button}
        type="button"
        aria-describedby={open ? `${id}-help` : undefined}
        aria-label={buttonLabel}
        onMouseEnter={() => {
          keep();
          if (!open) timer.current = setTimeout(show, HOVER_DELAY_MS);
        }}
        onMouseLeave={scheduleHide}
        onFocus={show}
        onBlur={hide}
        onClick={() => (open ? hide() : show())}
        onKeyDown={(event) => event.key === "Escape" && hide()}
        className="-my-3 -mr-3 flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:text-ink"
      >
        <InfoIcon />
      </button>
      {phase !== "closed"
        ? createPortal(
            <span
              ref={bubble}
              id={`${id}-help`}
              role="tooltip"
              style={{
                position: "fixed",
                left: 0,
                top: 0,
                visibility: "hidden",
                maxWidth: `calc(100vw - ${MARGIN * 2}px)`,
              }}
              onMouseEnter={keep}
              onMouseLeave={scheduleHide}
              className={`${open ? "cloud-pop" : "cloud-unpop"} z-50 block w-64 rounded-cloud border border-info-accent bg-info-bg p-3 text-left text-sm text-info-ink shadow-menu`}
            >
              {help}
              <span
                ref={tailDown}
                aria-hidden="true"
                className="absolute -bottom-1.5 size-3 rotate-45 border-b border-r border-info-accent bg-info-bg"
              />
              <span
                ref={tailUp}
                aria-hidden="true"
                className="absolute -top-1.5 size-3 rotate-45 border-l border-t border-info-accent bg-info-bg"
              />
            </span>,
            document.body,
          )
        : null}
    </div>
  );
}
