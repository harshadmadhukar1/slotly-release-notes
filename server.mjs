// Serves the page, the release data as JSON, the discovery documents and the Streamable HTTP MCP server at /api/mcp.
// The MCP server is stateless: one server and transport per request, as in the AI Connect web components example.
// The page and the server share one origin, so there is no CORS allow list. A browser request from another
// origin gets 403.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { callTool, TOOLS } from './changelog.mjs';
import { serveDiscovery } from './discovery.mjs';
import { AREAS, RELEASES, TYPES } from './releases.mjs';

const PORT = Number(process.env.PORT) || 7108;

function releaseServer() {
  const server = new Server({ name: 'slotly-release-notes', version: '0.1.0' }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => callTool(params.name, params.arguments));
  return server;
}

// The Origin header of a browser request is this server's own when its host is the Host header, or when the
// browser says Sec-Fetch-Site: same-origin. A request with no Origin (curl, a server client) passes.
export function foreignOrigin(request) {
  const origin = request.headers.origin;
  if (typeof origin !== 'string') {
    return false;
  }
  if (request.headers['sec-fetch-site'] === 'same-origin') {
    return false;
  }
  try {
    return new URL(origin).host !== request.headers.host;
  } catch {
    return true;
  }
}

async function handleMcp(request, response) {
  if (foreignOrigin(request)) {
    response.writeHead(403).end();
    return;
  }
  if (request.method !== 'POST') {
    response.writeHead(405, { Allow: 'POST' }).end();
    return;
  }
  const server = releaseServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  response.on('close', () => {
    void transport.close();
    void server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(request, response);
}

// The page names today's date in the chat's instructions, so "last month" means something to the model.
async function handlePage(request, response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const today = new Date().toISOString().slice(0, 10);
  const page = html.replaceAll('{{TODAY}}', today);
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(request.method === 'HEAD' ? undefined : page);
}

function handleReleases(response) {
  const body = JSON.stringify({ areas: AREAS, types: TYPES, releases: RELEASES });
  response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(body);
}

export function createApp() {
  return createServer((request, response) => {
    let pathname;
    try {
      pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
    } catch {
      response.writeHead(400).end('Bad request');
      return;
    }
    if (request.url?.startsWith('//')) {
      response.writeHead(400).end('Bad request');
      return;
    }
    if (serveDiscovery(request, response, pathname, PORT)) {
      return;
    }
    let handled;
    if (pathname === '/api/mcp') {
      handled = handleMcp(request, response);
    } else if (pathname === '/api/releases' && request.method === 'GET') {
      handled = Promise.resolve(handleReleases(response));
    } else if (pathname === '/' || pathname === '/index.html') {
      handled = handlePage(request, response);
    } else {
      response.writeHead(404).end('Not found');
      return;
    }
    handled.catch((error) => {
      console.error(error);
      if (!response.headersSent) {
        response.writeHead(500);
      }
      response.end();
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Slotly release notes on http://localhost:${PORT}`));
}
