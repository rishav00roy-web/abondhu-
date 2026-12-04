import { serverCard } from "@/lib/mcp";

// Built once at build time; the card only changes when the code does.
export const dynamic = "force-static";

export function GET() {
  return Response.json(serverCard(), { headers: { "Access-Control-Allow-Origin": "*" } });
}
