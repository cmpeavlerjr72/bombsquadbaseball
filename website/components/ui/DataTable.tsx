import type { ReactNode } from "react";

/**
 * DataTable — the standard table used by every admin list and report.
 *
 * Wide tables scroll horizontally inside their own container rather than
 * pushing the page sideways, which is what keeps roster and payment tables
 * usable on a phone (§22).
 */

export function DataTable({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface">
      <table className="w-full min-w-full text-left text-sm">{children}</table>
    </div>
  );
}

export function TableHead({ columns }: { columns: (string | ReactNode)[] }) {
  return (
    <thead className="border-b border-border bg-surface-alt">
      <tr>
        {columns.map((column, index) => (
          <th
            key={index}
            scope="col"
            className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-muted whitespace-nowrap"
          >
            {column}
          </th>
        ))}
      </tr>
    </thead>
  );
}

export function TableBody({ children }: { children: ReactNode }) {
  return <tbody className="divide-y divide-border">{children}</tbody>;
}

export function TableRow({ children }: { children: ReactNode }) {
  return <tr className="transition-colors hover:bg-surface-alt/60">{children}</tr>;
}

export function TableCell({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <td className={`px-4 py-3 align-middle ${className}`}>{children}</td>;
}
