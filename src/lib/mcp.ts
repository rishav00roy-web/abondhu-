// A small public MCP server (modelcontextprotocol.io) so AI agents can ask where Abondhu picks up and
// read the site's facts. Read-only, no login. It speaks the stateless 2026-07-28 revision and, for older
// clients, the initialize-based ones. The HTTP route is src/app/mcp/route.ts; the card for discovery is
// served at /.well-known/mcp/server-card.json.
import { homeMarkdown } from "./agent-text.ts";
import { AREA_PINS, PHONE, SITE_URL } from "./site-data.ts";

export const MCP_URL = `${SITE_URL}/mcp`;
const MODERN = ["2026-07-28"];
const LEGACY = ["2025-11-25", "2025-06-18", "2025-03-26"];
const SUPPORTED = [...MODERN, ...LEGACY];
export const SERVER_INFO = { name: "abondhu", title: "Abondhu", version: "1.0.0" };
const CAPABILITIES = { tools: {} };
const INSTRUCTIONS =
  "Abondhu connects people with verified scrap dealers who pick up at the door, weigh in front of them and pay on the spot. " +
  "Pickups are open in Jorhat, Assam. Use check_pickup_area for a pincode, and get_abondhu_info for how it works, what dealers buy, " +
  `booking and contact. Bookings are made on ${SITE_URL}/#book or on WhatsApp, not through this server.`;

const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const TOOLS = [
  {
    name: "check_pickup_area",
    title: "Check pickup area",
    description: "Says whether Abondhu picks up scrap at an Indian pincode, and lists the pincodes it serves if not.",
    inputSchema: {
      type: "object",
      properties: { pincode: { type: "string", description: "6-digit Indian pincode, for example 785001" } },
      required: ["pincode"],
      additionalProperties: false,
    },
    annotations: readOnly,
  },
  {
    name: "get_abondhu_info",
    title: "About Abondhu",
    description: "How an Abondhu pickup works, what dealers buy, how to book, the compost kit, common questions and contact details (Markdown).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: readOnly,
  },
];

/** The MCP Server Card (SEP-1649 / SEP-2127 drafts): who this server is and where to connect. */
export function serverCard() {
  return {
    name: "com.abondhu/mcp",
    title: SERVER_INFO.title,
    description: "Check whether Abondhu picks up scrap at a pincode, and read how Abondhu works, what dealers buy and how to book.",
    version: SERVER_INFO.version,
    websiteUrl: SITE_URL,
    serverInfo: SERVER_INFO,
    transport: { type: "streamable-http", endpoint: MCP_URL },
    remotes: [{ type: "streamable-http", url: MCP_URL }],
    supportedProtocolVersions: SUPPORTED,
    capabilities: CAPABILITIES,
    authentication: { required: false },
  };
}

export type McpDeps = { activePincodes: () => Promise<string[]> };
/** HTTP status and JSON body to send; no body means an empty 202. */
export type McpReply = { status: number; body?: unknown };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const rpcError = (id: unknown, code: number, message: string, data?: unknown) =>
  ({ jsonrpc: "2.0", id: id ?? null, error: data === undefined ? { code, message } : { code, message, data } });
const text = (t: string, isError = false) => ({ content: [{ type: "text", text: t }], isError });

/** Header values may be sent as =?base64?…?= (SEP-2243). */
function decodeHeader(v: string | null): string | null {
  const m = v?.match(/^=\?base64\?(.*)\?=$/);
  return m ? Buffer.from(m[1], "base64").toString("utf8") : v;
}

async function checkPickupArea(args: Obj, deps: McpDeps) {
  const pin = typeof args.pincode === "string" ? args.pincode.trim() : "";
  if (!/^\d{6}$/.test(pin)) return text("Give a 6-digit Indian pincode, for example 785001.", true);
  let pins: string[];
  try {
    pins = await deps.activePincodes();
  } catch {
    return text(`Could not check pincodes right now. Try again shortly, or ask on WhatsApp ${PHONE}.`, true);
  }
  if (!pins.includes(pin)) {
    return text(`Not yet. Abondhu picks up in Jorhat, Assam at these pincodes: ${[...pins].sort().join(", ")}. More cities open as dealers join.`);
  }
  const areas = Object.keys(AREA_PINS).filter((a) => AREA_PINS[a].includes(pin));
  return text(
    `Yes. Abondhu picks up at ${pin}${areas.length ? ` (${areas.join(", ")})` : ""} in Jorhat, Assam. ` +
      `Book a free pickup at ${SITE_URL}/#book or on WhatsApp ${PHONE}.`,
  );
}

/** Handles one JSON-RPC message posted to the MCP endpoint. */
export async function handleMcp(headers: Headers, body: unknown, deps: McpDeps): Promise<McpReply> {
  if (!isObj(body) || body.jsonrpc !== "2.0" || typeof body.method !== "string") {
    return { status: 400, body: rpcError(isObj(body) ? body.id : null, -32600, "Invalid request") };
  }
  const { id, method } = body;
  if (id === undefined) return { status: 202 }; // a notification (such as notifications/initialized): nothing to do
  const params = isObj(body.params) ? body.params : {};
  const meta = isObj(params._meta) ? params._meta : {};
  const asked = meta["io.modelcontextprotocol/protocolVersion"];
  const header = headers.get("mcp-protocol-version");

  // Older clients start with initialize and send no per-request version.
  if (method === "initialize") {
    const v = typeof params.protocolVersion === "string" && LEGACY.includes(params.protocolVersion) ? params.protocolVersion : LEGACY[0];
    return { status: 200, body: { jsonrpc: "2.0", id, result: { protocolVersion: v, capabilities: CAPABILITIES, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS } } };
  }
  const modern = asked !== undefined;
  const mismatch = (what: string) => ({ status: 400, body: rpcError(id, -32020, `Header mismatch: ${what}`) });
  const unsupported = (v: unknown) => ({ status: 400, body: rpcError(id, -32022, "Unsupported protocol version", { supported: SUPPORTED, requested: v }) });
  if (modern) {
    if (header !== asked) return mismatch("MCP-Protocol-Version does not match _meta");
    if (typeof asked !== "string" || !MODERN.includes(asked)) return unsupported(asked);
    if (headers.get("mcp-method") !== method) return mismatch("Mcp-Method does not match method");
    if (method === "tools/call" && decodeHeader(headers.get("mcp-name")) !== params.name) return mismatch("Mcp-Name does not match params.name");
  } else if (header !== null && !LEGACY.includes(header)) {
    return MODERN.includes(header) ? mismatch("MCP-Protocol-Version needs the version in _meta") : unsupported(header);
  }

  // Newer clients get resultType and serverInfo on every result, and caching hints on lists.
  const done = (result: Obj, cacheable = false) => ({
    status: 200,
    body: {
      jsonrpc: "2.0",
      id,
      result: modern
        ? { ...result, ...(cacheable ? { ttlMs: 3_600_000, cacheScope: "public" } : {}), resultType: "complete", _meta: { "io.modelcontextprotocol/serverInfo": SERVER_INFO } }
        : result,
    },
  });

  switch (method) {
    case "server/discover":
      return done({ supportedVersions: SUPPORTED, capabilities: CAPABILITIES, instructions: INSTRUCTIONS }, true);
    case "ping":
      if (!modern) return done({});
      break;
    case "tools/list":
      return done({ tools: TOOLS }, true);
    case "tools/call": {
      const args = isObj(params.arguments) ? params.arguments : {};
      if (params.name === "check_pickup_area") return done(await checkPickupArea(args, deps));
      if (params.name === "get_abondhu_info") return done(text(homeMarkdown()));
      return { status: 200, body: rpcError(id, -32602, `Unknown tool: ${String(params.name)}`) };
    }
  }
  return { status: modern ? 404 : 200, body: rpcError(id, -32601, `Method not found: ${method}`) };
}
