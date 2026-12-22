import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText } from "ai";

export const maxDuration = 60;

type ImageResult = { mediaType: string; dataUrl: string };

const openrouter = createOpenAICompatible({
  name: "openrouter",
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});

/** Translate the description to English: Pollinations understands English best. */
async function toEnglish(prompt: string): Promise<string> {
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

/** Pollinations: free, no key. Retries a few times on temporary failures (503, 502, 429). */
async function generateWithPollinations(prompt: string, width: number, height: number): Promise<ImageResult> {
  let lastStatus = 0;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const seed = Math.floor(Math.random() * 1_000_000_000);
    const url =
      `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}` +
      `?width=${width}&height=${height}&nologo=true&seed=${seed}`;

    const res = await fetch(url, { signal: AbortSignal.timeout(55_000) });
    if (res.ok) {
      const mediaType = res.headers.get("content-type") ?? "image/jpeg";
      const base64 = Buffer.from(await res.arrayBuffer()).toString("base64");
      return { mediaType, dataUrl: `data:${mediaType};base64,${base64}` };
    }

    lastStatus = res.status;
    if (![429, 500, 502, 503, 504].includes(res.status)) break;
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
  throw new Error(`Image service responded with status ${lastStatus}, please try again.`);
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
    const result = await generateWithPollinations(await toEnglish(prompt), width, height);
    return Response.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Image generation failed";
    return Response.json({ error: message }, { status: 502 });
  }
}
