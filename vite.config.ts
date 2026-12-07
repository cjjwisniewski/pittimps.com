import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';
import { resolve } from 'path';
import {
    extractLocationAddress,
    filterUpcomingEvents,
    formatEventIsoDates,
    parseEventsMarkdown,
    type ParsedEvent,
} from './src/events.ts';

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatEventRangeLabel(event: ParsedEvent): string | undefined {
    if (!event.endDateObj) return undefined;
    const startFmt = event.dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const sameMonth =
        event.dateObj.getFullYear() === event.endDateObj.getFullYear() &&
        event.dateObj.getMonth() === event.endDateObj.getMonth();
    const endFmt = sameMonth
        ? String(event.endDateObj.getDate())
        : event.endDateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return `${startFmt}–${endFmt}, ${event.endDateObj.getFullYear()}`;
}

const PIN_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';
const LINK_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';
const MAP_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" x2="9" y1="3" y2="18"/><line x1="15" x2="15" y1="6" y2="21"/></svg>';
const CALENDAR_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';

function renderEventsHtml(events: ParsedEvent[]): string {
    if (events.length === 0) {
        return '<div class="events-empty"><p>No upcoming events scheduled right now - check Discord for ad-hoc meetups.</p></div>';
    }

    return events
        .map((event, index) => {
            const rowClass = index === 0 ? 'event-row is-next' : 'event-row';
            const dayClass = event.day.includes('-') ? 'day is-range' : 'day';
            const rangeLabel = formatEventRangeLabel(event);

            const parts = [
                `<article class="${rowClass}">`,
                `<div class="event-date"><span class="month">${escapeHtml(event.month)}</span><span class="${dayClass}">${escapeHtml(event.day)}</span></div>`,
                '<div class="event-info">',
                `<h3>${escapeHtml(event.title)}</h3>`,
                rangeLabel ? `<span class="event-range">${escapeHtml(rangeLabel)}</span>` : '',
                `<span class="event-location">${PIN_ICON}${escapeHtml(event.location)}</span>`,
                event.details ? `<span class="event-details">${escapeHtml(event.details)}</span>` : '',
                '</div>',
                '<div class="event-actions">',
                event.link
                    ? `<a class="event-action-link" href="${escapeHtml(event.link)}" target="_blank" rel="noopener noreferrer">${LINK_ICON}Event Info</a>`
                    : '',
                event.map
                    ? `<a class="event-action-link" href="${escapeHtml(event.map)}" target="_blank" rel="noopener noreferrer">${MAP_ICON}Map</a>`
                    : '',
                `<button type="button" class="event-action-link" aria-label="Download calendar invite for ${escapeHtml(event.title)}">${CALENDAR_ICON}.ics</button>`,
                '</div>',
                '</article>',
            ];
            return parts.join('');
        })
        .join('');
}

function buildEventsJsonLd(events: ParsedEvent[]): string {
    if (events.length === 0) return '';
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
                ...(address ? { address: { '@type': 'PostalAddress', ...address } } : {}),
            },
            organizer: {
                '@type': 'Organization',
                name: 'Pitt Imps',
                url: 'https://pittimps.com/',
            },
            url: event.link ?? 'https://pittimps.com/#events',
        };
    });
    const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
    return `<script id="events-jsonld" type="application/ld+json">${json}</script>`;
}

function prerenderEventsPlugin(): Plugin {
    return {
        name: 'prerender-events',
        transformIndexHtml(html) {
            if (!html.includes('<!--EVENTS_HTML-->')) return html;
            const eventsPath = resolve(__dirname, 'public/events.md');
            const markdown = fs.readFileSync(eventsPath, 'utf8');
            const upcoming = filterUpcomingEvents(parseEventsMarkdown(markdown));
            const eventsHtml = renderEventsHtml(upcoming);
            const jsonLd = buildEventsJsonLd(upcoming);

            let out = html.replace('<!--EVENTS_HTML-->', eventsHtml);
            if (jsonLd) {
                out = out.replace('</head>', `    ${jsonLd}\n</head>`);
            }
            return out;
        },
        closeBundle() {
            const distSitemap = resolve(__dirname, 'dist/sitemap.xml');
            if (!fs.existsSync(distSitemap)) return;
            const today = new Date().toISOString().slice(0, 10);
            const xml = fs.readFileSync(distSitemap, 'utf8').replace(
                /<lastmod>[^<]+<\/lastmod>/,
                `<lastmod>${today}</lastmod>`
            );
            fs.writeFileSync(distSitemap, xml, 'utf8');
        },
    };
}

export default defineConfig({
    plugins: [prerenderEventsPlugin()],
    build: {
        rollupOptions: {
            input: {
                main: resolve(__dirname, 'index.html'),
                notfound: resolve(__dirname, '404.html'),
            },
        },
    },
});
