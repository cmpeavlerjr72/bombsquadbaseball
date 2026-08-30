-- 0005 — Recurring events (§9).
--
-- Recurrence is materialized: creating a repeating event inserts one ordinary
-- `events` row per occurrence, and every row created together shares one
-- `series_id`. Each occurrence keeps its own RSVPs, attendance sheet, and
-- cancelled flag, and the calendar / iCal feed need no special handling.
-- A null series_id simply means the event does not repeat.

alter table public.events
  add column series_id uuid;

comment on column public.events.series_id is
  'Shared by every occurrence of a repeating event created together; null for one-off events.';

-- Only series rows are ever looked up by series_id (e.g. "cancel the rest of
-- this series"), so the index skips the null majority.
create index events_series_idx on public.events (series_id)
  where series_id is not null;
