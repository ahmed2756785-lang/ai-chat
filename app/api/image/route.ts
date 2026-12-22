export const maxDuration = 60;

/**
 * Generates an image via Pollinations (free, no key) on the server,
 * then returns it as a data URL so the browser never has to fetch it directly.
 */
export async function POST(req: Request) {
  const body = (await req.json()) as { prompt?: unknown; width?: unknown; height?: unknown };

  const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 1000) : "";
  if (!prompt) {
    return Response.json({ error: "Prompt is required" }, { status: 400 });
  }

  const width = Math.min(Math.max(Number(body.width) || 1024, 256), 1536);
  const height = Math.min(Math.max(Number(body.height) || 1024, 256), 1536);
  const seed = Math.floor(Math.random() * 1_000_000_000);

  const url =
    `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}` +
    `?width=${width}&height=${height}&nologo=true&seed=${seed}`;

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
    return Response.json({ mediaType, dataUrl: `data:${mediaType};base64,${base64}` });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Image generation failed";
    return Response.json({ error: message }, { status: 502 });
  }
}
