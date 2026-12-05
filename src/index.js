// FERIDE AI - Worker v3.2
// Chat : Gemini | Images : Workers AI | Interface : ASSETS

const GEMINI_MODEL = "gemini-2.5-flash";
const IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";

const SYSTEM_PROMPT =
  "Tu es FERIDE AI, un assistant professionnel, clair et précis. " +
  "Tu réponds dans la langue de l'utilisateur, avec des explications structurées. " +
  "Pour le code, tu donnes des fichiers complets prêts à coller.";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS },
  });
}

// Transforme un message {role, content, images?} en format Gemini
function toGeminiContent(m) {
  const parts = [];
  const text = typeof m.content === "string" ? m.content : (m.text || "");
  if (text) parts.push({ text });
  const imgs = Array.isArray(m.images) ? m.images : m.image ? [m.image] : [];
  for (const img of imgs) {
    const match = /^data:(.+?);base64,(.+)$/.exec(img || "");
    if (match) parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
  }
  if (!parts.length) parts.push({ text: "" });
  return { role: m.role === "assistant" || m.role === "model" ? "model" : "user", parts };
}

async function handleChat(request, env) {
  if (!env.GEMINI_API_KEY) {
    return json({ ok: false, error: "Secret GEMINI_API_KEY manquant dans Cloudflare." }, 500);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "JSON invalide." }, 400);
  }

  let messages = Array.isArray(body.messages) ? body.messages : [];
  if (!messages.length && (body.message || body.prompt)) {
    messages = [{ role: "user", content: body.message || body.prompt, images: body.images, image: body.image }];
  }
  if (!messages.length) return json({ ok: false, error: "Aucun message." }, 400);

  const payload = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: messages.slice(-20).map(toGeminiContent),
    generationConfig: { temperature: 0.7, maxOutputTokens: 2048 },
  };

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify(payload),
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return json({ ok: false, error: data?.error?.message || "Erreur Gemini.", status: res.status }, 502);
  }

  const reply = (data?.candidates?.[0]?.content?.parts || [])
    .map((p) => p.text || "")
    .join("")
    .trim();

  return json({ ok: true, reply, response: reply, model: GEMINI_MODEL });
}

async function handleImage(request, env) {
  if (!env.AI) return json({ ok: false, error: "Liaison AI absente (wrangler.jsonc)." }, 500);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "JSON invalide." }, 400);
  }
  const prompt = (body.prompt || "").trim();
  if (!prompt) return json({ ok: false, error: "Prompt vide." }, 400);

  try {
    const form = new FormData();
    form.append("prompt", prompt);
    form.append("width", String(body.width || 1024));
    form.append("height", String(body.height || 1024));
    const out = await env.AI.run(IMAGE_MODEL, { multipart: { body: form, contentType: "multipart/form-data" } });
    const b64 = out?.image || out?.result?.image;
    if (!b64) return json({ ok: false, error: "Aucune image reçue." }, 502);
    return json({ ok: true, image: `data:image/png;base64,${b64}` });
  } catch (e) {
    return json({ ok: false, error: String(e?.message || e) }, 502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    if (url.pathname === "/api/health" || url.pathname === "/api/hello") {
      return json({ ok: true, name: "FERIDE AI", version: "3.2", premium: false, chat: "gemini" });
    }
    if (url.pathname === "/api/chat" && request.method === "POST") return handleChat(request, env);
    if (url.pathname === "/api/image" && request.method === "POST") return handleImage(request, env);

    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("Not found", { status: 404 });
  },
};
