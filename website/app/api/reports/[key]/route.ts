import { NextResponse } from "next/server";
import { can } from "@/lib/auth";
import { REPORTS, buildReport, reportToCsv, type ReportKey } from "@/lib/reports";

/** §20 CSV export. Same data as the on-screen table, so they cannot disagree. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  if (!(await can("reports.view"))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const { key } = await params;
  const valid = REPORTS.some((report) => report.key === key);
  if (!valid) return new NextResponse("Unknown report", { status: 404 });

  const report = await buildReport(key as ReportKey);
  const stamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(reportToCsv(report), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="bomb-squad-${key}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
