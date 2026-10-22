import { overview } from "@/frontend/content/overview";
import { formatDate } from "@/frontend/lib/format";
import { formatClinicWeekday } from "@ayurshuddhi/shared/dates";

type Day = { day: string; total: number };

/**
 * Bars for a run of days, built from plain HTML and CSS so the text keeps its size on any screen.
 * Counts sit above the bars, today is labelled "Today", and the busiest day is tagged and named
 * in the sentence underneath. All zero: one plain line instead of a flat chart.
 */
function Bars({ days, now }: { days: Day[]; now: Date }) {
  const { chart } = overview;
  const max = Math.max(...days.map((entry) => entry.total));
  if (max === 0) return <p className="font-semibold">{chart.empty(days.length)}</p>;

  // The latest day wins a tie, so "busiest" points at the most recent one.
  const busiest = days.findLastIndex((entry) => entry.total === max);

  return (
    <div className="flex flex-col gap-3">
      <div aria-hidden="true">
        <ol className="flex h-44 items-end gap-1 border-b border-stat-line">
          {days.map((entry, index) => (
            <li
              key={entry.day}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
            >
              {index === busiest ? (
                <span className="text-xs font-semibold">{chart.busiestTag}</span>
              ) : null}
              <span className="text-xs tabular-nums">{entry.total}</span>
              <span
                className="mt-1 w-3/5 rounded-t-card bg-stat-ink"
                style={{ height: `calc(${entry.total / max} * (100% - 3rem))` }}
              />
            </li>
          ))}
        </ol>
        <ol className="flex gap-1 pt-2">
          {days.map((entry, index) => (
            <li
              key={entry.day}
              className={`min-w-0 flex-1 whitespace-nowrap text-center text-xs ${
                index === days.length - 1 ? "font-semibold" : ""
              }`}
            >
              {index === days.length - 1
                ? chart.today
                : `${formatClinicWeekday(entry.day)} ${Number(entry.day.slice(8))}`}
            </li>
          ))}
        </ol>
      </div>
      <p className="font-semibold">
        {chart.summary({ date: formatDate(days[busiest].day, now), total: max })}
      </p>
    </div>
  );
}

/**
 * Requests per day on a butter panel: 14 days on wide screens, the last 7 below 640px, never a
 * horizontal scroll. Screen readers get the same numbers as a table.
 */
export function RequestsChart({ days, now }: { days: Day[]; now: Date }) {
  const { chart } = overview;
  return (
    <section className="flex flex-col gap-4 rounded-card bg-stat-bg p-4 text-stat-ink sm:p-6">
      <div>
        <h2 className="text-lg font-semibold">{chart.title}</h2>
        <p className="hidden sm:block">{chart.intro(days.length)}</p>
        <p className="sm:hidden">{chart.intro(7)}</p>
      </div>
      <div className="hidden sm:block">
        <Bars days={days} now={now} />
      </div>
      <div className="sm:hidden">
        <Bars days={days.slice(-7)} now={now} />
      </div>
      {/* sr-only goes on a wrapper, not the table: Firefox does not clip a table's <caption>. */}
      <div className="sr-only">
        <table>
          <caption>{chart.tableCaption}</caption>
          <thead>
            <tr>
              <th scope="col">{chart.dayColumn}</th>
              <th scope="col">{chart.countColumn}</th>
            </tr>
          </thead>
          <tbody>
            {days.map((entry) => (
              <tr key={entry.day}>
                <th scope="row">{formatDate(entry.day, now)}</th>
                <td>{entry.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
