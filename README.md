# Slotly release notes

A release notes page for Slotly, a fictional scheduling tool for small service businesses, with an AI Connect chat next to the list. The page has no build step. One script tag from jsDelivr adds `<aiconnect-chat>`, which answers questions such as "what changed in billing last month" by calling the tools of the MCP server that `server.mjs` runs at `/api/mcp`. Each answer runs on the visitor's own AI account.

## Run it

Node 20 or newer.

```bash
npm install
npm start
```

The page is at http://localhost:7108. Set `PORT` to use another port.

```bash
npm test
```

## Try the chat

The chat needs an AI account of the visitor. Open the page in its own browser tab, then either sign in to OpenRouter from the chat, or install the AI Wallet extension and use your own AI plan. The page has no TensorPass site key, so there are no free answers, and the browser console shows a warning about that.

## The tools

| Tool | What it does |
|---|---|
| `search_releases` | Filters by words or a version, area, type (feature, improvement, fix) and a date range. Returns the matching changes grouped by release |
| `get_release` | One release by version, such as `4.2.1` |
| `list_areas` | The areas with their change counts, and the date range of the notes |
| `get_roadmap` | What is planned or in progress, with target quarters |

All four are read only.

Some odd values are accepted and read as what the model meant: a type written as "bug" is the type `fix`, "invoices" is the area `billing`, a month such as `2026-11` is the whole month, and a limit sent as `"3"` is 3. Other values return an error the model can read, for example an unknown area, a date like "yesterday" or a limit of "lots".

In a query, filler words such as "what changed in" are ignored, and a word like "bug" selects the type `fix` when no type is given. A version such as `4.2.1` or `v4.2.1` finds that release. If no release has every word, the search tries any word and says in `note` that the results are partial. The server puts today's date in the chat's instructions, so "last month" turns into real dates.

## Discovery

The page links its MCP Server Card at `/mcp/server-card`, and `/.well-known/ai-catalog.json` lists it, as in the AI Connect web components example. The card's address comes from `PUBLIC_URL` when it is set, otherwise from the `Host` header after it is checked, and `localhost` if that fails.

## Files

| File | What it does |
|---|---|
| `index.html` | The page, the script tag and the chat element with its instructions, suggestions and tool labels |
| `server.mjs` | Serves the page, `/api/releases` and the stateless MCP server at `/api/mcp`. Answers 400 to an unparseable request target and 403 to a browser request from another origin |
| `releases.mjs` | The release data and the roadmap |
| `changelog.mjs` | Search, argument checks and the tool definitions |
| `discovery.mjs` | The Server Card and the AI Catalog |
| `*.test.mjs` | Tests for the data and search, the server over HTTP, and discovery |

To change the data, edit `releases.mjs` and keep releases newest first. The page and the tools read from it. A few tests are named "sample data" and check this particular data, such as which release fixed the calendar sync. They need an update when the data changes.

## What I checked

- `npm test` passes, including a search for the questions above, the `//` request, a foreign origin and the discovery documents.
- I called the page, `/api/releases`, the MCP endpoint (`tools/list`, `tools/call`) and the discovery endpoints with curl.
- I loaded the page in headless Chrome: the release list renders and `<aiconnect-chat>` appears, with only the site key warning in the console.

I did not run a conversation with a real model, so I have not seen how a model uses these tools or what its answers look like. I did not check dark mode.

The structure follows the [AI Connect web components example](https://github.com/tensorpass/aiconnect/tree/main/examples/web-components).

The code is under the Apache License 2.0, see `LICENSE`.
