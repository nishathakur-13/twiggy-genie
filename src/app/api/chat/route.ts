import { convertToModelMessages, createUIMessageStreamResponse, toUIMessageStream, type UIMessage } from "ai";
import { runGenie } from "@/lib/agent/genie";
import { currentProfile } from "@/lib/session";

export const maxDuration = 60;

export async function POST(req: Request) {
  const profile = await currentProfile(req);
  if (!profile) return new Response("Please sign in.", { status: 401 });
  const { messages } = (await req.json()) as { messages: UIMessage[] };
  if (!Array.isArray(messages) || messages.length > 60) {
    return new Response("Start a new chat.", { status: 400 });
  }
  // Only user and assistant turns are accepted from the browser.
  const history = messages.filter((m) => m.role === "user" || m.role === "assistant");
  const result = await runGenie(profile, await convertToModelMessages(history));
  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      onError: () => "The AI model is busy or out of free quota. Please try again in a minute.",
    }),
  });
}
