import type { ReactNode } from "react";

const styles = {
  solid:
    "bg-green text-cream hover:bg-green-dark focus-visible:bg-green-dark",
  outline: "border border-green text-green hover:bg-green hover:text-cream",
  accent: "bg-accent text-ink hover:bg-accent-soft",
} as const;

type Props = {
  href: string;
  variant?: keyof typeof styles;
  children: ReactNode;
  className?: string;
};

/** Pill link. Plain <a>: its targets are other apps or full-page destinations. */
export function ButtonLink({ href, variant = "solid", children, className = "" }: Props) {
  return (
    <a
      href={href}
      className={`inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full px-6 text-body font-semibold motion-safe:transition-colors motion-safe:duration-(--duration-base) ${styles[variant]} ${className}`}
    >
      {children}
    </a>
  );
}
