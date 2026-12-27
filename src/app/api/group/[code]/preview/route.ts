import { previewGroup } from "@/lib/services/group";
import { withUser } from "@/lib/session";

type Context = { params: Promise<{ code: string }> };

export async function POST(req: Request, { params }: Context) {
  return withUser(req, async (profile) => previewGroup(profile, (await params).code));
}
