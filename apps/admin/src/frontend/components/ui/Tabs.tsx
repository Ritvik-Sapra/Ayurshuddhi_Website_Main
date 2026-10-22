import Link from "next/link";

type TabsProps = {
  label: string;
  items: { key: string; label: string; href: string; count?: number }[];
  activeKey: string;
};

/**
 * Segmented tabs made of links, so the choice lives in the URL and works without scripts. Each
 * tab can show how many rows it holds ("Upcoming 3").
 */
export function Tabs({ label, items, activeKey }: TabsProps) {
  return (
    <nav aria-label={label}>
      <ul className="inline-flex flex-wrap rounded-card border border-border bg-surface p-1">
        {items.map((item) => {
          const active = item.key === activeKey;
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center gap-2 rounded-card px-3 sm:min-h-9 sm:px-4 ${
                  active ? "bg-canvas font-semibold text-ink" : "text-ink-muted hover:text-ink"
                }`}
              >
                {item.label}
                {item.count !== undefined ? (
                  <span className="tabular-nums text-ink-muted">{item.count}</span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
