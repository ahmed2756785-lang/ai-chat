import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { convertToModelMessages, streamText, type UIMessage } from "ai";

export const maxDuration = 60;

const openrouter = createOpenAICompatible({
  name: "openrouter",
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});

// Only these models can be chosen from the UI (prevents arbitrary model use)
const ALLOWED_MODELS = ["openrouter/free", "meta-llama/llama-3.3-70b-instruct"];
const DEFAULT_MODEL = process.env.OPENROUTER_MODEL ?? "openrouter/free";

const BASE_PROMPT = `You are a helpful, friendly AI assistant.
Reply in the same language the user writes in (Arabic or English).
Use Markdown for code blocks and lists when useful.`;

export async function POST(req: Request) {
  if (!process.env.OPENROUTER_API_KEY) {
    return Response.json({ error: "OPENROUTER_API_KEY is not set on the server." }, { status: 500 });
  }

  const body = await req.json();
  const messages: UIMessage[] = body.messages;
  const modelId = ALLOWED_MODELS.includes(body.model) ? body.model : DEFAULT_MODEL;
  const customPrompt = typeof body.systemPrompt === "string" ? body.systemPrompt.trim().slice(0, 2000) : "";
  const system = [BASE_PROMPT, customPrompt].filter(Boolean).join("\n\n");

  const result = streamText({
    model: openrouter(modelId),
    system,
    messages: convertToModelMessages(messages),
  });

  return result.toUIMessageStreamResponse();
}
