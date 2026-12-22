import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText } from "ai";

export const maxDuration = 60;

const GEMINI_IMAGE_MODEL = "gemini-2.5-flash-image"; // "Nano Banana"

const openrouter = createOpenAICompatible({
  name: "openrouter",
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});

/** Nano Banana (Gemini image model): best quality and understands Arabic. */
async function generateWithGemini(prompt: string, key: string) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_IMAGE_MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      signal: AbortSignal.timeout(55_000),
    },
  );
  const data = (await res.json()) as {
    error?: { message?: string };
    candidates?: { content?: { parts?: { inlineData?: { mimeType: string; data: string } }[] } }[];
  };
  if (!res.ok) throw new Error(data.error?.message ?? `Gemini error ${res.status}`);

  const inline = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
  if (!inline) throw new Error("The model returned no image.");
  return { mediaType: inline.mimeType, dataUrl: `data:${inline.mimeType};base64,${inline.data}` };
}

/** Free fallback: translate the prompt to English first, since Pollinations handles English best. */
async function translateToEnglish(prompt: string): Promise<string> {
  if (!process.env.OPENROUTER_API_KEY) return prompt;
  try {
    const { text } = await generateText({
      model: openrouter(process.env.OPENROUTER_MODEL ?? "openrouter/free"),
      system:
        "Translate the user's image description into a detailed English prompt for an image generator. Output only the prompt.",
      prompt,
    });
    return text.trim() || prompt;
  } catch {
    return prompt;
  }
}

async function generateWithPollinations(prompt: string, width: number, height: number) {
  const english = await translateToEnglish(prompt);
  const seed = Math.floor(Math.random() * 1_000_000_000);
  const url =
    `https://image.pollinations.ai/prompt/${encodeURIComponent(english)}` +
    `?width=${width}&height=${height}&nologo=true&seed=${seed}`;

  const res = await fetch(url, { signal: AbortSignal.timeout(55_000) });
  if (!res.ok) throw new Error(`Image service responded with status ${res.status}`);
  const mediaType = res.headers.get("content-type") ?? "image/jpeg";
  const base64 = Buffer.from(await res.arrayBuffer()).toString("base64");
  return { mediaType, dataUrl: `data:${mediaType};base64,${base64}` };
}

export async function POST(req: Request) {
  const body = (await req.json()) as { prompt?: unknown; width?: unknown; height?: unknown };

  const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 1000) : "";
  if (!prompt) {
    return Response.json({ error: "Prompt is required" }, { status: 400 });
  }

  const width = Math.min(Math.max(Number(body.width) || 1024, 256), 1536);
  const height = Math.min(Math.max(Number(body.height) || 1024, 256), 1536);

  try {
    const result = process.env.GEMINI_API_KEY
      ? await generateWithGemini(prompt, process.env.GEMINI_API_KEY)
      : await generateWithPollinations(prompt, width, height);
    return Response.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Image generation failed";
    return Response.json({ error: message }, { status: 502 });
  }
}
