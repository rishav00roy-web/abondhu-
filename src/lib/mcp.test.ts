import { test } from "node:test";
import assert from "node:assert/strict";
import { handleMcp, MCP_URL, serverCard, type McpReply } from "./mcp.ts";

const deps = { activePincodes: async () => ["785001", "785004", "785006"] };
const V = "2026-07-28";
/** The parts of a reply these tests read. */
type Result = {
  protocolVersion?: string;
  serverInfo: { name: string };
  instructions?: string;
  tools: { name: string }[];
  supportedVersions: string[];
  resultType?: string;
  ttlMs: number;
  cacheScope?: string;
  _meta: Record<string, { name: string }>;
  content: { type: string; text: string }[];
  isError?: boolean;
};
type Body = { result?: Result; error?: { code: number; message: string; data?: { supported: string[]; requested: unknown } } };
const body = (r: McpReply) => r.body as Body;

/** A modern (2026-07-28) request with the headers a conforming client sends. */
function modern(method: string, params: Record<string, unknown> = {}, extra: Record<string, string> = {}) {
  const h = new Headers({ "MCP-Protocol-Version": V, "Mcp-Method": method, ...extra });
  if (method === "tools/call" && !("Mcp-Name" in extra)) h.set("Mcp-Name", String(params.name));
  return handleMcp(h, { jsonrpc: "2.0", id: 1, method, params: { ...params, _meta: { "io.modelcontextprotocol/protocolVersion": V } } }, deps);
}
const legacy = (method: string, params: Record<string, unknown> = {}, version = "2025-11-25") =>
  handleMcp(new Headers({ "MCP-Protocol-Version": version }), { jsonrpc: "2.0", id: 1, method, params }, deps);
const call = (name: string, args: Record<string, unknown>) => modern("tools/call", { name, arguments: args });
const toolText = (r: McpReply) => body(r).result!.content[0].text;

test("older clients: initialize, list and ping", async () => {
  const init = await handleMcp(new Headers(), { jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: "2025-06-18" } }, deps);
  assert.equal(body(init).result!.protocolVersion, "2025-06-18");
  assert.equal(body(init).result!.serverInfo.name, "abondhu");
  const unknown = await handleMcp(new Headers(), { jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: "2024-01-01" } }, deps);
  assert.equal(body(unknown).result!.protocolVersion, "2025-11-25");
  assert.equal((await handleMcp(new Headers(), { jsonrpc: "2.0", method: "notifications/initialized" }, deps)).status, 202);
  const list = await legacy("tools/list");
  assert.deepEqual(body(list).result!.tools.map((t) => t.name), ["check_pickup_area", "get_abondhu_info"]);
  assert.equal(body(list).result!.resultType, undefined);
  assert.deepEqual(body(await legacy("ping")).result, {});
  const noHeader = await handleMcp(new Headers(), { jsonrpc: "2.0", id: 1, method: "tools/list" }, deps);
  assert.equal(noHeader.status, 200);
});

test("modern clients: discover and list carry resultType and caching hints", async () => {
  const d = await modern("server/discover");
  assert.equal(d.status, 200);
  assert.ok(body(d).result!.supportedVersions.includes(V));
  assert.equal(body(d).result!.resultType, "complete");
  assert.equal(body(d).result!._meta["io.modelcontextprotocol/serverInfo"].name, "abondhu");
  const list = await modern("tools/list");
  assert.equal(body(list).result!.cacheScope, "public");
  assert.ok(body(list).result!.ttlMs > 0);
});

test("modern clients: header checks and version errors", async () => {
  const noMethod = await handleMcp(new Headers({ "MCP-Protocol-Version": V }), { jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: { "io.modelcontextprotocol/protocolVersion": V } } }, deps);
  assert.equal(noMethod.status, 400);
  assert.equal(body(noMethod).error!.code, -32020);
  const wrongVersionHeader = await modern("tools/list", {}, { "MCP-Protocol-Version": "2025-11-25" });
  assert.equal(body(wrongVersionHeader).error!.code, -32020);
  const wrongName = await modern("tools/call", { name: "check_pickup_area", arguments: { pincode: "785001" } }, { "Mcp-Name": "get_abondhu_info" });
  assert.equal(body(wrongName).error!.code, -32020);
  const future = await handleMcp(new Headers({ "MCP-Protocol-Version": "2099-01-01", "Mcp-Method": "tools/list" }), { jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: { "io.modelcontextprotocol/protocolVersion": "2099-01-01" } } }, deps);
  assert.equal(future.status, 400);
  assert.equal(body(future).error!.code, -32022);
  assert.ok(body(future).error!.data!.supported.includes(V));
  const modernHeaderNoMeta = await legacy("tools/list", {}, V);
  assert.equal(body(modernHeaderNoMeta).error!.code, -32020);
  const gone = await modern("ping");
  assert.equal(gone.status, 404);
  assert.equal(body(gone).error!.code, -32601);
});

test("Mcp-Name may be base64-encoded", async () => {
  const name = "check_pickup_area";
  const r = await modern("tools/call", { name, arguments: { pincode: "785001" } }, { "Mcp-Name": `=?base64?${Buffer.from(name).toString("base64")}?=` });
  assert.equal(r.status, 200);
});

test("check_pickup_area", async () => {
  const yes = toolText(await call("check_pickup_area", { pincode: " 785006 " }));
  assert.match(yes, /^Yes\. .*785006 \(Tarajan, Pulibor\)/);
  const no = await call("check_pickup_area", { pincode: "110001" });
  assert.equal(body(no).result!.isError, false);
  assert.match(toolText(no), /^Not yet\..*785001, 785004, 785006/);
  const bad = await call("check_pickup_area", { pincode: "78500" });
  assert.equal(body(bad).result!.isError, true);
  const down = await handleMcp(
    new Headers({ "MCP-Protocol-Version": V, "Mcp-Method": "tools/call", "Mcp-Name": "check_pickup_area" }),
    { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "check_pickup_area", arguments: { pincode: "785001" }, _meta: { "io.modelcontextprotocol/protocolVersion": V } } },
    { activePincodes: async () => { throw new Error("db down"); } },
  );
  assert.equal(body(down).result!.isError, true);
});

test("get_abondhu_info and unknown tools", async () => {
  assert.match(toolText(await call("get_abondhu_info", {})), /^# Abondhu/);
  assert.equal(body(await call("delete_everything", {})).error!.code, -32602);
});

test("bad messages are rejected", async () => {
  assert.equal((await handleMcp(new Headers(), [{ jsonrpc: "2.0", id: 1, method: "tools/list" }], deps)).status, 400);
  assert.equal((await handleMcp(new Headers(), { id: 1, method: "tools/list" }, deps)).status, 400);
});

test("server card names the endpoint and capabilities", () => {
  const card = serverCard();
  assert.equal(card.serverInfo.name, "abondhu");
  assert.ok(card.serverInfo.version);
  assert.equal(card.transport.endpoint, MCP_URL);
  assert.equal(card.remotes[0].url, MCP_URL);
  assert.deepEqual(card.capabilities, { tools: {} });
});
