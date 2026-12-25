// The search over the release notes and the MCP tools built on it. Each tool function returns its result or
// { error }, a sentence the model can read.

import { AREAS, RELEASES, ROADMAP, TYPES } from './releases.mjs';

export const SEARCH_RELEASES = 'search_releases';
export const GET_RELEASE = 'get_release';
export const LIST_AREAS = 'list_areas';
export const GET_ROADMAP = 'get_roadmap';

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

// Words a model may use for a type, mapped to the type the data uses.
const TYPE_ALIASES = {
  features: 'feature',
  new: 'feature',
  improvements: 'improvement',
  improved: 'improvement',
  enhancement: 'improvement',
  fixes: 'fix',
  fixed: 'fix',
  bug: 'fix',
  bugfix: 'fix',
  bugs: 'fix',
};

// Words in a question that say nothing about which release is meant.
const FILLER = new Set([
  'a', 'about', 'all', 'am', 'an', 'and', 'any', 'are', 'did', 'do', 'does', 'for', 'from', 'has', 'have', 'how', 'i',
  'in', 'is', 'it', 'last', 'me', 'month', 'my', 'new', 'of', 'on', 'recent', 'recently', 'release', 'releases',
  'show', 'tell', 'that', 'the', 'there', 'this', 'to', 'was', 'we', 'week', 'were', 'what', 'when', 'which', 'with',
  'year', 'you', 'your', 'change', 'changed', 'changes', 'ship', 'shipped',
]);

// Words in a query that name a type. They filter by type when no type is given.
const TYPE_WORDS = {
  bug: 'fix', bugs: 'fix', bugfix: 'fix', fix: 'fix', fixes: 'fix', fixed: 'fix',
  feature: 'feature', features: 'feature',
  improvement: 'improvement', improvements: 'improvement', improved: 'improvement',
};

const AREA_ALIASES = {
  invoice: 'billing',
  invoices: 'billing',
  invoicing: 'billing',
  payments: 'billing',
  payment: 'billing',
  calendars: 'calendar',
  sync: 'calendar',
  reminders: 'notifications',
  notification: 'notifications',
  app: 'mobile',
  ios: 'mobile',
  android: 'mobile',
  bookings: 'booking',
  webhooks: 'api',
};

export const LATEST_DATE = RELEASES.reduce((latest, release) => (release.date > latest ? release.date : latest), '');
export const EARLIEST_DATE = RELEASES.reduce((first, release) => (release.date < first ? release.date : first), LATEST_DATE);

export const TOOLS = [
  {
    name: SEARCH_RELEASES,
    description:
      `Search the release notes. Returns releases, newest first, each with only the changes that match. ` +
      `With no arguments it returns the latest releases. The notes run from ${EARLIEST_DATE} to ${LATEST_DATE}. ` +
      `Use it for what changed, what was fixed, or what shipped in a period.`,
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Words or a version to look for, such as "sync", "invoice pdf" or "4.2.1". Words like bug or fix also select that type. Leave it out to match all.' },
        area: { type: 'string', enum: AREAS, description: 'The part of the product. Leave it out for any area.' },
        type: { type: 'string', enum: TYPES, description: 'Kind of change. Use fix for a bug that was fixed. Leave it out for any type.' },
        from: { type: 'string', description: 'First day to include, as YYYY-MM-DD or YYYY-MM.' },
        to: { type: 'string', description: 'Last day to include, as YYYY-MM-DD or YYYY-MM.' },
        limit: { type: 'number', maximum: MAX_LIMIT, description: `The most releases to return. Default ${DEFAULT_LIMIT}.` },
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: GET_RELEASE,
    description: 'Get one release by version, with all its changes. Use it when the visitor names a version, such as 4.2.1.',
    inputSchema: {
      type: 'object',
      properties: { version: { type: 'string', description: 'The version, such as 4.2.1. A leading v is fine.' } },
      required: ['version'],
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: LIST_AREAS,
    description: 'List the areas of the product with how many changes each has, the change types, and the date range of the notes.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: GET_ROADMAP,
    description: 'What is planned or in progress and not released yet. Use it for what is coming next. Items have a target quarter, not a promised date.',
    inputSchema: {
      type: 'object',
      properties: { area: { type: 'string', enum: AREAS, description: 'The part of the product. Leave it out for all.' } },
    },
    annotations: { readOnlyHint: true },
  },
];

function isBlank(value) {
  return value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
}

// A model may send one word or a list with one word. Returns the text, null when absent, or { error }.
function readText(value, name) {
  if (isBlank(value)) {
    return null;
  }
  const single = Array.isArray(value) && value.length === 1 ? value[0] : value;
  if (typeof single === 'string') {
    return single.trim();
  }
  return { error: `${name} must be text, or left out. It was ${JSON.stringify(value)}.` };
}

function readChoice(value, name, allowed, aliases) {
  const text = readText(value, name);
  if (text === null || typeof text === 'object') {
    return text;
  }
  const word = text.toLowerCase();
  const choice = allowed.includes(word) ? word : Object.hasOwn(aliases, word) ? aliases[word] : undefined;
  if (choice) {
    return choice;
  }
  return { error: `${name} ${JSON.stringify(text)} is not known. Use one of: ${allowed.join(', ')}, or leave ${name} out.` };
}

// A date as YYYY-MM-DD, or YYYY-MM which stands for the first day of the month, or the last when `end` is set.
function readDate(value, name, end) {
  const text = readText(value, name);
  if (text === null || typeof text === 'object') {
    return text;
  }
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(text);
  if (match) {
    const [, year, month, day] = match;
    const lastDay = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
    const number = day === undefined ? (end ? lastDay : 1) : Number(day);
    if (Number(month) >= 1 && Number(month) <= 12 && number >= 1 && number <= lastDay) {
      return `${year}-${month}-${String(number).padStart(2, '0')}`;
    }
  }
  return { error: `${name} must be a date like 2026-11-15 or a month like 2026-11. It was ${JSON.stringify(value)}.` };
}

// A numeric string counts as its number. Anything else that is not a number is an error.
function readLimit(value) {
  if (isBlank(value)) {
    return DEFAULT_LIMIT;
  }
  const number = typeof value === 'string' ? Number(value) : value;
  if (typeof number === 'number' && Number.isFinite(number) && number >= 1) {
    return Math.min(Math.floor(number), MAX_LIMIT);
  }
  return { error: `limit must be a whole number from 1 to ${MAX_LIMIT}, or left out. It was ${JSON.stringify(value)}.` };
}

// For callers that pass something other than an object. The MCP SDK already rejects those over HTTP.
function readArgs(args) {
  if (args === undefined || args === null) {
    return {};
  }
  if (typeof args === 'object' && !Array.isArray(args)) {
    return args;
  }
  return { error: `The arguments must be an object, such as {"area": "billing"}. They were ${JSON.stringify(args)}.` };
}

function words(text) {
  return text.toLowerCase().split(/[^a-z0-9.]+/).map((word) => word.replace(/^\.+|\.+$/g, '')).filter(Boolean);
}

export function searchReleases(rawArgs) {
  const args = readArgs(rawArgs);
  if ('error' in args) {
    return args;
  }
  const query = readText(args.query, 'query');
  const area = readChoice(args.area, 'area', AREAS, AREA_ALIASES);
  const type = readChoice(args.type, 'type', TYPES, TYPE_ALIASES);
  const from = readDate(args.from, 'from', false);
  const to = readDate(args.to, 'to', true);
  const limit = readLimit(args.limit);
  for (const value of [query, area, type, from, to, limit]) {
    if (value !== null && typeof value === 'object') {
      return value;
    }
  }
  if (from && to && from > to) {
    return { error: `from ${from} is after to ${to}. Swap them or fix the dates.` };
  }
  const queryWords = query ? words(query) : [];
  const hints = [];
  const terms = [];
  for (const word of queryWords.filter((item) => !FILLER.has(item))) {
    if (!type && Object.hasOwn(TYPE_WORDS, word)) {
      hints.push(word);
    } else {
      terms.push(/^v\d+(\.\d+)*$/.test(word) ? word.slice(1) : word);
    }
  }
  const wantedType = type ?? (hints.length > 0 ? TYPE_WORDS[hints[0]] : null);

  const run = (match) => {
    const found = [];
    for (const release of RELEASES) {
      if ((from && release.date < from) || (to && release.date > to)) {
        continue;
      }
      const titleWords = words(release.title);
      const changes = release.changes.filter((change) => {
        if ((area && change.area !== area) || (wantedType && change.type !== wantedType)) {
          return false;
        }
        const haystack = [...words(change.text), ...titleWords, release.version, change.area, change.type];
        const hit = (term) => haystack.some((word) => word.startsWith(term) || word === term.replace(/s$/, ''));
        return terms.length === 0 || (match === 'all' ? terms.every(hit) : terms.some(hit));
      });
      if (changes.length > 0) {
        found.push({ version: release.version, date: release.date, title: release.title, changes });
      }
    }
    return found;
  };

  let matched = run('all');
  const notes = [];
  if (matched.length === 0 && terms.length > 1) {
    matched = run('any');
    if (matched.length > 0) {
      notes.push(`No release matches every word of the query. These match at least one of: ${terms.join(', ')}. The results are partial, so check each change against the question.`);
    }
  }
  if (hints.length > 0 && matched.length > 0) {
    notes.push(`The word ${JSON.stringify(hints[0])} was read as the type ${wantedType}.`);
  }
  if (matched.length === 0) {
    notes.push(`No release matches. The notes run from ${EARLIEST_DATE} to ${LATEST_DATE}. Before saying nothing was found, search again with fewer words, or with only area and type.`);
  }
  const releases = matched.slice(0, limit);
  return {
    total: matched.length,
    returned: releases.length,
    releases,
    note: notes.length > 0 ? notes.join(' ') : undefined,
  };
}

export function getRelease(rawArgs) {
  const args = readArgs(rawArgs);
  if ('error' in args) {
    return args;
  }
  const text = readText(args.version, 'version');
  if (text === null) {
    return { error: 'version is required, such as 4.2.1.' };
  }
  if (typeof text === 'object') {
    return text;
  }
  const version = text.replace(/^v/i, '');
  const release = RELEASES.find((item) => item.version === version);
  if (!release) {
    const known = RELEASES.map((item) => item.version).join(', ');
    return { error: `There is no release ${JSON.stringify(text)}. The versions are: ${known}.` };
  }
  return { release };
}

export function listAreas() {
  const areas = AREAS.map((name) => {
    const changes = RELEASES.flatMap((release) => release.changes).filter((change) => change.area === name);
    return { area: name, changes: changes.length };
  });
  return { areas, types: TYPES, releases: RELEASES.length, from: EARLIEST_DATE, to: LATEST_DATE, latestVersion: RELEASES[0].version };
}

export function getRoadmap(rawArgs) {
  const args = readArgs(rawArgs);
  if ('error' in args) {
    return args;
  }
  const area = readChoice(args.area, 'area', AREAS, AREA_ALIASES);
  if (area !== null && typeof area === 'object') {
    return area;
  }
  const items = ROADMAP.filter((item) => !area || item.area === area);
  return {
    items,
    note: 'These are plans. Targets are quarters and can change. Do not present them as promises.',
  };
}

const HANDLERS = {
  [SEARCH_RELEASES]: searchReleases,
  [GET_RELEASE]: getRelease,
  [LIST_AREAS]: listAreas,
  [GET_ROADMAP]: getRoadmap,
};

// Runs a tool by name and returns the MCP result.
export function callTool(name, args) {
  const handler = Object.hasOwn(HANDLERS, name) ? HANDLERS[name] : null;
  if (!handler) {
    return { isError: true, content: [{ type: 'text', text: `Unknown tool ${JSON.stringify(name)}. The tools are: ${Object.keys(HANDLERS).join(', ')}.` }] };
  }
  const result = handler(args);
  if ('error' in result) {
    return { isError: true, content: [{ type: 'text', text: result.error }] };
  }
  return { content: [{ type: 'text', text: JSON.stringify(result) }] };
}
