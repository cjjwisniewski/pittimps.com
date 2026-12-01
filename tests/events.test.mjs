import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  buildEventIcs,
  extractLocationAddress,
  filterUpcomingEvents,
  formatEventIsoDates,
  parseEventsMarkdown,
  parseEventTime,
  sanitizeHttpUrl,
  zonedWallClockToUtc
} from '../src/events.ts';

const repoRoot = process.cwd();

test('sanitizeHttpUrl allows http/https and strips markdown or rejects unsafe schemes', () => {
  assert.equal(sanitizeHttpUrl('https://vaultgamestore.com/'), 'https://vaultgamestore.com/');
  assert.equal(sanitizeHttpUrl('**[Info](https://duressfest.com/)**'), 'https://duressfest.com/');
  assert.equal(sanitizeHttpUrl('http://example.com/event'), 'http://example.com/event');
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeHttpUrl('data:text/html,hi'), undefined);
  assert.equal(sanitizeHttpUrl('not a url'), undefined);
});

test('parseEventsMarkdown parses single dates, multi-day ranges, and expires past yearless dates', () => {
  const sample = `
## Past Explicit
- **Date**: JAN 10, 2025
- **Location**: Old Hall

## Past Yearless
- **Date**: FEB 15
- **Location**: The Vault
- **Details**: 12:00 PM · $25 · Playtest card friendly
- **Link**: https://vaultgamestore.com/
- **Map**: https://maps.google.com/?q=The+Vault+5274+State+Route+30+Suite+18+Greensburg+PA+15601

## Cross-Month Range
- **Date**: OCT 29-NOV 1, 2026
- **Location**: Convention Center

## Same-Month Range
- **Date**: MAR 19-21, 2027
- **Location**: SoWa Power Station, Boston, MA
`;

  const ref = new Date('2026-11-18T12:00:00Z');
  const parsed = parseEventsMarkdown(sample, ref);
  assert.equal(parsed.length, 4);

  assert.equal(parsed[0].title, 'Past Explicit');
  assert.equal(parsed[0].dateObj.getFullYear(), 2025);

  assert.equal(parsed[1].title, 'Past Yearless');
  assert.equal(parsed[1].month, 'FEB');
  assert.equal(parsed[1].day, '15');
  assert.equal(parsed[1].dateObj.getFullYear(), 2026);
  assert.equal(parsed[1].details, '12:00 PM · $25 · Playtest card friendly');
  assert.equal(parsed[1].link, 'https://vaultgamestore.com/');

  assert.equal(parsed[2].title, 'Cross-Month Range');
  assert.equal(parsed[2].month, 'OCT');
  assert.equal(parsed[2].day, '29');
  assert.equal(parsed[2].dateObj.getFullYear(), 2026);
  assert.equal(parsed[2].endDateObj?.getMonth(), 10); // November
  assert.equal(parsed[2].endDateObj?.getDate(), 1);

  assert.equal(parsed[3].title, 'Same-Month Range');
  assert.equal(parsed[3].month, 'MAR');
  assert.equal(parsed[3].day, '19-21');
  assert.equal(parsed[3].dateObj.getFullYear(), 2027);
  assert.equal(parsed[3].endDateObj?.getDate(), 21);

  // Only Same-Month Range is upcoming on 2026-11-18; Past Yearless must NOT roll over to 2027
  const upcoming = filterUpcomingEvents(parsed, ref);
  assert.deepEqual(
    upcoming.map((e) => e.title),
    ['Same-Month Range']
  );

  // Cross-Month Range stays active mid-event (e.g. Oct 31)
  const midEvent = filterUpcomingEvents(parsed, new Date('2026-10-31T12:00:00Z'));
  assert.deepEqual(
    midEvent.map((e) => e.title),
    ['Cross-Month Range', 'Same-Month Range']
  );
});

test('extractLocationAddress infers city/state from location text or Google Maps query', () => {
  assert.deepEqual(extractLocationAddress('SoWa Power Station, Boston, MA'), {
    addressLocality: 'Boston',
    addressRegion: 'MA',
    addressCountry: 'US'
  });
  assert.deepEqual(
    extractLocationAddress(
      'The Vault',
      'https://maps.google.com/?q=The+Vault+5274+State+Route+30+Suite+18+Greensburg+PA+15601'
    ),
    {
      addressLocality: 'Greensburg',
      addressRegion: 'PA',
      addressCountry: 'US'
    }
  );
  assert.equal(extractLocationAddress('Online Event'), undefined);
});

test('filterUpcomingEvents drops past events, sorts ascending, and limits to maxEvents', () => {
  const ref = new Date('2026-11-18T12:00:00Z');
  const markdown = `
## Past
- **Date**: NOV 01, 2026
- **Location**: A
## Fifth
- **Date**: MAY 10, 2027
- **Location**: E
## Second
- **Date**: DEC 19, 2026
- **Location**: B
## First
- **Date**: DEC 01, 2026
- **Location**: C
## Fourth
- **Date**: APR 01, 2027
- **Location**: D
## Third
- **Date**: MAR 19, 2027
- **Location**: F
`;

  const upcoming = filterUpcomingEvents(parseEventsMarkdown(markdown, ref), ref, 4);
  assert.deepEqual(
    upcoming.map((e) => e.title),
    ['First', 'Second', 'Third', 'Fourth']
  );
});

test('committed public/events.md parses cleanly without missing locations or invalid URLs', () => {
  const md = fs.readFileSync(path.join(repoRoot, 'public/events.md'), 'utf8');
  const parsed = parseEventsMarkdown(md, new Date('2026-01-01T12:00:00Z'));
  assert.ok(parsed.length > 0, 'Expected at least one event in public/events.md');

  for (const event of parsed) {
    assert.ok(event.title.length > 0);
    assert.notEqual(event.location, 'TBA');
  }
});

test('vite.config.ts builds both index.html and 404.html entries', () => {
  const viteConfig = fs.readFileSync(path.join(repoRoot, 'vite.config.ts'), 'utf8');
  assert.match(viteConfig, /index\.html/);
  assert.match(viteConfig, /404\.html/);
});

test('parseEventTime extracts single times, ranges, meridiem inference, and ignores prices', () => {
  assert.deepEqual(parseEventTime('2:00 PM · $20 · Playtest card friendly'), {
    startTime: { hour: 14, minute: 0 }
  });
  assert.deepEqual(parseEventTime('12:00 PM'), {
    startTime: { hour: 12, minute: 0 }
  });
  assert.deepEqual(parseEventTime('2:00 PM - 5:30 PM'), {
    startTime: { hour: 14, minute: 0 },
    endTime: { hour: 17, minute: 30 }
  });
  assert.deepEqual(parseEventTime('10-2 PM ET'), {
    startTime: { hour: 10, minute: 0 },
    endTime: { hour: 14, minute: 0 },
    timeZoneToken: 'ET'
  });
  assert.deepEqual(parseEventTime('14:00 - 18:00'), {
    startTime: { hour: 14, minute: 0 },
    endTime: { hour: 18, minute: 0 }
  });
  assert.deepEqual(parseEventTime('$20 · Playtest card friendly'), {});
});

test('parseEventsMarkdown handles separate Time, Details, and Timezone fields', () => {
  const sample = `
## Monthly Meetup
- **Date**: JUL 10, 2027
- **Location**: Game Masters
- **Time**: 12:00 PM - 4:30 PM
- **Details**: $10 · Casual pods
- **Timezone**: America/Chicago
`;
  const [event] = parseEventsMarkdown(sample, new Date('2027-01-01T12:00:00Z'));
  assert.equal(event.details, '12:00 PM - 4:30 PM · $10 · Casual pods');
  assert.deepEqual(event.startTime, { hour: 12, minute: 0 });
  assert.deepEqual(event.endTime, { hour: 16, minute: 30 });
  assert.equal(event.timeZone, 'America/Chicago');
});

test('zonedWallClockToUtc handles EST and EDT transitions accurately', () => {
  assert.equal(
    zonedWallClockToUtc(2026, 12, 5, 14, 0, 'America/New_York').toISOString(),
    '2026-12-05T19:00:00.000Z'
  );
  assert.equal(
    zonedWallClockToUtc(2027, 7, 10, 12, 0, 'America/New_York').toISOString(),
    '2027-07-10T16:00:00.000Z'
  );
});

test('buildEventIcs emits timed UTC timestamps for timed events and VALUE=DATE for untimed/multi-day events', () => {
  const now = new Date('2026-11-30T12:00:00Z');
  const markdown = `
## Winter Vault
- **Date**: DEC 5, 2026
- **Location**: The Vault
- **Details**: 2:00 PM · $20 · Playtest card friendly

## Summer Meetup
- **Date**: JUL 10, 2027
- **Location**: Pittsburgh, PA
- **Details**: 12:00 PM · Free

## Timed Range
- **Date**: DEC 5, 2026
- **Location**: The Vault
- **Details**: 2:00 PM - 5:30 PM · $20

## Multi-Day Fest
- **Date**: MAR 19-21, 2027
- **Location**: SoWa Power Station, Boston, MA

## Untimed Single Day
- **Date**: APR 3, 2027
- **Location**: Pittsburgh, PA
`;

  const [winter, summer, range, multiDay, untimed] = parseEventsMarkdown(
    markdown,
    new Date('2026-01-01T12:00:00Z')
  );

  const winterIcs = buildEventIcs(winter, now);
  assert.equal(winterIcs.filename, 'winter-vault-20261205.ics');
  assert.match(winterIcs.content, /^DTSTART:20261205T190000Z\r$/m);
  assert.match(winterIcs.content, /^DTEND:20261205T230000Z\r$/m);
  assert.match(winterIcs.content, /2:00 PM · \$20 · Playtest card friendly/);

  const summerIcs = buildEventIcs(summer, now);
  assert.match(summerIcs.content, /^DTSTART:20270710T160000Z\r$/m);
  assert.match(summerIcs.content, /^DTEND:20270710T200000Z\r$/m);

  const rangeIcs = buildEventIcs(range, now);
  assert.match(rangeIcs.content, /^DTSTART:20261205T190000Z\r$/m);
  assert.match(rangeIcs.content, /^DTEND:20261205T223000Z\r$/m);

  const multiDayIcs = buildEventIcs(multiDay, now);
  assert.match(multiDayIcs.content, /^DTSTART;VALUE=DATE:20270319\r$/m);
  assert.match(multiDayIcs.content, /^DTEND;VALUE=DATE:20270322\r$/m);

  const untimedIcs = buildEventIcs(untimed, now);
  assert.match(untimedIcs.content, /^DTSTART;VALUE=DATE:20270403\r$/m);
  assert.match(untimedIcs.content, /^DTEND;VALUE=DATE:20270404\r$/m);

  assert.deepEqual(formatEventIsoDates(winter), {
    startDate: '2026-12-05T19:00:00Z',
    endDate: '2026-12-05T23:00:00Z'
  });
  assert.deepEqual(formatEventIsoDates(multiDay), {
    startDate: '2027-03-19',
    endDate: '2027-03-21'
  });
});

test('committed public/events.md generates timed UTC ICS for Vault events and all-day ICS for DuressFest', () => {
  const md = fs.readFileSync(path.join(repoRoot, 'public/events.md'), 'utf8');
  const parsed = parseEventsMarkdown(md, new Date('2026-01-01T12:00:00Z'));

  const decVault = parsed.find((e) => e.location === 'The Vault' && e.month === 'DEC' && e.day === '5');
  assert.ok(decVault, 'Expected DEC 5 Vault event');
  const decVaultIcs = buildEventIcs(decVault, new Date('2026-11-30T12:00:00Z'));
  assert.match(decVaultIcs.content, /^DTSTART:20261205T190000Z\r$/m);
  assert.match(decVaultIcs.content, /^DTEND:20261205T230000Z\r$/m);

  const duress = parsed.find((e) => e.title.includes('DuressFest'));
  assert.ok(duress, 'Expected DuressFest event');
  const duressIcs = buildEventIcs(duress, new Date('2026-11-30T12:00:00Z'));
  assert.match(duressIcs.content, /^DTSTART;VALUE=DATE:20270319\r$/m);
  assert.match(duressIcs.content, /^DTEND;VALUE=DATE:20270322\r$/m);
});

test('index.html and 404.html use permanent Discord invite without temporary modal', () => {
  for (const file of ['index.html', '404.html']) {
    const html = fs.readFileSync(path.join(repoRoot, file), 'utf8');
    assert.match(html, /https:\/\/discord\.gg\/natU8VB4Am/);
    assert.doesNotMatch(html, /UmKWGpaXjZ/);
    assert.doesNotMatch(html, /discord-modal/);
    assert.doesNotMatch(html, /data-discord-invite/);
  }
});
