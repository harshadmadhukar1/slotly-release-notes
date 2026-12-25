import { test } from 'node:test';
import assert from 'node:assert/strict';
import { callTool, getRelease, getRoadmap, listAreas, searchReleases, TOOLS } from './changelog.mjs';
import { AREAS, RELEASES, ROADMAP, TYPES } from './releases.mjs';

const dates = RELEASES.map((release) => release.date).sort();

test('the data is well formed and sorted newest first', () => {
  const versions = new Set();
  let previous = '9999-99-99';
  for (const release of RELEASES) {
    assert.match(release.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(release.date < previous, `${release.version} is out of order`);
    previous = release.date;
    assert.ok(!versions.has(release.version), `duplicate ${release.version}`);
    versions.add(release.version);
    assert.ok(release.changes.length > 0);
    for (const change of release.changes) {
      assert.ok(TYPES.includes(change.type));
      assert.ok(AREAS.includes(change.area));
    }
  }
});

test('no arguments returns the latest releases', () => {
  const found = searchReleases({});
  assert.equal(found.returned, Math.min(10, RELEASES.length));
  assert.equal(found.total, RELEASES.length);
  assert.equal(found.releases[0].version, RELEASES[0].version);
});

test('filters by area and keeps only the matching changes', () => {
  const found = searchReleases({ area: 'billing', limit: 50 });
  assert.ok(found.total > 0);
  for (const release of found.releases) {
    assert.ok(release.changes.every((change) => change.area === 'billing'));
  }
});

test('a month in from and to keeps the releases of that month', () => {
  const month = RELEASES.find((release) => release.changes.some((change) => change.area === 'billing')).date.slice(0, 7);
  const expected = RELEASES.filter((release) => release.date.startsWith(month) && release.changes.some((change) => change.area === 'billing'));
  const found = searchReleases({ area: 'billing', from: month, to: month, limit: 50 });
  assert.deepEqual(found.releases.map((release) => release.version), expected.map((release) => release.version));
});

// The next four tests are about the sample data: the calendar sync fix in 4.2.1.
test('sample data: the calendar sync bug fix is found by keyword and type', () => {
  const found = searchReleases({ query: 'google calendar sync', type: 'fix' });
  assert.equal(found.releases[0].version, '4.2.1');
  assert.match(found.releases[0].changes[0].text, /recurring/);
});

test('sample data: natural questions find the right releases', () => {
  const bug = searchReleases({ query: 'calendar sync bug' });
  assert.ok(bug.releases.some((release) => release.version === '4.2.1'));
  assert.ok(bug.releases.every((release) => release.changes.every((change) => change.type === 'fix')));
  assert.equal(bug.note?.includes('partial'), false);

  const billing = searchReleases({ query: 'what changed in billing', limit: 50 });
  assert.ok(billing.total > 0);
  // A word also matches the release title, so a release titled "Billing and sync fixes" is listed whole.
  assert.ok(billing.releases.every((release) => /billing/i.test(release.title) || release.changes.some((change) => change.area === 'billing')));
  assert.ok(billing.releases.some((release) => release.changes.some((change) => change.area === 'billing')));

  const bugs = searchReleases({ query: 'bugs', limit: 50 });
  assert.equal(bugs.total, searchReleases({ type: 'fix', limit: 50 }).total);
  assert.match(bugs.note, /read as the type fix/);

  assert.equal(searchReleases({ query: 'bugs', type: 'feature' }).releases.every((r) => r.changes.every((c) => c.type === 'feature')), true);
});

test('a version in the query finds that release, with or without v', () => {
  const version = RELEASES[RELEASES.length - 1].version;
  for (const query of [version, `v${version}`, `what changed in ${version}?`]) {
    assert.deepEqual(searchReleases({ query }).releases.map((release) => release.version), [version], query);
  }
});

test('a query with no usable words counts as no query', () => {
  assert.equal(searchReleases({ query: '???' }).total, RELEASES.length);
  assert.equal(searchReleases({ query: 'what did you change' }).total, RELEASES.length);
  assert.equal(searchReleases({ query: '???' }).note, undefined);
});

test('when no release has every word, any word is tried and the note says the results are partial', () => {
  const found = searchReleases({ query: 'waitlist blockchain' });
  assert.ok(found.total > 0);
  assert.match(found.note, /partial/);
  assert.match(found.note, /waitlist, blockchain/);
});

test('a precise query that matches is not marked partial, and needs every word', () => {
  const precise = searchReleases({ query: 'google calendar sync', type: 'fix' });
  assert.equal(precise.note, undefined);
  assert.deepEqual(precise.releases.map((release) => release.version), ['4.2.1']);
});

test('a type or area written another way is understood', () => {
  assert.equal(searchReleases({ type: 'Bug' }).total, searchReleases({ type: 'fix' }).total);
  assert.equal(searchReleases({ area: 'invoices' }).total, searchReleases({ area: 'billing' }).total);
  assert.equal(searchReleases({ area: ['billing'] }).total, searchReleases({ area: 'billing' }).total);
});

test('date ranges include their end days', () => {
  const from = dates[Math.floor(dates.length / 3)];
  const to = dates[Math.floor((2 * dates.length) / 3)];
  const expected = RELEASES.filter((release) => release.date >= from && release.date <= to).map((release) => release.version);
  const found = searchReleases({ from, to, limit: 50 });
  assert.deepEqual(found.releases.map((release) => release.version), expected);
  assert.ok(found.releases.some((release) => release.date === from) && found.releases.some((release) => release.date === to));
});

test('blank values count as not given', () => {
  assert.equal(searchReleases({ area: '', type: null, query: '  ', from: undefined }).total, RELEASES.length);
});

test('a numeric string limit works and a high limit is capped', () => {
  assert.equal(searchReleases({ limit: '3' }).returned, 3);
  assert.equal(searchReleases({ limit: 9999 }).returned, RELEASES.length);
});

test('nothing found says so', () => {
  const found = searchReleases({ query: 'blockchain' });
  assert.equal(found.total, 0);
  assert.match(found.note, /No release matches/);
  assert.match(found.note, /fewer words.*area and type/);
});

test('odd arguments give a readable error', () => {
  const cases = [
    [{ area: 'payroll' }, /area "payroll" is not known.*billing/],
    [{ type: 7 }, /type must be text/],
    [{ query: { a: 1 } }, /query must be text/],
    [{ from: 'last month' }, /from must be a date/],
    [{ to: '2026-13' }, /to must be a date/],
    [{ from: '2026-02-30' }, /from must be a date/],
    [{ from: '2026-12', to: '2026-01' }, /is after/],
    [{ limit: 'many' }, /limit must be a whole number/],
    [{ limit: 0 }, /limit must be a whole number/],
    ['billing', /arguments must be an object/],
    [['billing'], /arguments must be an object/],
    [{ area: '__proto__' }, /area "__proto__" is not known/],
    [{ area: 'constructor' }, /area "constructor" is not known/],
    [{ type: 'toString' }, /type "toString" is not known/],
  ];
  for (const [args, pattern] of cases) {
    const found = searchReleases(args);
    assert.ok('error' in found, `expected an error for ${JSON.stringify(args)}`);
    assert.match(found.error, pattern);
  }
});

test('getRelease takes a version with or without v', () => {
  const { version, title } = RELEASES[RELEASES.length - 1];
  assert.equal(getRelease({ version }).release.title, title);
  assert.equal(getRelease({ version: `v${version}` }).release.version, version);
});

test('getRelease explains a missing or unknown version', () => {
  assert.match(getRelease({}).error, /version is required/);
  assert.match(getRelease({ version: '9.9.9' }).error, new RegExp(`There is no release.*${RELEASES[0].version.replaceAll('.', '\\.')}`));
  assert.match(getRelease({ version: 4.2 }).error, /version must be text/);
  assert.match(getRelease(null).error, /version is required/);
});

test('listAreas counts changes', () => {
  const info = listAreas();
  const total = RELEASES.reduce((sum, release) => sum + release.changes.length, 0);
  assert.equal(info.areas.reduce((sum, area) => sum + area.changes, 0), total);
  assert.equal(info.from, dates[0]);
  assert.equal(info.to, dates[dates.length - 1]);
});

test('the roadmap filters by area and rejects an unknown one', () => {
  assert.ok(getRoadmap({}).items.length > 1);
  const calendar = ROADMAP.filter((item) => item.area === 'calendar').map((item) => item.title);
  assert.deepEqual(getRoadmap({ area: 'calendar' }).items.map((item) => item.title), calendar);
  assert.match(getRoadmap({ area: 'x' }).error, /not known/);
});

test('callTool wraps results and errors, and rejects unknown names', () => {
  const ok = callTool('get_release', { version: RELEASES[0].version });
  assert.equal(ok.isError, undefined);
  assert.equal(JSON.parse(ok.content[0].text).release.version, RELEASES[0].version);
  assert.equal(callTool('get_release', {}).isError, true);
  const unknown = callTool('toString', {});
  assert.equal(unknown.isError, true);
  assert.match(unknown.content[0].text, /Unknown tool/);
});

test('every tool is read only and has an object schema', () => {
  for (const tool of TOOLS) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.inputSchema.type, 'object');
  }
});
