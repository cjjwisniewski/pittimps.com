import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './style.css';
import {
  buildEventIcs,
  extractLocationAddress,
  filterUpcomingEvents,
  formatEventIsoDates,
  parseEventsMarkdown,
  type ParsedEvent
} from './events.ts';

// Set dynamic footer year
const yearEl = document.getElementById('footer-year');
if (yearEl) {
  yearEl.textContent = String(new Date().getFullYear());
}

// Event helpers imported from ./events.ts

function createSvgIcon(
  elements: Array<{ tag: 'path' | 'circle' | 'polyline' | 'line' | 'polygon'; attrs: Record<string, string> }>
): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  elements.forEach(({ tag, attrs }) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
    svg.appendChild(el);
  });

  return svg;
}

function createPinIcon(): SVGSVGElement {
  return createSvgIcon([
    { tag: 'path', attrs: { d: 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z' } },
    { tag: 'circle', attrs: { cx: '12', cy: '10', r: '3' } }
  ]);
}

function createExternalLinkIcon(): SVGSVGElement {
  return createSvgIcon([
    { tag: 'path', attrs: { d: 'M15 3h6v6' } },
    { tag: 'path', attrs: { d: 'M10 14 21 3' } },
    { tag: 'path', attrs: { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' } }
  ]);
}

function createMapIcon(): SVGSVGElement {
  return createSvgIcon([
    { tag: 'polygon', attrs: { points: '3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21' } },
    { tag: 'line', attrs: { x1: '9', x2: '9', y1: '3', y2: '18' } },
    { tag: 'line', attrs: { x1: '15', x2: '15', y1: '6', y2: '21' } }
  ]);
}

function createEventActionLink(
  href: string,
  label: string,
  icon: SVGSVGElement
): HTMLAnchorElement {
  const linkEl = document.createElement('a');
  linkEl.className = 'event-action-link';
  linkEl.href = href;
  linkEl.target = '_blank';
  linkEl.rel = 'noopener noreferrer';
  linkEl.append(icon, document.createTextNode(label));
  return linkEl;
}

function createCalendarIcon(): SVGSVGElement {
  return createSvgIcon([
    { tag: 'path', attrs: { d: 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z' } },
    { tag: 'line', attrs: { x1: '16', y1: '2', x2: '16', y2: '6' } },
    { tag: 'line', attrs: { x1: '8', y1: '2', x2: '8', y2: '6' } },
    { tag: 'line', attrs: { x1: '3', y1: '10', x2: '21', y2: '10' } },
  ]);
}

function downloadEventIcs(event: ParsedEvent): void {
  const { filename, content } = buildEventIcs(event);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function createCalendarActionButton(event: ParsedEvent): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'event-action-link';
  btn.append(createCalendarIcon(), document.createTextNode('.ics'));
  btn.setAttribute('aria-label', `Download calendar invite for ${event.title}`);
  btn.addEventListener('click', () => downloadEventIcs(event));
  return btn;
}

function renderEventCard(event: ParsedEvent, isNext: boolean): HTMLElement {
  const rowEl = document.createElement('article');
  rowEl.className = isNext ? 'event-row is-next' : 'event-row';

  const dateEl = document.createElement('div');
  dateEl.className = 'event-date';

  const monthEl = document.createElement('span');
  monthEl.className = 'month';
  monthEl.textContent = event.month;

  const dayEl = document.createElement('span');
  dayEl.className = event.day.includes('-') ? 'day is-range' : 'day';
  dayEl.textContent = event.day;

  dateEl.append(monthEl, dayEl);

  const infoEl = document.createElement('div');
  infoEl.className = 'event-info';

  const titleEl = document.createElement('h3');
  titleEl.textContent = event.title;
  infoEl.appendChild(titleEl);

  if (event.endDateObj) {
    const rangeEl = document.createElement('span');
    rangeEl.className = 'event-range';
    const startFmt = event.dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const sameMonth =
      event.dateObj.getFullYear() === event.endDateObj.getFullYear() &&
      event.dateObj.getMonth() === event.endDateObj.getMonth();
    const endFmt = sameMonth
      ? String(event.endDateObj.getDate())
      : event.endDateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    rangeEl.textContent = `${startFmt}–${endFmt}, ${event.endDateObj.getFullYear()}`;
    infoEl.appendChild(rangeEl);
  }

  const locEl = document.createElement('span');
  locEl.className = 'event-location';
  locEl.append(createPinIcon(), document.createTextNode(event.location));

  infoEl.appendChild(locEl);

  if (event.details) {
    const detailsEl = document.createElement('span');
    detailsEl.className = 'event-details';
    detailsEl.textContent = event.details;
    infoEl.appendChild(detailsEl);
  }

  const actionsEl = document.createElement('div');
  actionsEl.className = 'event-actions';

  if (event.link) {
    actionsEl.appendChild(
      createEventActionLink(event.link, 'Event Info', createExternalLinkIcon())
    );
  }

  if (event.map) {
    actionsEl.appendChild(createEventActionLink(event.map, 'Map', createMapIcon()));
  }

  actionsEl.appendChild(createCalendarActionButton(event));

  rowEl.append(dateEl, infoEl, actionsEl);
  return rowEl;
}

function renderEmptyEvents(eventsGrid: HTMLElement): void {
  const emptyEl = document.createElement('div');
  emptyEl.className = 'events-empty';
  const p = document.createElement('p');
  p.textContent = 'No upcoming events scheduled right now - check Discord for ad-hoc meetups.';
  emptyEl.appendChild(p);
  eventsGrid.replaceChildren(emptyEl);
}

function injectEventStructuredData(events: ParsedEvent[]): void {
  const existing = document.getElementById('events-jsonld');
  if (existing) existing.remove();
  if (events.length === 0) return;

  const graph = events.map((event) => {
    const address = extractLocationAddress(event.location, event.map, event.address);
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
        ...(address
          ? {
              address: {
                '@type': 'PostalAddress',
                ...address
              }
            }
          : {})
      },
      organizer: {
        '@type': 'Organization',
        name: 'Pitt Imps',
        url: 'https://pittimps.com/'
      },
      ...(event.link ? { url: event.link } : { url: 'https://pittimps.com/#events' })
    };
  });

  const script = document.createElement('script');
  script.id = 'events-jsonld';
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
  document.head.appendChild(script);
}

// Event Markdown Parser
async function loadEvents(): Promise<void> {
  const eventsGrid = document.getElementById('events-grid');
  if (!eventsGrid) return;

  try {
    const response = await fetch('/events.md');
    if (!response.ok) throw new Error('Failed to load events');
    const text = await response.text();

    const allEvents = parseEventsMarkdown(text);
    const eventsToDisplay = filterUpcomingEvents(allEvents);

    if (eventsToDisplay.length === 0) {
      renderEmptyEvents(eventsGrid);
      return;
    }

    eventsGrid.replaceChildren(
      ...eventsToDisplay.map((event, index) => renderEventCard(event, index === 0))
    );
    injectEventStructuredData(eventsToDisplay);
  } catch (error) {
    console.error('Error loading events:', error);
    if (eventsGrid.children.length === 0) {
      renderEmptyEvents(eventsGrid);
    }
  }
}

loadEvents();
