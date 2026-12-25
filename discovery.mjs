// Publishes the MCP Server Card and AI Catalog so apps that open the page can find `/api/mcp` without setup.
// Adapted from the AI Connect web components example.

export const MCP_PATH = '/api/mcp';
export const SERVER_CARD_PATH = '/mcp/server-card';
export const AI_CATALOG_PATH = '/.well-known/ai-catalog.json';
export const SERVER_CARD_TYPE = 'application/mcp-server-card+json';
export const AI_CATALOG_TYPE = 'application/ai-catalog+json';

const SERVER_CARD_SCHEMA = 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json';

function forwardedProto(request) {
  const header = request.headers?.['x-forwarded-proto'];
  if (typeof header !== 'string') {
    return null;
  }
  const first = header.split(',')[0].trim().toLowerCase();
  return first === 'https' || first === 'http' ? first : null;
}

// PUBLIC_URL, such as https://notes.example.com, when it is a plain http or https origin.
function configuredOrigin(publicUrl) {
  try {
    const parsed = new URL(publicUrl);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && !parsed.username && !parsed.password ? parsed.origin : null;
  } catch {
    return null;
  }
}

// The origin used to build the card's full endpoint URL. PUBLIC_URL wins when it is set and valid. Otherwise it is
// built from the Host and X-Forwarded-Proto headers, which a proxy in front of the server should set; a missing
// or malformed Host falls back to localhost.
export function requestOrigin(request, fallbackPort = 7108, publicUrl = process.env.PUBLIC_URL) {
  const configured = publicUrl ? configuredOrigin(publicUrl) : null;
  if (configured) {
    return configured;
  }
  const scheme = request.socket?.encrypted || forwardedProto(request) === 'https' ? 'https' : 'http';
  const host = typeof request.headers?.host === 'string' ? request.headers.host.trim() : '';
  if (host && !/[\s/@?#\\]/.test(host)) {
    try {
      const parsed = new URL(`${scheme}://${host}`);
      if (
        parsed.origin !== 'null' &&
        parsed.hostname &&
        !parsed.username &&
        !parsed.password &&
        parsed.pathname === '/' &&
        !parsed.search &&
        !parsed.hash
      ) {
        return parsed.origin;
      }
    } catch {
      // Fall through to the local fallback below.
    }
  }
  return `http://localhost:${fallbackPort}`;
}

export function serverCard(origin) {
  return {
    $schema: SERVER_CARD_SCHEMA,
    name: 'slotly-release-notes',
    title: 'Slotly release notes',
    version: '0.1.0',
    description: 'Search the release notes of Slotly, a fictional scheduling tool: releases, changes by area and type, and the roadmap.',
    remotes: [{ type: 'streamable-http', url: new URL(MCP_PATH, origin).href }],
  };
}

export function aiCatalog() {
  return {
    specVersion: '1.0',
    entries: [
      {
        identifier: 'urn:air:slotly-release-notes:mcp:catalog',
        type: SERVER_CARD_TYPE,
        url: SERVER_CARD_PATH,
      },
    ],
  };
}

// Answers GET and HEAD for the Server Card and AI Catalog, and 405 for other methods on those paths.
// Returns true when this handler has answered the request.
export function serveDiscovery(request, response, pathname, fallbackPort = 7108) {
  let contentType;
  let document;
  if (pathname === SERVER_CARD_PATH) {
    contentType = SERVER_CARD_TYPE;
    document = serverCard(requestOrigin(request, fallbackPort));
  } else if (pathname === AI_CATALOG_PATH) {
    contentType = AI_CATALOG_TYPE;
    document = aiCatalog();
  } else {
    return false;
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return true;
  }

  const body = `${JSON.stringify(document, null, 2)}\n`;
  response.writeHead(200, { 'content-type': `${contentType}; charset=utf-8` });
  if (request.method === 'HEAD') {
    response.end();
  } else {
    response.end(body);
  }
  return true;
}
