-- 0006 — Sponsor tiers renamed to the ladder in the client's sponsorship
-- packet (2026-08-30): Team Champion / Grand Slam / Triple / Double / Single,
-- plus "family" for direct player sponsorships.
--
-- `sponsors.tier` is plain text — labels, prices, and benefits live in
-- content/sponsors.ts, so a wording change never needs a migration. This one
-- only remaps the old placeholder keys and moves the column default.

update sponsors set tier = 'team-champion' where tier = 'diamond';
update sponsors set tier = 'grand-slam'    where tier = 'gold';
update sponsors set tier = 'triple'        where tier = 'silver';
update sponsors set tier = 'single'        where tier = 'supporter';

alter table sponsors alter column tier set default 'single';
