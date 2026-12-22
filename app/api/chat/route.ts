import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { convertToModelMessages, streamText, type UIMessage } from "ai";

export const maxDuration = 60;

const openrouter = createOpenAICompatible({
  name: "openrouter",
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});

const DEFAULT_MODEL = process.env.OPENROUTER_MODEL ?? "openrouter/free";
const MODEL_PATTERN = /^[a-z0-9._-]+\/[a-z0-9._:-]+$/i;

const SYSTEM_PROMPT = `You are a helpful, friendly AI assistant.
Reply in the same language the user writes in (Arabic or English).
Use Markdown for code blocks and lists when useful.`;

export async function POST(req: Request) {
  if (!process.env.OPENROUTER_API_KEY) {
    return Response.json(
      { error: "OPENROUTER_API_KEY is not set on the server." },
      { status: 500 },
    );
  }

  const body = (await req.json()) as { messages: UIMessage[]; model?: unknown };

  // Use the model chosen in settings only if it has a valid slug format
  const model =
    typeof body.model === "string" && MODEL_PATTERN.test(body.model) ? body.model : DEFAULT_MODEL;

  const result = streamText({
    model: openrouter(model),
    system: SYSTEM_PROMPT,
    messages: convertToModelMessages(body.messages),
  });

  return result.toUIMessageStreamResponse();
}
