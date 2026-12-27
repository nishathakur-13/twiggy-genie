import { cancelOrder, trackOrder } from "@/lib/services/orders";
import { withUser } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Context) {
  return withUser(req, async (profile) => trackOrder(profile, (await params).id));
}

export async function DELETE(req: Request, { params }: Context) {
  return withUser(req, async (profile) => cancelOrder(profile, (await params).id));
}
