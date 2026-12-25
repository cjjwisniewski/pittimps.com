export interface EventClockTime {
  hour: number;
  minute: number;
}

export interface GeneratedIcs {
  filename: string;
  content: string;
}

export interface ParsedEvent {
  title: string;
  location: string;
  address?: string;
  details?: string;
  month: string;
  day: string;
  dateObj: Date;
  endDateObj?: Date;
  startTime?: EventClockTime;
  endTime?: EventClockTime;
  timeZone?: string;
  link?: string;
  map?: string;
}

export const DEFAULT_TIME_ZONE = 'America/New_York';
export const DEFAULT_EVENT_DURATION_MINUTES = 240;

const TIME_ZONE_ABBREVIATIONS: Record<string, string> = {
  ET: 'America/New_York',
  EST: 'America/New_York',
  EDT: 'America/New_York',
  CT: 'America/Chicago',
  CST: 'America/Chicago',
  CDT: 'America/Chicago',
  MT: 'America/Denver',
  MST: 'America/Denver',
  MDT: 'America/Denver',
  PT: 'America/Los_Angeles',
  PST: 'America/Los_Angeles',
  PDT: 'America/Los_Angeles',
  UTC: 'UTC',
  GMT: 'UTC'
};

const STATE_TIME_ZONES: Record<string, string> = {
  // Eastern
  CT: 'America/New_York',
  DC: 'America/New_York',
  DE: 'America/New_York',
  FL: 'America/New_York',
  GA: 'America/New_York',
  IN: 'America/New_York',
  KY: 'America/New_York',
  MA: 'America/New_York',
  MD: 'America/New_York',
  ME: 'America/New_York',
  MI: 'America/New_York',
  NC: 'America/New_York',
  NH: 'America/New_York',
  NJ: 'America/New_York',
  NY: 'America/New_York',
  OH: 'America/New_York',
  PA: 'America/New_York',
  RI: 'America/New_York',
  SC: 'America/New_York',
  VA: 'America/New_York',
  VT: 'America/New_York',
  WV: 'America/New_York',
  // Central
  AL: 'America/Chicago',
  AR: 'America/Chicago',
  IA: 'America/Chicago',
  IL: 'America/Chicago',
  KS: 'America/Chicago',
  LA: 'America/Chicago',
  MN: 'America/Chicago',
  MO: 'America/Chicago',
  MS: 'America/Chicago',
  ND: 'America/Chicago',
  NE: 'America/Chicago',
  OK: 'America/Chicago',
  SD: 'America/Chicago',
  TN: 'America/Chicago',
  TX: 'America/Chicago',
  WI: 'America/Chicago',
  // Mountain
  AZ: 'America/Phoenix',
  CO: 'America/Denver',
  ID: 'America/Denver',
  MT: 'America/Denver',
  NM: 'America/Denver',
  UT: 'America/Denver',
  WY: 'America/Denver',
  // Pacific
  CA: 'America/Los_Angeles',
  NV: 'America/Los_Angeles',
  OR: 'America/Los_Angeles',
  WA: 'America/Los_Angeles',
  // Alaska / Hawaii
  AK: 'America/Anchorage',
  HI: 'Pacific/Honolulu'
};

export interface EventPostalAddress {
  addressLocality: string;
  addressRegion: string;
  addressCountry: string;
}

function normalizeAddressSpaces(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/^[,\s]+|[,\s]+$/g, '')
    .trim();
}

function isCoordinateString(value: string): boolean {
  return /^(?:loc:)?-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/i.test(value.trim());
}

function insertCommaAfterPrefix(fullText: string, prefixLength: number): string {
  const rest = fullText.slice(prefixLength);
  if (rest && !rest.startsWith(',')) {
    return `${fullText.slice(0, prefixLength)}, ${rest.trimStart()}`;
  }
  return fullText;
}

function combineVenueAndAddress(location: string, address: string): string {
  const cleanLocation = normalizeAddressSpaces(location);
  const cleanAddress = normalizeAddressSpaces(address);

  if (!cleanAddress) return cleanLocation;
  if (!cleanLocation || cleanLocation.toUpperCase() === 'TBA') return cleanAddress;

  const lowerLoc = cleanLocation.toLowerCase();
  const lowerAddr = cleanAddress.toLowerCase();

  if (
    cleanLocation.length > cleanAddress.length &&
    lowerLoc.startsWith(lowerAddr) &&
    /^[\s,]/.test(cleanLocation.slice(cleanAddress.length))
  ) {
    return cleanLocation;
  }

  if (lowerAddr === lowerLoc) return cleanAddress;

  if (lowerAddr.startsWith(lowerLoc) && /^[\s,]/.test(cleanAddress.slice(cleanLocation.length))) {
    return insertCommaAfterPrefix(cleanAddress, cleanLocation.length);
  }

  if (lowerAddr.includes(lowerLoc)) {
    return cleanAddress;
  }

  const commaIndex = cleanLocation.indexOf(',');
  if (commaIndex !== -1) {
    const venueOnly = cleanLocation.slice(0, commaIndex).trim();
    const locSuffix = cleanLocation.slice(commaIndex + 1).trim();
    const lowerVenue = venueOnly.toLowerCase();
    const lowerSuffix = locSuffix.toLowerCase();

    if (
      lowerVenue &&
      lowerAddr.startsWith(lowerVenue) &&
      /^[\s,]/.test(cleanAddress.slice(venueOnly.length))
    ) {
      return insertCommaAfterPrefix(cleanAddress, venueOnly.length);
    }

    if (lowerVenue && lowerAddr.includes(lowerVenue)) {
      return cleanAddress;
    }

    if (lowerSuffix && lowerAddr.includes(lowerSuffix)) {
      return `${venueOnly}, ${cleanAddress}`;
    }
  }

  return `${cleanLocation}, ${cleanAddress}`;
}

export function extractMapLocationQuery(mapUrl?: string): string | undefined {
  if (!mapUrl) return undefined;

  try {
    const parsed = new URL(mapUrl);
    const appleAddress = normalizeAddressSpaces(
      (parsed.searchParams.get('address') || '').replace(/\+/g, ' ')
    );
    const rawQuery = normalizeAddressSpaces(
      (parsed.searchParams.get('q') || parsed.searchParams.get('query') || '').replace(/\+/g, ' ')
    );

    if (appleAddress && !isCoordinateString(appleAddress)) {
      if (rawQuery && !isCoordinateString(rawQuery)) {
        return combineVenueAndAddress(rawQuery, appleAddress);
      }
      return appleAddress;
    }

    if (rawQuery && !isCoordinateString(rawQuery)) {
      return rawQuery;
    }

    if (parsed.hostname.toLowerCase().includes('google.')) {
      const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/]+)/i);
      if (placeMatch) {
        const decodedPlace = normalizeAddressSpaces(
          decodeURIComponent(placeMatch[1].replace(/\+/g, ' '))
        );
        if (decodedPlace && !isCoordinateString(decodedPlace)) {
          return decodedPlace;
        }
      }
    }
  } catch {
    return undefined;
  }

  return undefined;
}

export function resolveEventIcsLocation(
  event: Pick<ParsedEvent, 'location' | 'address' | 'map'>
): string {
  const explicitAddress = event.address?.trim();
  if (explicitAddress) {
    return combineVenueAndAddress(event.location, explicitAddress);
  }

  const mapQuery = extractMapLocationQuery(event.map);
  if (mapQuery) {
    return combineVenueAndAddress(event.location, mapQuery);
  }

  return event.location;
}

function extractCityStateFromAddressString(text: string): EventPostalAddress | undefined {
  const commaMatch = text.match(
    /(?:^|,\s*)([A-Za-z][A-Za-z.\s-]{1,40}),\s*([A-Z]{2})(?:\s+\d{5}(?:-\d{4})?)?(?:\b|$)/
  );
  if (commaMatch) {
    return {
      addressLocality: commaMatch[1].trim(),
      addressRegion: commaMatch[2],
      addressCountry: 'US'
    };
  }

  const mapMatch = text.match(
    /(?:^|[,\s])([A-Za-z][A-Za-z.-]{1,30}),?\s+([A-Z]{2})\s+\d{5}(?:-\d{4})?\b/
  );
  if (mapMatch) {
    return {
      addressLocality: mapMatch[1].trim(),
      addressRegion: mapMatch[2],
      addressCountry: 'US'
    };
  }

  return undefined;
}

export function extractLocationAddress(
  location: string,
  mapUrl?: string,
  address?: string
): EventPostalAddress | undefined {
  // 1. Try explicit "City, ST" inside the location text (e.g. "SoWa Power Station, Boston, MA (Mar 19-21)")
  const locMatch = location.match(/(?:^|,\s*)([A-Za-z][A-Za-z.\s-]{1,40}),\s*([A-Z]{2})(?:\b|$)/);
  if (locMatch) {
    return {
      addressLocality: locMatch[1].trim(),
      addressRegion: locMatch[2],
      addressCountry: 'US'
    };
  }

  // 2. Try explicit address override if provided
  if (address) {
    const addrMatch = extractCityStateFromAddressString(address);
    if (addrMatch) return addrMatch;
  }

  // 3. Fallback: extract city/state from the map URL query
  const mapQuery = extractMapLocationQuery(mapUrl);
  if (mapQuery) {
    const mapMatch = extractCityStateFromAddressString(mapQuery);
    if (mapMatch) return mapMatch;
  }

  return undefined;
}

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11
};

function parseMonthDayYear(monthName: string, dayStr: string, year: number): Date {
  const monthIdx = MONTH_INDEX[monthName.trim().toLowerCase()];
  const day = Number.parseInt(dayStr, 10);
  if (monthIdx === undefined || Number.isNaN(day) || day < 1 || day > 31) {
    return new Date(0);
  }
  const d = new Date(year, monthIdx, day);
  if (d.getFullYear() !== year || d.getMonth() !== monthIdx || d.getDate() !== day) {
    return new Date(0);
  }
  return d;
}

function parseDateRange(
  dateString: string,
  currentYear: number
): { dateObj: Date; endDateObj?: Date; month: string; day: string } {
  const normalized = dateString.replace(/[–—]/g, '-').trim();
  const explicitYearMatch = normalized.match(/\b(\d{4})\b/);
  const year = explicitYearMatch ? Number.parseInt(explicitYearMatch[1], 10) : currentYear;
  const withoutYear = normalized.replace(/,?\s*\b\d{4}\b/g, '').trim();

  // Case 1: Cross-month range e.g. "OCT 29-NOV 1" or "OCT 29 - NOV 1"
  const crossMonth = withoutYear.match(/^([A-Za-z]+)\s+(\d{1,2})\s*-\s*([A-Za-z]+)\s+(\d{1,2})$/);
  if (crossMonth) {
    const [, startMon, startDay, endMon, endDay] = crossMonth;
    const dateObj = parseMonthDayYear(startMon, startDay, year);
    const parsedEnd = parseMonthDayYear(endMon, endDay, year);
    let endDateObj = parsedEnd.getTime() !== 0 ? parsedEnd : undefined;
    if (endDateObj && dateObj.getTime() !== 0 && endDateObj < dateObj) {
      // Cross-year range like "DEC 30-JAN 2"
      endDateObj = new Date(year + 1, endDateObj.getMonth(), endDateObj.getDate());
    }
    return {
      dateObj,
      endDateObj,
      month: startMon.substring(0, 3).toUpperCase(),
      day: startDay
    };
  }

  // Case 2: Same-month range e.g. "MAR 19-21"
  const sameMonth = withoutYear.match(/^([A-Za-z]+)\s+(\d{1,2})\s*-\s*(\d{1,2})$/);
  if (sameMonth) {
    const [, mon, startDay, endDay] = sameMonth;
    const dateObj = parseMonthDayYear(mon, startDay, year);
    const parsedEnd = parseMonthDayYear(mon, endDay, year);
    return {
      dateObj,
      endDateObj: parsedEnd.getTime() !== 0 ? parsedEnd : undefined,
      month: mon.substring(0, 3).toUpperCase(),
      day: `${startDay}-${endDay}`
    };
  }

  // Case 3: Single date e.g. "DEC 19, 2026" or "DEC 19"
  const singleMatch = withoutYear.match(/^([A-Za-z]+)\s+(\d{1,2})$/);
  if (singleMatch) {
    const [, mon, dayStr] = singleMatch;
    return {
      dateObj: parseMonthDayYear(mon, dayStr, year),
      month: mon.substring(0, 3).toUpperCase(),
      day: dayStr
    };
  }

  const parts = normalized.split(/\s+/);
  let month = '???';
  let day = '??';
  if (parts.length >= 2) {
    month = parts[0].substring(0, 3).toUpperCase();
    day = parts[1].replace(/,/g, '');
  } else if (normalized.length > 0) {
    month = normalized.substring(0, 3).toUpperCase();
  }

  return { dateObj: new Date(0), month, day };
}

export function sanitizeHttpUrl(raw: string): string | undefined {
  const trimmed = raw.replace(/\*\*/g, '').trim();
  const mdMatch = trimmed.match(/^\[[^\]]*\]\((https?:\/\/[^\s)]+)\)$/i);
  const candidate = mdMatch ? mdMatch[1] : trimmed;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }

  return undefined;
}

function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

function resolveTimeZoneToken(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  const abbr = TIME_ZONE_ABBREVIATIONS[trimmed.toUpperCase()];
  if (abbr) return abbr;

  return isValidTimeZone(trimmed) ? trimmed : undefined;
}

function inferTimeZoneFromLocation(location: string, mapUrl?: string, address?: string): string {
  const resolvedAddress = extractLocationAddress(location, mapUrl, address);
  if (resolvedAddress?.addressRegion && STATE_TIME_ZONES[resolvedAddress.addressRegion]) {
    return STATE_TIME_ZONES[resolvedAddress.addressRegion];
  }
  return DEFAULT_TIME_ZONE;
}

function to24Hour(hour: number, meridiem: string): number {
  const upper = meridiem.toUpperCase();
  if (upper === 'AM') {
    return hour === 12 ? 0 : hour;
  }
  return hour === 12 ? 12 : hour + 12;
}

export function parseEventTime(text: string): {
  startTime?: EventClockTime;
  endTime?: EventClockTime;
  timeZoneToken?: string;
} {
  // 1. 12-hour time range (e.g., "2:00 PM - 6:00 PM", "2-6 PM", "10-2 PM ET")
  const range12 = text.match(
    /\b(\d{1,2})(?::([0-5]\d))?\s*(AM|PM)?\s*(?:[-–—]|\bto\b)\s*(\d{1,2})(?::([0-5]\d))?\s*(AM|PM)\b(?:\s+(E[SD]?T|C[SD]?T|M[SD]?T|P[SD]?T|UTC|GMT))?/i
  );
  if (range12) {
    const startHour12 = Number.parseInt(range12[1], 10);
    const startMin = range12[2] ? Number.parseInt(range12[2], 10) : 0;
    const rawStartMeridiem = range12[3];
    const endHour12 = Number.parseInt(range12[4], 10);
    const endMin = range12[5] ? Number.parseInt(range12[5], 10) : 0;
    const endMeridiem = range12[6].toUpperCase();
    const timeZoneToken = range12[7];

    if (startHour12 >= 1 && startHour12 <= 12 && endHour12 >= 1 && endHour12 <= 12) {
      const endHour24 = to24Hour(endHour12, endMeridiem);
      let startMeridiem = rawStartMeridiem ? rawStartMeridiem.toUpperCase() : endMeridiem;
      let startHour24 = to24Hour(startHour12, startMeridiem);

      if (!rawStartMeridiem && startHour24 * 60 + startMin >= endHour24 * 60 + endMin) {
        startMeridiem = endMeridiem === 'PM' ? 'AM' : 'PM';
        startHour24 = to24Hour(startHour12, startMeridiem);
      }

      return {
        startTime: { hour: startHour24, minute: startMin },
        endTime: { hour: endHour24, minute: endMin },
        ...(timeZoneToken ? { timeZoneToken } : {})
      };
    }
  }

  // 2. 24-hour time range (e.g., "14:00 - 18:00")
  const range24 = text.match(
    /\b([01]?\d|2[0-3]):([0-5]\d)\s*(?:[-–—]|\bto\b)\s*([01]?\d|2[0-3]):([0-5]\d)\b(?:\s+(E[SD]?T|C[SD]?T|M[SD]?T|P[SD]?T|UTC|GMT))?/i
  );
  if (range24) {
    return {
      startTime: {
        hour: Number.parseInt(range24[1], 10),
        minute: Number.parseInt(range24[2], 10)
      },
      endTime: {
        hour: Number.parseInt(range24[3], 10),
        minute: Number.parseInt(range24[4], 10)
      },
      ...(range24[5] ? { timeZoneToken: range24[5] } : {})
    };
  }

  // 3. Single 12-hour time (e.g., "2:00 PM", "12:00 PM")
  const single12 = text.match(
    /\b(\d{1,2})(?::([0-5]\d))?\s*(AM|PM)\b(?:\s+(E[SD]?T|C[SD]?T|M[SD]?T|P[SD]?T|UTC|GMT))?/i
  );
  if (single12) {
    const hour12 = Number.parseInt(single12[1], 10);
    const minute = single12[2] ? Number.parseInt(single12[2], 10) : 0;
    if (hour12 >= 1 && hour12 <= 12) {
      return {
        startTime: { hour: to24Hour(hour12, single12[3]), minute },
        ...(single12[4] ? { timeZoneToken: single12[4] } : {})
      };
    }
  }

  // 4. Single 24-hour time (e.g., "14:00")
  const single24 = text.match(
    /\b([01]?\d|2[0-3]):([0-5]\d)\b(?:\s+(E[SD]?T|C[SD]?T|M[SD]?T|P[SD]?T|UTC|GMT))?/i
  );
  if (single24) {
    return {
      startTime: {
        hour: Number.parseInt(single24[1], 10),
        minute: Number.parseInt(single24[2], 10)
      },
      ...(single24[3] ? { timeZoneToken: single24[3] } : {})
    };
  }

  return {};
}

export function parseEventsMarkdown(text: string, referenceDate: Date = new Date()): ParsedEvent[] {
  const parts = text.split(/^##\s+/m);
  const sections = parts.slice(1).filter((s) => s.trim().length > 0);
  const allEvents: ParsedEvent[] = [];

  const currentYear = referenceDate.getFullYear();

  sections.forEach((section) => {
    const lines = section.trim().split(/\r?\n/);
    const title = lines[0].trim();
    let location = 'TBA';
    let address: string | undefined;
    let rawTime: string | undefined;
    let rawDetails: string | undefined;
    let rawTimeZone: string | undefined;
    let link: string | undefined;
    let map: string | undefined;
    let month = '???';
    let day = '??';
    let dateObj = new Date(0);
    let endDateObj: Date | undefined;

    lines.slice(1).forEach((line) => {
      const dateMatch = line.match(/^[-*]\s*\*{0,2}date\*{0,2}\s*:\s*(.+)$/i);
      if (dateMatch) {
        const dateString = dateMatch[1].replace(/\*\*/g, '').trim();
        const parsed = parseDateRange(dateString, currentYear);
        dateObj = parsed.dateObj;
        endDateObj = parsed.endDateObj;
        month = parsed.month;
        day = parsed.day;
      }

      const locationMatch = line.match(/^[-*]\s*\*{0,2}location\*{0,2}\s*:\s*(.+)$/i);
      if (locationMatch) {
        location = locationMatch[1].replace(/\*\*/g, '').trim();
      }

      const addressMatch = line.match(/^[-*]\s*\*{0,2}address\*{0,2}\s*:\s*(.+)$/i);
      if (addressMatch) {
        const cleaned = addressMatch[1].replace(/\*\*/g, '').trim();
        if (cleaned) address = cleaned;
      }

      const timeMatch = line.match(/^[-*]\s*\*{0,2}time\*{0,2}\s*:\s*(.+)$/i);
      if (timeMatch) {
        const cleaned = timeMatch[1].replace(/\*\*/g, '').trim();
        if (cleaned) rawTime = cleaned;
      }

      const detailsMatch = line.match(/^[-*]\s*\*{0,2}details\*{0,2}\s*:\s*(.+)$/i);
      if (detailsMatch) {
        const cleaned = detailsMatch[1].replace(/\*\*/g, '').trim();
        if (cleaned) rawDetails = cleaned;
      }

      const tzMatch = line.match(/^[-*]\s*\*{0,2}(?:timezone|tz)\*{0,2}\s*:\s*(.+)$/i);
      if (tzMatch) {
        const cleaned = tzMatch[1].replace(/\*\*/g, '').trim();
        if (cleaned) rawTimeZone = cleaned;
      }

      const linkMatch = line.match(/^[-*]\s*\*{0,2}link\*{0,2}\s*:\s*(.+)$/i);
      if (linkMatch) {
        link = sanitizeHttpUrl(linkMatch[1]);
      }

      const mapMatch = line.match(/^[-*]\s*\*{0,2}map\*{0,2}\s*:\s*(.+)$/i);
      if (mapMatch) {
        map = sanitizeHttpUrl(mapMatch[1]);
      }
    });

    let details: string | undefined;
    if (rawTime && rawDetails) {
      details = rawDetails.toLowerCase().includes(rawTime.toLowerCase())
        ? rawDetails
        : `${rawTime} · ${rawDetails}`;
    } else {
      details = rawDetails || rawTime;
    }

    let parsedTime = rawTime ? parseEventTime(rawTime) : {};
    if (!parsedTime.startTime && rawDetails) {
      parsedTime = parseEventTime(rawDetails);
    }

    const resolvedTimeZone =
      resolveTimeZoneToken(rawTimeZone) ??
      resolveTimeZoneToken(parsedTime.timeZoneToken) ??
      inferTimeZoneFromLocation(location, map, address);

    allEvents.push({
      title,
      location,
      ...(address ? { address } : {}),
      ...(details ? { details } : {}),
      month,
      day,
      dateObj,
      ...(endDateObj ? { endDateObj } : {}),
      ...(parsedTime.startTime
        ? {
            startTime: parsedTime.startTime,
            ...(parsedTime.endTime ? { endTime: parsedTime.endTime } : {}),
            timeZone: resolvedTimeZone
          }
        : {}),
      link,
      map
    });
  });

  return allEvents;
}

export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function formatIcsDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function formatIcsUtcDateTime(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

export function zonedWallClockToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string = DEFAULT_TIME_ZONE
): Date {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });

  const getOffsetMs = (utcMs: number): number => {
    const parts = dtf.formatToParts(new Date(utcMs));
    const values: Record<string, number> = {};
    for (const part of parts) {
      if (part.type !== 'literal') {
        values[part.type] = Number.parseInt(part.value, 10);
      }
    }
    const zonedAsUtcMs = Date.UTC(
      values.year,
      values.month - 1,
      values.day,
      values.hour % 24,
      values.minute,
      values.second
    );
    return zonedAsUtcMs - utcMs;
  };

  const targetUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0);
  const guessMs = targetUtcMs - getOffsetMs(targetUtcMs);
  const refinedMs = targetUtcMs - getOffsetMs(guessMs);
  return new Date(refinedMs);
}

function getTimedEventUtcBounds(
  event: ParsedEvent
): { startUtc: Date; endUtc: Date } | undefined {
  if (event.endDateObj || !event.startTime) return undefined;

  const year = event.dateObj.getFullYear();
  const month = event.dateObj.getMonth() + 1;
  const day = event.dateObj.getDate();
  const timeZone = event.timeZone ?? DEFAULT_TIME_ZONE;

  const startUtc = zonedWallClockToUtc(
    year,
    month,
    day,
    event.startTime.hour,
    event.startTime.minute,
    timeZone
  );

  let endUtc: Date;
  if (event.endTime) {
    endUtc = zonedWallClockToUtc(
      year,
      month,
      day,
      event.endTime.hour,
      event.endTime.minute,
      timeZone
    );
    if (endUtc.getTime() <= startUtc.getTime()) {
      const nextDay = new Date(year, month - 1, day + 1);
      endUtc = zonedWallClockToUtc(
        nextDay.getFullYear(),
        nextDay.getMonth() + 1,
        nextDay.getDate(),
        event.endTime.hour,
        event.endTime.minute,
        timeZone
      );
    }
  } else {
    endUtc = new Date(startUtc.getTime() + DEFAULT_EVENT_DURATION_MINUTES * 60_000);
  }

  return { startUtc, endUtc };
}

export function formatEventIsoDates(event: ParsedEvent): {
  startDate: string;
  endDate?: string;
} {
  const bounds = getTimedEventUtcBounds(event);
  if (bounds) {
    return {
      startDate: bounds.startUtc.toISOString().replace(/\.\d{3}Z$/, 'Z'),
      endDate: bounds.endUtc.toISOString().replace(/\.\d{3}Z$/, 'Z')
    };
  }

  const startDate = formatIcsDate(event.dateObj).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3');
  return {
    startDate,
    ...(event.endDateObj
      ? {
          endDate: formatIcsDate(event.endDateObj).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')
        }
      : {})
  };
}

export function buildEventIcs(event: ParsedEvent, now: Date = new Date()): GeneratedIcs {
  const start = new Date(
    event.dateObj.getFullYear(),
    event.dateObj.getMonth(),
    event.dateObj.getDate()
  );
  const slug =
    event.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'pitt-imps-event';

  const bounds = getTimedEventUtcBounds(event);
  let dtStartLine: string;
  let dtEndLine: string;

  if (bounds) {
    dtStartLine = `DTSTART:${formatIcsUtcDateTime(bounds.startUtc)}`;
    dtEndLine = `DTEND:${formatIcsUtcDateTime(bounds.endUtc)}`;
  } else {
    const endBase = event.endDateObj
      ? new Date(
          event.endDateObj.getFullYear(),
          event.endDateObj.getMonth(),
          event.endDateObj.getDate()
        )
      : start;
    const endExclusive = new Date(endBase);
    endExclusive.setDate(endExclusive.getDate() + 1);
    dtStartLine = `DTSTART;VALUE=DATE:${formatIcsDate(start)}`;
    dtEndLine = `DTEND;VALUE=DATE:${formatIcsDate(endExclusive)}`;
  }

  const icsLocation = resolveEventIcsLocation(event);

  const descriptionParts = [
    `Pitt Imps Premodern MTG event at ${event.location}.`,
    ...(event.details ? [event.details] : []),
    `Details: ${event.link || 'https://pittimps.com/#events'}`,
    ...(event.map ? [`Map: ${event.map.replace(/,/g, '%2C')}`] : [])
  ];

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pitt Imps//Pittsburgh Premodern MTG//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${formatIcsDate(start)}-${slug}@pittimps.com`,
    `DTSTAMP:${formatIcsUtcDateTime(now)}`,
    dtStartLine,
    dtEndLine,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `LOCATION:${escapeIcsText(icsLocation)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join(' '))}`,
    `URL:${event.link || 'https://pittimps.com/#events'}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ];

  return {
    filename: `${slug}-${formatIcsDate(start)}.ics`,
    content: lines.map((line) => foldIcsLine(line)).join('\r\n') + '\r\n'
  };
}

function foldIcsLine(line: string, maxOctets = 75): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).byteLength <= maxOctets) {
    return line;
  }

  const folded: string[] = [];
  let current = '';
  let currentBytes = 0;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).byteLength;
    const limit = folded.length === 0 ? maxOctets : maxOctets - 1;
    if (currentBytes + chBytes > limit && current.length > 0) {
      folded.push(current);
      current = ch;
      currentBytes = chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current.length > 0) {
    folded.push(current);
  }
  return folded.join('\r\n ');
}

function getPittsburghTodayMidnight(referenceDate: Date): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric'
  }).formatToParts(referenceDate);
  const year = Number(parts.find((p) => p.type === 'year')?.value ?? referenceDate.getFullYear());
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? referenceDate.getMonth() + 1) - 1;
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? referenceDate.getDate());
  return new Date(year, month, day);
}

export function formatEventRangeLabel(event: ParsedEvent): string | undefined {
  if (!event.endDateObj) return undefined;
  const sameMonth =
    event.dateObj.getFullYear() === event.endDateObj.getFullYear() &&
    event.dateObj.getMonth() === event.endDateObj.getMonth();
  if (sameMonth) return undefined;
  const startFmt = event.dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const endFmt = event.endDateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${startFmt}–${endFmt}, ${event.endDateObj.getFullYear()}`;
}

export function formatEventIsoDateOnly(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatEventAriaLabel(event: ParsedEvent): string {
  const monthLabel = event.month.charAt(0) + event.month.slice(1).toLowerCase();
  return `Download calendar invite for ${event.title} (${monthLabel} ${event.day})`;
}

export function getEventIcsFilename(event: ParsedEvent): string {
  const slug =
    event.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'pitt-imps-event';
  return `${slug}-${formatIcsDate(event.dateObj)}.ics`;
}

function enrichJsonLdAddress(
  event: ParsedEvent
): Record<string, string> | undefined {
  const base = extractLocationAddress(event.location, event.map, event.address);
  if (!base) return undefined;

  const sourceText = event.address?.trim() || extractMapLocationQuery(event.map) || '';
  const zipMatch = sourceText.match(/\b([A-Z]{2})\s+(\d{5}(?:-\d{4})?)\b/);
  const postalCode = zipMatch ? zipMatch[2] : undefined;

  let streetAddress: string | undefined;
  if (sourceText) {
    const parts = sourceText.split(',').map((p) => p.trim()).filter(Boolean);
    const cityIdx = parts.findIndex(
      (p) => p.toLowerCase() === base.addressLocality.toLowerCase()
    );
    if (cityIdx > 0) {
      const candidate = parts[cityIdx - 1];
      if (/\d/.test(candidate)) {
        streetAddress = candidate;
      }
    }
  }

  return {
    '@type': 'PostalAddress',
    ...(streetAddress ? { streetAddress } : {}),
    addressLocality: base.addressLocality,
    addressRegion: base.addressRegion,
    ...(postalCode ? { postalCode } : {}),
    addressCountry: base.addressCountry
  };
}

export function buildEventsJsonLdGraph(events: ParsedEvent[]): Record<string, unknown> {
  const graph = events.map((event) => {
    const address = enrichJsonLdAddress(event);
    const { startDate, endDate } = formatEventIsoDates(event);
    return {
      '@type': 'Event',
      name: event.title,
      description: event.details
        ? `${event.title} at ${event.location} (${event.details})`
        : `${event.title} at ${event.location}`,
      image: 'https://pittimps.com/og-card.png',
      startDate,
      ...(endDate ? { endDate } : {}),
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      eventStatus: 'https://schema.org/EventScheduled',
      location: {
        '@type': 'Place',
        name: event.location,
        ...(address ? { address } : {})
      },
      organizer: {
        '@type': 'Organization',
        name: 'Pitt Imps',
        url: 'https://pittimps.com/'
      },
      url: event.link ?? 'https://pittimps.com/#events'
    };
  });
  return { '@context': 'https://schema.org', '@graph': graph };
}

export function filterUpcomingEvents(
  events: ParsedEvent[],
  referenceDate: Date = new Date(),
  maxEvents = 4
): ParsedEvent[] {
  const today = getPittsburghTodayMidnight(referenceDate);

  return events
    .filter((event) => (event.endDateObj ?? event.dateObj) >= today)
    .sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime())
    .slice(0, maxEvents);
}
