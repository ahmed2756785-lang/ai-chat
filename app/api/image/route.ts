export const maxDuration = 60;

const MODEL = "gemini-2.5-flash-image";

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return Response.json({ error: "GEMINI_API_KEY is not set on the server." }, { status: 500 });
  }

  const { prompt } = await req.json();

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: [{ text: String(prompt) }] }] }),
    },
  );

  const data = await res.json();
  if (!res.ok) {
    return Response.json(
      { error: data?.error?.message ?? "Image generation failed" },
      { status: res.status },
    );
  }

  const parts: Array<{ inlineData?: { mimeType: string; data: string } }> =
    data?.candidates?.[0]?.content?.parts ?? [];

  const images = parts
    .filter((p) => p.inlineData)
    .map((p) => `data:${p.inlineData!.mimeType};base64,${p.inlineData!.data}`);

  if (images.length === 0) {
    return Response.json({ error: "The model returned no image." }, { status: 422 });
  }

  return Response.json({ images });
}
