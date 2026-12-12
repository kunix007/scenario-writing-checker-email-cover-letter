// A section's comparison table: the copy's own columns and rows, links and
// quotes inline. Every content page that shows a section as a table uses
// this one renderer, so cell markup stays identical everywhere.

import { InlineText } from "@/components/site/InlineText";
import type { PageSection } from "@/lib/content";

export function SectionTable({ section }: { section: PageSection }) {
  const table = section.table;
  if (!table) return null;
  const columns = table.columns ?? [];
  return (
    <div className="ss-table-wrap">
      <table>
        {columns.length ? (
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {(table.rows ?? []).map((row, i) => (
            <tr key={row.cells?.[0] ?? i}>
              {(row.cells ?? []).map((cell, j) =>
                j === 0 ? (
                  <th key={j} scope="row">
                    <InlineText text={cell} />
                  </th>
                ) : (
                  <td key={j}>
                    <InlineText text={cell} />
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

export default SectionTable;
