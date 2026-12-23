// What a GitHub issue says about a report or a suggestion. Issues are public:
// they carry what the sender wrote, but never who sent it (no client hash, no
// contributor name).
import { BASIS_LABELS, type PendingReport, type PendingSuggestion } from '@placesgh/db';

export type IssueDraft = { title: string; body: string; labels: string[] };

const ISSUE_LABELS: Record<PendingReport['issue'], string> = {
  wrong_name: 'wrong name',
  wrong_category: 'wrong category',
  wrong_location: 'wrong location',
  closed: 'closed',
  duplicate: 'duplicate',
  other: 'other',
};

export const COMMUNITY_LABEL = 'community';
export const REPORT_LABEL = 'report';
export const SUGGESTION_LABEL = 'new place';
export const ACCEPTED_LABEL = 'accepted';
export const REJECTED_LABEL = 'rejected';

const NOTE_LIMIT = 2000;

// Text people typed: no @mentions or #links that ping anyone, no HTML.
export function quoteSafe(text: string) {
  return text
    .slice(0, NOTE_LIMIT)
    .replaceAll('<', '&lt;')
    .replaceAll('@', '@\u200b')
    .replace(/#(?=\d)/g, '#\u200b');
}

const inline = (text: string) => quoteSafe(text).replace(/\s+/g, ' ').trim();
const blockquote = (text: string) =>
  quoteSafe(text)
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n');
const coords = (lat: number, lng: number) => `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
const osm = (lat: number, lng: number) =>
  `[OpenStreetMap](https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=19/${lat}/${lng})`;

function table(rows: [string, string | null | false][]) {
  const kept = rows.filter((row): row is [string, string] => !!row[1]);

  return ['| | |', '|---|---|', ...kept.map(([label, value]) => `| ${label} | ${value} |`)].join('\n');
}

function reportFix(row: PendingReport) {
  if (row.proposed_name) return `Rename to **${inline(row.proposed_name)}**`;
  if (row.proposed_category) return `Change category to \`${row.proposed_category}\``;
  if (row.proposed_lat !== null && row.proposed_lng !== null) {
    const to = coords(row.proposed_lat, row.proposed_lng);
    return `Move ${row.moved_m} m to ${to} · ${osm(row.proposed_lat, row.proposed_lng)}`;
  }
  if (row.issue === 'closed') return 'Mark as closed';
  if (row.issue === 'duplicate') return 'Merge into another place (see nearby)';

  return 'Nothing automatic: accepting records it; make the change by hand';
}

const REPORT_HOW_TO = `**To decide**, a maintainer comments one of:
- \`/accept\` applies the fix and locks that field, so imports don't undo it
- \`/accept into gh_pl_…\` for a duplicate: merges it into the place you name
- \`/reject <reason>\` declines it; the sender sees the reason`;

const SUGGESTION_HOW_TO = `**To decide**, a maintainer comments one of:
- \`/accept\` adds it as a place
- \`/reject <reason>\` declines it; the sender sees the reason`;

export function reportIssue(row: PendingReport): IssueDraft {
  const kind = ISSUE_LABELS[row.issue];
  const place = inline(row.place_name);

  const body = [
    `**${kind[0]!.toUpperCase()}${kind.slice(1)}** reported for **${place}**.`,
    table([
      ['Place', `${place} · \`${row.category}\` · ${row.status} · \`${row.place_id}\``],
      ['Where', `${coords(row.lat, row.lng)} · ${row.area || 'no district'} · ${osm(row.lat, row.lng)}`],
      ['Sources', row.sources && inline(row.sources)],
      ['Fix', reportFix(row)],
      ['Nearby', row.nearby && inline(row.nearby)],
    ]),
    row.note && `**Note from the sender**\n\n${blockquote(row.note)}`,
    row.others > 0 && `⚠️ ${row.others} more pending report(s) on this place.`,
    `---\n${REPORT_HOW_TO}`,
    `<sub>Report \`${row.id}\` · status: \`GET /v1/reports/${row.id}\`</sub>`,
  ];

  return {
    title: `${kind[0]!.toUpperCase()}${kind.slice(1)}: ${place}`.slice(0, 200),
    body: body.filter(Boolean).join('\n\n'),
    labels: [COMMUNITY_LABEL, REPORT_LABEL, kind],
  };
}

export function suggestionIssue(row: PendingSuggestion): IssueDraft {
  const name = inline(row.name);
  const area = [row.district, row.region].filter(Boolean).join(', ');

  const body = [
    `**New place** suggested: **${name}**.`,
    table([
      ['Category', `\`${row.category}\``],
      ['Where', `${coords(row.lat, row.lng)} · ${area || 'outside any district'} · ${osm(row.lat, row.lng)}`],
      ['GhanaPost GPS', row.digital_address],
      ['Sender', `someone who ${BASIS_LABELS[row.basis]}`],
      ['Similar nearby', row.near && `⚠️ ${inline(row.near)}`],
    ]),
    row.note && `**Note from the sender**\n\n${blockquote(row.note)}`,
    `---\n${SUGGESTION_HOW_TO}`,
    `<sub>Suggestion \`${row.id}\` · status: \`GET /v1/suggestions/${row.id}\`</sub>`,
  ];

  return {
    title: `New place: ${name}`.slice(0, 200),
    body: body.filter(Boolean).join('\n\n'),
    labels: [COMMUNITY_LABEL, SUGGESTION_LABEL, row.category],
  };
}
