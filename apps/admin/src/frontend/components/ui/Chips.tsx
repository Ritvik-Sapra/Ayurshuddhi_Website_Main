import Link from "next/link";

type ChipsProps = {
  /** Visible label, e.g. "Status". */
  title: string;
  label: string;
  items: { key: string; label: string; href: string }[];
  activeKey: string;
};

/** A row of filter chips, one active at a time. Links, so the choice lives in the URL. */
export function Chips({ title, label, items, activeKey }: ChipsProps) {
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">{title}</span>
      <ul className="flex flex-wrap gap-2">
        {items.map((item) => {
          const active = item.key === activeKey;
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={active ? "true" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full border px-4 sm:min-h-9 ${
                  active
                    ? "border-ink bg-ink font-semibold text-canvas"
                    : "border-border bg-canvas text-ink hover:bg-surface"
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
