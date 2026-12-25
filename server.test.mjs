import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { connect as connectSocket } from 'node:net';
import { createApp } from './server.mjs';
import { RELEASES } from './releases.mjs';

let app;
let base;

before(async () => {
  app = createApp();
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${app.address().port}`;
});

after(() => new Promise((resolve) => app.close(resolve)));

async function connect() {
  const client = new Client({ name: 'test', version: '0.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL('/api/mcp', base)));
  return client;
}

test('the page loads with the chat element and today in its instructions', async () => {
  const response = await fetch(base);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  const html = await response.text();
  assert.match(html, /<aiconnect-chat[^>]*mcp="\/api\/mcp"/);
  assert.match(html, /aiconnect-elements/);
  assert.ok(!html.includes('{{TODAY}}'));
  assert.match(html, /Today is \d{4}-\d{2}-\d{2}/);
  assert.match(html, /<link rel="mcp" href="\/mcp\/server-card"/);
});

test('the page answers GET and HEAD only', async () => {
  assert.equal((await fetch(base, { method: 'HEAD' })).status, 200);
  const post = await fetch(base, { method: 'POST' });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD');
});

// fetch normalizes the path, so these requests go over a raw socket.
function rawRequest(target) {
  return new Promise((resolve, reject) => {
    const socket = connectSocket(app.address().port, '127.0.0.1');
    let data = '';
    socket.on('connect', () => socket.write(`GET ${target} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n`));
    socket.on('data', (chunk) => (data += chunk));
    socket.on('error', reject);
    socket.on('close', () => resolve(data));
  });
}

test('an unparseable request target is a 400 and the server keeps answering', async () => {
  for (const target of ['//', '//evil.example/api/mcp']) {
    assert.match(await rawRequest(target), /^HTTP\/1\.1 400/, target);
  }
  assert.equal((await fetch(`${base}/api/releases`)).status, 200);
  assert.match(await rawRequest('/'), /^HTTP\/1\.1 200/);
});

test('a browser request from another origin is refused, the same origin and no origin are not', async () => {
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_areas' } });
  const post = (extra) => fetch(`${base}/api/mcp`, { method: 'POST', headers: { ...headers, ...extra }, body });
  assert.equal((await post({ origin: 'https://evil.example' })).status, 403);
  assert.equal((await post({ origin: 'null' })).status, 403);
  assert.equal((await post({ origin: base })).status, 200);
  assert.equal((await post({ origin: 'https://other.example', 'sec-fetch-site': 'same-origin' })).status, 200);
  assert.equal((await post({})).status, 200);
});

test('the server card and the AI catalog are served', async () => {
  const card = await fetch(`${base}/mcp/server-card`);
  assert.equal(card.status, 200);
  assert.match(card.headers.get('content-type'), /application\/mcp-server-card\+json/);
  assert.equal((await card.json()).remotes[0].url, `${base}/api/mcp`);
  const catalog = await fetch(`${base}/.well-known/ai-catalog.json`);
  assert.equal(catalog.status, 200);
  assert.equal((await catalog.json()).entries[0].url, '/mcp/server-card');
});

test('the release list is served as JSON from the same data', async () => {
  const body = await (await fetch(`${base}/api/releases`)).json();
  assert.equal(body.releases.length, RELEASES.length);
  assert.equal(body.releases[0].version, RELEASES[0].version);
});

test('unknown paths are 404', async () => {
  assert.equal((await fetch(`${base}/nope`)).status, 404);
});

test('the MCP endpoint lists the four tools over HTTP', async () => {
  const client = await connect();
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name).sort(), ['get_release', 'get_roadmap', 'list_areas', 'search_releases']);
  for (const tool of tools) {
    assert.equal(tool.annotations.readOnlyHint, true);
  }
  await client.close();
});

test('search_releases answers from the sample data over HTTP', async () => {
  const client = await connect();
  const result = await client.callTool({ name: 'search_releases', arguments: { area: 'calendar', type: 'fix', query: 'google' } });
  assert.ok(!result.isError);
  const body = JSON.parse(result.content[0].text);
  assert.equal(body.releases[0].version, '4.2.1');
  await client.close();
});

test('get_release and get_roadmap work over HTTP', async () => {
  const client = await connect();
  const release = await client.callTool({ name: 'get_release', arguments: { version: `v${RELEASES[0].version}` } });
  assert.equal(JSON.parse(release.content[0].text).release.title, RELEASES[0].title);
  const roadmap = await client.callTool({ name: 'get_roadmap', arguments: {} });
  assert.ok(JSON.parse(roadmap.content[0].text).items.length > 0);
  await client.close();
});

test('bad arguments come back as a tool error the model can read', async () => {
  const client = await connect();
  const result = await client.callTool({ name: 'search_releases', arguments: { from: 'yesterday', limit: 'lots' } });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /from must be a date/);
  const unknown = await client.callTool({ name: 'nope', arguments: {} });
  assert.equal(unknown.isError, true);
  await client.close();
});

test('raw JSON-RPC works without a session, and bad JSON is a parse error', async () => {
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  const call = { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_areas' } };
  const ok = await fetch(`${base}/api/mcp`, { method: 'POST', headers, body: JSON.stringify(call) });
  assert.equal(ok.status, 200);
  assert.match(await ok.text(), /areas/);
  const bad = await fetch(`${base}/api/mcp`, { method: 'POST', headers, body: '{not json' });
  assert.match(await bad.text(), /-32700/);
});

test('GET on the MCP endpoint is 405', async () => {
  assert.equal((await fetch(`${base}/api/mcp`)).status, 405);
});
