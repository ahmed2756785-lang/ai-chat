export const maxDuration = 60;

// fal.ai model used for text-to-video (paid per clip)
const FAL_MODEL = "fal-ai/wan-25-preview/text-to-video";

export async function POST(req: Request) {
  const key = process.env.FAL_KEY;
  if (!key) {
    return Response.json({ error: "FAL_KEY is not set on the server." }, { status: 500 });
  }

  const { prompt } = await req.json();

  const res = await fetch(`https://queue.fal.run/${FAL_MODEL}`, {
    method: "POST",
    headers: { Authorization: `Key ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: String(prompt) }),
  });

  const data = await res.json();
  if (!res.ok) {
    return Response.json({ error: data?.detail ?? "Video request failed" }, { status: res.status });
  }

  return Response.json({ requestId: data.request_id });
}

export async function GET(req: Request) {
  const key = process.env.FAL_KEY;
  if (!key) {
    return Response.json({ error: "FAL_KEY is not set on the server." }, { status: 500 });
  }

  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[A-Za-z0-9-]+$/.test(id)) {
    return Response.json({ error: "Invalid request id" }, { status: 400 });
  }

  const base = `https://queue.fal.run/${FAL_MODEL}/requests/${id}`;
  const headers = { Authorization: `Key ${key}` };

  const statusRes = await fetch(`${base}/status`, { headers });
  const statusData = await statusRes.json();
  if (statusData.status !== "COMPLETED") {
    return Response.json({ status: statusData.status ?? "IN_QUEUE" });
  }

  const resultRes = await fetch(base, { headers });
  const result = await resultRes.json();
  return Response.json({ status: "COMPLETED", videoUrl: result?.video?.url ?? null });
}
