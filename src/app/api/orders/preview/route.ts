import { previewOrder } from "@/lib/services/orders";
import { withUser } from "@/lib/session";

export async function POST(req: Request) {
  return withUser(req, (profile) => previewOrder(profile));
}
