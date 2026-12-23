import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  buildEventIcs,
  extractLocationAddress,
  extractMapLocationQuery,
  filterUpcomingEvents,
  formatEventIsoDates,
  parseEventsMarkdown,
  parseEventTime,
  resolveEventIcsLocation,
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

test('extractLocationAddress infers city/state from location text, explicit address, or Google Maps query', () => {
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
  assert.deepEqual(
    extractLocationAddress(
      'The Vault',
      'https://maps.google.com/?q=The+Vault,+5274+State+Route+30+Suite+18,+Greensburg,+PA+15601'
    ),
    {
      addressLocality: 'Greensburg',
      addressRegion: 'PA',
      addressCountry: 'US'
    }
  );
  assert.deepEqual(
    extractLocationAddress(
      'Midtown Venue',
      'https://maps.google.com/?q=Midtown+Venue,+123+Main+St,+New+York,+NY+10001'
    ),
    {
      addressLocality: 'New York',
      addressRegion: 'NY',
      addressCountry: 'US'
    }
  );
  assert.deepEqual(
    extractLocationAddress(
      'Secret Spot',
      'https://maps.app.goo.gl/abc123',
      '550 Harrison Ave, Boston, MA 02118'
    ),
    {
      addressLocality: 'Boston',
      addressRegion: 'MA',
      addressCountry: 'US'
    }
  );
  assert.equal(extractLocationAddress('Online Event'), undefined);
});

test('extractMapLocationQuery parses Google and Apple Maps URLs and skips short links or coordinates', () => {
  assert.equal(
    extractMapLocationQuery(
      'https://maps.google.com/?q=The+Vault,+5274+State+Route+30+Suite+18,+Greensburg,+PA+15601'
    ),
    'The Vault, 5274 State Route 30 Suite 18, Greensburg, PA 15601'
  );
  assert.equal(
    extractMapLocationQuery(
      'https://maps.google.com/?q=The+Vault+5274+State+Route+30+Suite+18+Greensburg+PA+15601'
    ),
    'The Vault 5274 State Route 30 Suite 18 Greensburg PA 15601'
  );
  assert.equal(
    extractMapLocationQuery(
      'https://www.google.com/maps/search/?api=1&query=SoWa+Power+Station,+550+Harrison+Ave,+Boston,+MA+02118'
    ),
    'SoWa Power Station, 550 Harrison Ave, Boston, MA 02118'
  );
  assert.equal(
    extractMapLocationQuery(
      'https://www.google.com/maps/place/David+L.+Lawrence+Convention+Center,+1000+Fort+Duquesne+Blvd,+Pittsburgh,+PA+15222/@40.4457,-79.9963,17z'
    ),
    'David L. Lawrence Convention Center, 1000 Fort Duquesne Blvd, Pittsburgh, PA 15222'
  );
  assert.equal(
    extractMapLocationQuery(
      'https://maps.apple.com/?q=The+Vault&address=5274+State+Route+30+Suite+18,+Greensburg,+PA+15601'
    ),
    'The Vault, 5274 State Route 30 Suite 18, Greensburg, PA 15601'
  );
  assert.equal(extractMapLocationQuery('https://maps.google.com/?q=40.4406,-79.9959'), undefined);
  assert.equal(extractMapLocationQuery('https://maps.google.com/?q=loc:40.4406,-79.9959'), undefined);
  assert.equal(extractMapLocationQuery('https://maps.app.goo.gl/xyz123'), undefined);
  assert.equal(extractMapLocationQuery(undefined), undefined);
});

test('resolveEventIcsLocation combines venue and address without duplication and respects Address overrides', () => {
  assert.equal(
    resolveEventIcsLocation({
      location: 'The Vault',
      address: '5274 State Route 30 Suite 18, Greensburg, PA 15601',
      map: 'https://maps.app.goo.gl/xyz123'
    }),
    'The Vault, 5274 State Route 30 Suite 18, Greensburg, PA 15601'
  );
  assert.equal(
    resolveEventIcsLocation({
      location: 'The Vault',
      map: 'https://maps.google.com/?q=The+Vault,+5274+State+Route+30+Suite+18,+Greensburg,+PA+15601'
    }),
    'The Vault, 5274 State Route 30 Suite 18, Greensburg, PA 15601'
  );
  assert.equal(
    resolveEventIcsLocation({
      location: 'The Vault',
      map: 'https://maps.google.com/?q=The+Vault+5274+State+Route+30+Suite+18+Greensburg+PA+15601'
    }),
    'The Vault, 5274 State Route 30 Suite 18 Greensburg PA 15601'
  );
  assert.equal(
    resolveEventIcsLocation({
      location: 'The Vault',
      map: 'https://maps.google.com/?q=5274+State+Route+30+Suite+18,+Greensburg,+PA+15601'
    }),
    'The Vault, 5274 State Route 30 Suite 18, Greensburg, PA 15601'
  );
  assert.equal(
    resolveEventIcsLocation({
      location: 'SoWa Power Station, Boston, MA',
      map: 'https://maps.google.com/?q=550+Harrison+Ave,+Boston,+MA+02118'
    }),
    'SoWa Power Station, 550 Harrison Ave, Boston, MA 02118'
  );
  assert.equal(
    resolveEventIcsLocation({
      location: 'SoWa Power Station, Boston, MA',
      map: 'https://maps.google.com/?q=SoWa+Power+Station'
    }),
    'SoWa Power Station, Boston, MA'
  );
  assert.equal(
    resolveEventIcsLocation({
      location: 'The Vault',
      map: 'https://maps.app.goo.gl/xyz123'
    }),
    'The Vault'
  );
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

test('parseEventsMarkdown ignores date/location substrings inside other fields', () => {
  const ref = new Date('2026-11-18T12:00:00Z');
  const markdown = `
# Events
## Test Event
- **Date**: DEC 19, 2026
- **Location**: The Vault
- **Details**: Updated start time for new location in Strip District
- **Link**: https://example.com/update
`;
  const parsed = parseEventsMarkdown(markdown, ref);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'Test Event');
  assert.equal(parsed[0].month, 'DEC');
  assert.equal(parsed[0].day, '19');
  assert.equal(parsed[0].location, 'The Vault');
  assert.equal(parsed[0].link, 'https://example.com/update');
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

test('parseEventsMarkdown handles separate Time, Details, Address, and Timezone fields', () => {
  const sample = `
## Monthly Meetup
- **Date**: JUL 10, 2027
- **Location**: Game Masters
- **Address**: 123 Main St, Chicago, IL 60601
- **Time**: 12:00 PM - 4:30 PM
- **Details**: $10 · Casual pods
- **Timezone**: America/Chicago

## Inferred Address Timezone
- **Date**: JUL 17, 2027
- **Location**: Windy City Games
- **Address**: 456 Elm St, Chicago, IL 60602
- **Time**: 1:00 PM
`;
  const [event, inferred] = parseEventsMarkdown(sample, new Date('2027-01-01T12:00:00Z'));
  assert.equal(event.address, '123 Main St, Chicago, IL 60601');
  assert.equal(event.details, '12:00 PM - 4:30 PM · $10 · Casual pods');
  assert.deepEqual(event.startTime, { hour: 12, minute: 0 });
  assert.deepEqual(event.endTime, { hour: 16, minute: 30 });
  assert.equal(event.timeZone, 'America/Chicago');

  assert.equal(inferred.address, '456 Elm St, Chicago, IL 60602');
  assert.equal(inferred.timeZone, 'America/Chicago');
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

  const unfoldIcs = (ics) => ics.replace(/\r\n /g, '');
  const assertFolded = (ics) => {
    for (const line of ics.split('\r\n')) {
      assert.ok(Buffer.byteLength(line, 'utf8') <= 75, `ICS line exceeds 75 octets: ${line}`);
    }
  };

  const winterIcs = buildEventIcs(winter, now);
  assertFolded(winterIcs.content);
  const winterUnfolded = unfoldIcs(winterIcs.content);
  assert.equal(winterIcs.filename, 'winter-vault-20261205.ics');
  assert.match(winterUnfolded, /^DTSTART:20261205T190000Z\r?$/m);
  assert.match(winterUnfolded, /^DTEND:20261205T230000Z\r?$/m);
  assert.match(winterUnfolded, /^LOCATION:The Vault\r?$/m);
  assert.match(winterUnfolded, /2:00 PM · \$20 · Playtest card friendly/);
  assert.doesNotMatch(winterUnfolded, /Map:/);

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

test('committed public/events.md generates timed UTC ICS for Vault events and full map locations', () => {
  const md = fs.readFileSync(path.join(repoRoot, 'public/events.md'), 'utf8');
  const parsed = parseEventsMarkdown(md, new Date('2026-01-01T12:00:00Z'));
  const unfoldIcs = (ics) => ics.replace(/\r\n /g, '');

  const eternal = parsed.find((e) => e.title.includes('Eternal Weekend'));
  assert.ok(eternal, 'Expected Eternal Weekend event');
  const eternalIcs = buildEventIcs(eternal, new Date('2026-11-30T12:00:00Z'));
  const eternalUnfolded = unfoldIcs(eternalIcs.content);
  assert.match(
    eternalUnfolded,
    /^LOCATION:David L\. Lawrence Convention Center\\, 1000 Fort Duquesne Blvd\\, Pittsburgh\\, PA 15222\r?$/m
  );
  assert.match(
    eternalUnfolded,
    /Map: https:\/\/maps\.google\.com\/\?q=David\+L\.\+Lawrence\+Convention\+Center%2C\+1000\+Fort\+Duquesne\+Blvd%2C\+Pittsburgh%2C\+PA\+15222\r?$/m
  );

  const decVault = parsed.find((e) => e.location === 'The Vault' && e.month === 'DEC' && e.day === '5');
  assert.ok(decVault, 'Expected DEC 5 Vault event');
  const decVaultIcs = buildEventIcs(decVault, new Date('2026-11-30T12:00:00Z'));
  const decVaultUnfolded = unfoldIcs(decVaultIcs.content);
  assert.match(decVaultUnfolded, /^DTSTART:20261205T190000Z\r?$/m);
  assert.match(decVaultUnfolded, /^DTEND:20261205T230000Z\r?$/m);
  assert.match(
    decVaultUnfolded,
    /^LOCATION:The Vault\\, 5274 State Route 30 Suite 18\\, Greensburg\\, PA 15601\r?$/m
  );
  assert.match(
    decVaultUnfolded,
    /Map: https:\/\/maps\.google\.com\/\?q=The\+Vault%2C\+5274\+State\+Route\+30\+Suite\+18%2C\+Greensburg%2C\+PA\+15601\r?$/m
  );

  const duress = parsed.find((e) => e.title.includes('DuressFest'));
  assert.ok(duress, 'Expected DuressFest event');
  const duressIcs = buildEventIcs(duress, new Date('2026-11-30T12:00:00Z'));
  const duressUnfolded = unfoldIcs(duressIcs.content);
  assert.match(duressUnfolded, /^DTSTART;VALUE=DATE:20270319\r?$/m);
  assert.match(duressUnfolded, /^DTEND;VALUE=DATE:20270322\r?$/m);
  assert.match(
    duressUnfolded,
    /^LOCATION:SoWa Power Station\\, 550 Harrison Ave\\, Boston\\, MA 02118\r?$/m
  );
  assert.match(
    duressUnfolded,
    /Map: https:\/\/maps\.google\.com\/\?q=SoWa\+Power\+Station%2C\+550\+Harrison\+Ave%2C\+Boston%2C\+MA\+02118\r?$/m
  );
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
