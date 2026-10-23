import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  /** One plain sentence under the title. */
  intro?: string;
  children?: ReactNode;
};

export function PageHeader({ title, intro, children }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="text-title font-semibold">{title}</h1>
      {intro ? <p className="text-ink-muted">{intro}</p> : null}
      {children}
    </header>
  );
}
