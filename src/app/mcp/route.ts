import { handleMcp } from "@/lib/mcp";
import { supabaseAdmin } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public and read-only, so any site's agent may call it: every Origin is accepted (DNS rebinding can't
// reach this app under another host name). Browser-based clients need these CORS headers.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id, Last-Event-ID",
};

async function activePincodes(): Promise<string[]> {
  const { data, error } = await supabaseAdmin().from("pincodes").select("pincode").eq("is_active", true);
  if (error) throw error;
  return data.map((r) => r.pincode as string);
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400, headers: CORS });
  }
  const reply = await handleMcp(req.headers, body, { activePincodes });
  return reply.body === undefined
    ? new Response(null, { status: reply.status, headers: CORS })
    : Response.json(reply.body, { status: reply.status, headers: CORS });
}

/** No standing event stream or sessions here: every message is its own POST. */
export function GET() {
  return new Response(null, { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS" } });
}
export const DELETE = GET;

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
