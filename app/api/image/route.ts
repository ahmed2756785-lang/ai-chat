import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText } from "ai";
import { InferenceClient } from "@huggingface/inference";

export const maxDuration = 60;

const HF_IMAGE_MODEL = "black-forest-labs/FLUX.1-dev";
const HF_IMAGE_PROVIDER = "fal-ai" as const; // hf-inference no longer serves text-to-image
const GEMINI_IMAGE_MODEL = "gemini-2.5-flash-image"; // "Nano Banana"

const openrouter = createOpenAICompatible({
  name: "openrouter",
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});

type ImageResult = { mediaType: string; dataUrl: string };

/** Translate the description to English: most free image models understand English best. */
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

/** Hugging Face Inference Providers (routed through fal-ai): free monthly credits. */
async function generateWithHuggingFace(prompt: string, token: string): Promise<ImageResult> {
  const client = new InferenceClient(token);
  const result: unknown = await client.textToImage({
    provider: HF_IMAGE_PROVIDER,
    model: HF_IMAGE_MODEL,
    inputs: prompt,
  });

  // Depending on the provider the client returns a Blob or a URL string
  let blob: Blob;
  if (typeof result === "string") {
    const res = await fetch(result, { signal: AbortSignal.timeout(55_000) });
    if (!res.ok) throw new Error(`Image download failed with status ${res.status}`);
    blob = await res.blob();
  } else {
    blob = result as Blob;
  }

  const mediaType = blob.type || "image/jpeg";
  const base64 = Buffer.from(await blob.arrayBuffer()).toString("base64");
  return { mediaType, dataUrl: `data:${mediaType};base64,${base64}` };
}

/** Nano Banana (Gemini image model): needs billing enabled on the Google project. */
async function generateWithGemini(prompt: string, key: string): Promise<ImageResult> {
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

/** Pollinations (no key): last-resort fallback, may be unavailable at times. */
async function generateWithPollinations(prompt: string, width: number, height: number): Promise<ImageResult> {
  const seed = Math.floor(Math.random() * 1_000_000_000);
  const url =
    `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}` +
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
    let result: ImageResult;
    if (process.env.HF_TOKEN) {
      result = await generateWithHuggingFace(await toEnglish(prompt), process.env.HF_TOKEN);
    } else if (process.env.GEMINI_API_KEY) {
      result = await generateWithGemini(prompt, process.env.GEMINI_API_KEY);
    } else {
      result = await generateWithPollinations(await toEnglish(prompt), width, height);
    }
    return Response.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Image generation failed";
    return Response.json({ error: message }, { status: 502 });
  }
}
