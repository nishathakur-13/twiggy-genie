import { getMenu } from "@/lib/services/catalog";
import { withUser } from "@/lib/session";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(req, async (profile) => getMenu(profile, (await params).id));
}
