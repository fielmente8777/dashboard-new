import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useMemo, useState } from "react";

// Click a column's header to sort by it: highest first, click again for
// lowest first. A column sorts by `sortValue(row)`, else by `row[key]`;
// `sortable: false` leaves it out (switches, arrows).
//
//   const { columns, rows } = useSortableColumns(myColumns, myRows, { key: "cost", dir: "desc" });
export const useSortableColumns = (columns, rows, initial = { key: "cost", dir: "desc" }) => {
  const [sort, setSort] = useState(initial);

  const sorted = useMemo(() => {
    const column = columns.find((c) => c.key === sort.key);
    if (!column) return rows;
    const value = (row) => (column.sortValue ? column.sortValue(row) : row[column.key]);
    const factor = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = value(a);
      const y = value(b);
      if (typeof x === "string" || typeof y === "string") {
        return factor * String(x ?? "").localeCompare(String(y ?? ""), undefined, { numeric: true });
      }
      // empty values always last
      if (x == null || Number.isNaN(x)) return 1;
      if (y == null || Number.isNaN(y)) return -1;
      return factor * (x - y);
    });
  }, [columns, rows, sort]);

  const withHeaders = columns.map((column) => {
    if (column.sortable === false || !column.header) return column;
    const active = sort.key === column.key;
    const right = String(column.className || "").includes("text-right");
    return {
      ...column,
      header: (
        <button
          type="button"
          onClick={() =>
            setSort((s) =>
              s.key === column.key
                ? { key: column.key, dir: s.dir === "desc" ? "asc" : "desc" }
                : { key: column.key, dir: typeof column.sortValue === "function" || !right ? "asc" : "desc" },
            )
          }
          aria-label={`Sort by ${typeof column.header === "string" ? column.header : column.key}`}
          className={`inline-flex items-center gap-1 uppercase tracking-wide hover:text-app-text ${
            active ? "text-app-text" : ""
          } ${right ? "flex-row-reverse" : ""}`}
        >
          {column.header}
          {active ? (
            sort.dir === "desc" ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />
          ) : (
            <ArrowUpDown className="size-3 opacity-40" />
          )}
        </button>
      ),
    };
  });

  return { columns: withHeaders, rows: sorted, sort, setSort };
};
