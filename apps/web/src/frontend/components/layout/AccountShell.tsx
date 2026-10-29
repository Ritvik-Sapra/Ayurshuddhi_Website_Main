import type { ReactNode } from "react";
import { AccountBackdrop } from "@/frontend/components/layout/AccountBackdrop";
import { cn } from "@/frontend/lib/cn";

type AccountShellProps = {
  /** Classes for the content area (alignment, max width, extra padding). */
  className?: string;
  children: ReactNode;
};

/** The account backdrop with the page's cards over it, centred vertically. */
export function AccountShell({ className, children }: AccountShellProps) {
  return (
    <AccountBackdrop>
      <div
        className={cn(
          "relative mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-center px-5 py-12 lg:px-8 lg:py-[120px]",
          className,
        )}
      >
        {children}
      </div>
    </AccountBackdrop>
  );
}
