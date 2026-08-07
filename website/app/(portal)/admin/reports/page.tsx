import Link from "next/link";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  DataTable,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui/DataTable";
import { requirePermission } from "@/lib/auth";
import { REPORTS, buildReport, type ReportKey } from "@/lib/reports";

export const metadata: Metadata = { title: "Reports" };

/** §20 Reports — six named reports, each viewable and exportable as CSV. */
export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ report?: string }>;
}) {
  const params = await searchParams;
  await requirePermission("reports.view");

  const key = REPORTS.find((report) => report.key === params.report)?.key as
    | ReportKey
    | undefined;

  const report = key ? await buildReport(key) : null;

  return (
    <>
      <PageHeader
        title="Reports"
        description="Pull the numbers for a board meeting, a treasurer, or a tournament check-in."
        actions={
          report ? (
            <Button href={`/api/reports/${report.key}`} size="sm">
              Download CSV
            </Button>
          ) : null
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((item) => (
          <Link
            key={item.key}
            href={`/admin/reports?report=${item.key}`}
            className={`block rounded-lg border px-4 py-3 transition-colors ${
              item.key === key
                ? "border-primary bg-primary/5"
                : "border-border bg-surface hover:border-primary"
            }`}
          >
            <span className="block text-sm font-bold text-ink">{item.title}</span>
            <span className="block text-xs text-muted">{item.description}</span>
          </Link>
        ))}
      </div>

      {!report ? (
        <Card>
          <p className="text-sm text-muted">Choose a report above to preview it.</p>
        </Card>
      ) : report.rows.length === 0 ? (
        <Card>
          <h2 className="text-lg font-bold text-ink">{report.title}</h2>
          <p className="mt-1 text-sm text-muted">
            No data yet — this report fills in as the organization is used.
          </p>
        </Card>
      ) : (
        <>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-bold text-ink">{report.title}</h2>
            <p className="text-sm text-muted">
              {report.rows.length} row{report.rows.length === 1 ? "" : "s"}
            </p>
          </div>

          <DataTable>
            <TableHead columns={report.columns} />
            <TableBody>
              {report.rows.map((row, index) => (
                <TableRow key={index}>
                  {row.map((cell, cellIndex) => (
                    <TableCell
                      key={cellIndex}
                      className={cellIndex === 0 ? "font-medium text-ink" : "text-muted"}
                    >
                      {cell || "—"}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </DataTable>
        </>
      )}
    </>
  );
}
