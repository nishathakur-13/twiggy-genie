import { trackOrder } from "@/lib/services/orders";
import { currentProfile } from "@/lib/session";

export const maxDuration = 60;

/** Server-sent events with the latest order's status. The browser reconnects by itself. */
export async function GET(req: Request) {
  const profile = await currentProfile(req);
  if (!profile) return new Response("Please sign in.", { status: 401 });

  const encoder = new TextEncoder();
  let open = true;
  const stream = new ReadableStream({
    async start(controller) {
      let last = "";
      const end = Date.now() + 50_000;
      while (open && !req.signal.aborted && Date.now() < end) {
        const order = await trackOrder(profile).catch(() => null);
        if (!open) return;
        const next = order ? JSON.stringify(order) : "";
        if (next && next !== last) controller.enqueue(encoder.encode(`data: ${next}\n\n`));
        last = next;
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
      if (open) controller.close();
    },
    cancel() {
      open = false;
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" } });
}
