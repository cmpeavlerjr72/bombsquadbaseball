import { NextResponse } from "next/server";
import { can } from "@/lib/auth";
import { getEvent } from "@/lib/events";
import { attendanceToCsv, getEventAttendance } from "@/lib/attendance";

/** §11 "Export attendance" for a single event. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ eventId: string }> },
) {
  if (!(await can("attendance.export"))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const { eventId } = await params;
  const event = await getEvent(eventId);
  if (!event) return new NextResponse("Event not found", { status: 404 });

  const rows = await getEventAttendance(eventId);
  const slug = event.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);

  return new NextResponse(attendanceToCsv(event, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="attendance-${slug}-${event.event_date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
