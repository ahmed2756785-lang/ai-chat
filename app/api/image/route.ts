export const maxDuration = 60;

const ARABIC = /[\u0600-\u06FF]/;

/**
 * Pollinations understands English prompts far better than Arabic ones.
 * If the prompt is Arabic, turn it into a detailed English image prompt first,
 * using the same OpenRouter key already configured for chat.
 */
async function toEnglishPrompt(prompt: string): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key || !ARABIC.test(prompt)) return prompt;

  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL ?? "openrouter/free",
        messages: [
          {
            role: "system",
            content:
              "Convert the user's request into one concise, vivid English image-generation prompt that keeps every subject the user mentioned. Output only the prompt, with no quotes or explanations.",
          },
          { role: "user", content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return prompt;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const translated = data.choices?.[0]?.message?.content?.trim();
    return translated && translated.length > 0 ? translated : prompt;
  } catch {
    return prompt;
  }
}

/**
 * Generates an image via Pollinations (free, no key) on the server,
 * then returns it as a data URL so the browser never fetches it directly.
 */
export async function POST(req: Request) {
  const body = (await req.json()) as { prompt?: unknown; width?: unknown; height?: unknown };

  const original = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 1000) : "";
  if (!original) {
    return Response.json({ error: "Prompt is required" }, { status: 400 });
  }

  const prompt = await toEnglishPrompt(original);
  const width = Math.min(Math.max(Number(body.width) || 1024, 256), 1536);
  const height = Math.min(Math.max(Number(body.height) || 1024, 256), 1536);
  const seed = Math.floor(Math.random() * 1_000_000_000);

  const url =
    `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}` +
    `?width=${width}&height=${height}&nologo=true&model=flux&seed=${seed}`;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(55_000) });
    if (!res.ok) {
      return Response.json(
        { error: `Image service responded with status ${res.status}` },
        { status: 502 },
      );
    }

    const mediaType = res.headers.get("content-type") ?? "image/jpeg";
    const base64 = Buffer.from(await res.arrayBuffer()).toString("base64");
    return Response.json({
      mediaType,
      dataUrl: `data:${mediaType};base64,${base64}`,
      prompt,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Image generation failed";
    return Response.json({ error: message }, { status: 502 });
  }
}
