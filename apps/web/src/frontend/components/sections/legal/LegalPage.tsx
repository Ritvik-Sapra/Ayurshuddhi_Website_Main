import type { LegalBlock, LegalDocument } from "@/frontend/content/legal";
import { LEGAL_REVIEWED } from "@/frontend/content/legal";

function Block({ block }: { block: LegalBlock }) {
  if (block.type === "p") return <p className="text-body">{block.text}</p>;
  if (block.type === "list") {
    return (
      <ul className="flex list-disc flex-col gap-2 pl-5 text-body marker:text-accent-soft">
        {block.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    );
  }
  return (
    <>
      {/* Phones: one card per row, each cell under its column heading. Same words as the table. */}
      <ul aria-label={block.caption} className="flex flex-col gap-3 text-small md:hidden">
        {block.rows.map((row) => (
          <li key={row[0]} className="rounded-sm border border-card-border px-4 py-3">
            <dl className="flex flex-col gap-3">
              {row.map((cell, index) => (
                <div key={block.head[index]} className="flex flex-col gap-0.5">
                  <dt className="font-semibold text-white">{block.head[index]}</dt>
                  <dd>{cell}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <Table block={block} />
    </>
  );
}

function Table({ block }: { block: Extract<LegalBlock, { type: "table" }> }) {
  return (
    // From md up. Scrolls sideways if the columns ever outgrow the page instead of squeezing them.
    <div
      className="hidden overflow-x-auto rounded-sm border border-card-border md:block"
      tabIndex={0}
    >
      <table className="w-full min-w-[480px] border-collapse text-left text-small">
        <caption className="sr-only">{block.caption}</caption>
        <thead>
          <tr className="bg-glass-strong">
            {block.head.map((cell) => (
              <th key={cell} scope="col" className="px-4 py-3 font-semibold text-white">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row) => (
            <tr key={row[0]} className="border-t border-card-border align-top">
              {row.map((cell, index) =>
                index === 0 ? (
                  <th key={cell} scope="row" className="px-4 py-3 font-normal text-white">
                    {cell}
                  </th>
                ) : (
                  <td key={cell} className="px-4 py-3">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Figma: Legal (Privacy / Terms). Title, version and last-updated date on the left, sections on the right (desktop). */
export function LegalPage({ document }: { document: LegalDocument }) {
  return (
    <section className="bg-green pb-20 pt-[144px] text-cream lg:pb-[120px] lg:pt-[196px]">
      {LEGAL_REVIEWED ? null : (
        <p
          role="note"
          className="mx-5 mb-8 rounded-sm bg-cream px-4 py-3 text-body font-semibold text-green-dark lg:mx-10"
        >
          Draft: pending legal review. Not final.
        </p>
      )}
      <div className="flex flex-col gap-8 lg:flex-row lg:justify-between lg:pl-10 lg:pr-[55px]">
        <header className="flex flex-col gap-3 px-5 lg:gap-6 lg:px-0">
          <h1 className="text-h1">{document.title}</h1>
          <dl className="flex flex-col gap-2">
            <dt className="text-card text-accent-soft">Last Updated</dt>
            <dd className="text-body">
              <time dateTime={document.lastUpdated.iso}>{document.lastUpdated.text}</time>
            </dd>
            <dt className="text-card text-accent-soft">Version</dt>
            <dd className="text-body">{document.version}</dd>
          </dl>
        </header>

        <div className="flex flex-col gap-8 px-5 lg:mt-[197px] lg:w-[640px] lg:shrink-0 lg:gap-10 lg:px-0">
          {document.sections.map((section) => (
            <section key={section.title} className="flex flex-col gap-4 lg:gap-5">
              <h2 className="text-h4 text-white">{section.title}</h2>
              {section.blocks.map((block, index) => (
                <Block key={index} block={block} />
              ))}
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}
