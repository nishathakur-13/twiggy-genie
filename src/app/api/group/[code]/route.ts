import { viewGroup } from "@/lib/services/group";
import { withUser } from "@/lib/session";

type Context = { params: Promise<{ code: string }> };

export async function GET(req: Request, { params }: Context) {
  return withUser(req, async (profile) => viewGroup(profile, (await params).code));
}
