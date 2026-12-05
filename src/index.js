// FERIDE AI - Worker v3.3
// Chat : Google Gemini (secret GEMINI_API_KEY)
// Images : Workers AI (liaison AI)
// Interface : fichiers du dossier public (liaison ASSETS)

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";

const SYSTEM_PROMPT =
  "Tu es FERIDE AI, un assistant polyvalent, professionnel et rapide. " +
  "Tu réponds dans la langue de l'utilisateur (par défaut en français), de façon claire, " +
  "précise et bien structurée. Tu aides en informatique, programmation, réseaux, " +
  "cybersécurité défensive, bases de données, Android, serveurs et cloud, " +
  "analyse d'erreurs, ainsi que sur tous les sujets du quotidien.";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS },
  });
}

// Sépare "data:image/png;base64,XXXX" en { mime, data }
function parseImage(value) {
  if (!value || typeof value !== "string") return null;
  const m = value.match(/^data:([^;]+);base64,(.+)$/s);
  if (m) return { mime: m[1], data: m[2] };
  return { mime: "image/jpeg", data: value };
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// Transforme le corps de la requête en "contents" Gemini
function buildContents(body) {
  const contents = [];
  const list = Array.isArray(body.messages)
    ? body.messages
    : Array.isArray(body.history)
    ? body.history
    : [];

  for (const m of list) {
    if (!m) continue;
    const role = m.role === "assistant" || m.role === "model" ? "model" : "user";
    const text =
      typeof m.content === "string"
        ? m.content
        : typeof m.text === "string"
        ? m.text
        : "";
    const parts = [];
    if (text) parts.push({ text });
    const img = parseImage(m.image || (m.images && m.images[0]));
    if (img) parts.push({ inline_data: { mime_type: img.mime, data: img.data } });
    if (parts.length) contents.push({ role, parts });
  }

  // Cas : message simple { message: "...", image: "..." }
  const single = body.message || body.prompt || body.text;
  if (typeof single === "string" && single.trim()) {
    const parts = [{ text: single }];
    const img = parseImage(body.image || (body.images && body.images[0]));
    if (img) parts.push({ inline_data: { mime_type: img.mime, data: img.data } });
    contents.push({ role: "user", parts });
  }

  return contents;
}

async function handleChat(request, env) {
  if (!env.GEMINI_API_KEY) {
    return json({ error: "Clé GEMINI_API_KEY manquante dans Cloudflare." }, 500);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Requête invalide." }, 400);
  }

  const contents = buildContents(body);
  if (!contents.length) return json({ error: "Message vide." }, 400);

  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    GEMINI_MODEL +
    ":generateContent";

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": env.GEMINI_API_KEY,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents,
    }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const msg = (data.error && data.error.message) || "Erreur Gemini (" + res.status + ")";
    return json({ error: msg, reply: "Erreur : " + msg }, res.status);
  }

  const parts =
    (data.candidates &&
      data.candidates[0] &&
      data.candidates[0].content &&
      data.candidates[0].content.parts) ||
    [];
  const reply =
    parts.map((p) => p.text || "").join("").trim() ||
    "Je n'ai pas pu générer de réponse. Réessaie.";

  // Plusieurs noms de champ pour rester compatible avec l'interface
  return json({
    reply,
    response: reply,
    answer: reply,
    text: reply,
    model: GEMINI_MODEL,
    provider: "gemini",
  });
}

async function handleImage(request, env) {
  if (!env.AI) return json({ error: "Liaison Workers AI (AI) manquante." }, 500);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Requête invalide." }, 400);
  }

  const prompt = (body.prompt || body.message || "").toString().trim();
  if (!prompt) return json({ error: "Décris l'image à créer." }, 400);

  try {
    const form = new FormData();
    form.append("prompt", prompt);
    form.append("width", String(body.width || 1024));
    form.append("height", String(body.height || 1024));

    const src = parseImage(body.image || (body.images && body.images[0]));
    if (src) {
      form.append(
        "input_image_0",
        new Blob([base64ToBytes(src.data)], { type: src.mime })
      );
    }

    const formResponse = new Response(form);
    const result = await env.AI.run(IMAGE_MODEL, {
      multipart: {
        body: formResponse.body,
        contentType: formResponse.headers.get("content-type"),
      },
    });

    const b64 = result && (result.image || result);
    if (!b64 || typeof b64 !== "string") {
      return json({ error: "Aucune image générée." }, 500);
    }
    const dataUrl = "data:image/jpeg;base64," + b64;
    return json({ image: dataUrl, url: dataUrl, base64: b64 });
  } catch (e) {
    return json({ error: "Erreur image : " + (e && e.message ? e.message : e) }, 500);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    if (path === "/api/health" || path === "/api/hello") {
      return json({
        ok: true,
        name: "FERIDE AI",
        version: "3.3",
        chat: "gemini",
        chat_model: GEMINI_MODEL,
        images: "workers-ai",
        gemini_key: !!env.GEMINI_API_KEY,
        premium: false,
      });
    }

    if (path === "/api/chat" && request.method === "POST") {
      try {
        return await handleChat(request, env);
      } catch (e) {
        return json({ error: "Erreur serveur : " + (e && e.message ? e.message : e) }, 500);
      }
    }

    if (path === "/api/image" && request.method === "POST") {
      return handleImage(request, env);
    }

    // Tout le reste : interface (index.html, manifest, etc.)
    if (env.ASSETS) return env.ASSETS.fetch(request);

    return new Response("FERIDE AI", { status: 200 });
  },
};

