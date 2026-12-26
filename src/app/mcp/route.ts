import { createMcpHandler } from "@modelcontextprotocol/server";
import { profileFromRequest } from "@/lib/auth";
import { buildServer } from "@/lib/mcp/server";

async function handle(req: Request) {
  const profile = await profileFromRequest(req);
  if (!profile) {
    return Response.json({ error: "Missing or invalid bearer token" },
      { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="mcp"' } });
  }
  return createMcpHandler(() => buildServer(profile)).fetch(req);
}

export { handle as GET, handle as POST, handle as DELETE };
