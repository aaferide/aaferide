// FERIDE AI - Worker v3.4
// Chat : Google Gemini (secret GEMINI_API_KEY)
// Images : Workers AI (liaison AI) - création et modification de photos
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

function bytesToBase64(bytes) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function round16(n, min, max) {
  n = Math.round(Number(n) / 16) * 16;
  if (!isFinite(n) || n <= 0) n = 1024;
  return Math.max(min, Math.min(max, n));
}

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

  const single = body.message || body.prompt || body.text;
  if (typeof single === "string" && single.trim()) {
    const parts = [{ text: single }];
    const img = parseImage(body.image || (body.images && body.images[0]));
    if (img) parts.push({ inline_data: { mime_type: img.mime, data: img.data } });
    contents.push({ role: "user", parts });
  }

  return contents;
}

async function callGemini(env, payload) {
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
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  return { res, data };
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

  const { res, data } = await callGemini(env, {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents,
  });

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

  return json({
    reply,
    response: reply,
    answer: reply,
    text: reply,
    model: GEMINI_MODEL,
    provider: "gemini",
  });
}

// Traduit la demande en anglais pour le modèle d'image (meilleure qualité)
async function englishPrompt(env, prompt, hasImage) {
  const fallback = hasImage
    ? "Keep the exact same person, same face and identity. " + prompt
    : prompt;
  if (!env.GEMINI_API_KEY) return fallback;
  try {
    const sys = hasImage
      ? "Tu transformes une demande de modification de photo en un prompt anglais pour un modèle d'édition d'image. " +
        "Commence TOUJOURS par : Keep the exact same person, same face, identity, skin tone and body proportions. " +
        "Puis décris uniquement les changements demandés (vêtements, décor, lieu, lumière, style) de façon précise et réaliste. " +
        "Maximum 80 mots. Réponds uniquement par le prompt anglais."
      : "Tu transformes une demande de création d'image en un prompt anglais précis, visuel et réaliste pour un modèle de génération d'image. " +
        "Maximum 80 mots. Réponds uniquement par le prompt anglais.";
    const { res, data } = await callGemini(env, {
      systemInstruction: { parts: [{ text: sys }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
    });
    if (!res.ok) return fallback;
    const parts =
      (data.candidates &&
        data.candidates[0] &&
        data.candidates[0].content &&
        data.candidates[0].content.parts) ||
      [];
    const t = parts.map((p) => p.text || "").join("").trim();
    return t || fallback;
  } catch {
    return fallback;
  }
}

async function handleImage(request, env) {
  if (!env.AI) return json({ error: "Liaison Workers AI (nom : AI) manquante." }, 500);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Requête invalide." }, 400);
  }

  const prompt = (body.prompt || body.message || "").toString().trim();
  if (!prompt) return json({ error: "Décris l'image à créer ou la modification voulue." }, 400);

  const src = parseImage(body.image || (body.images && body.images[0]));
  const width = round16(body.width || 1024, 256, 1536);
  const height = round16(body.height || 1024, 256, 1536);

  try {
    const finalPrompt = await englishPrompt(env, prompt, !!src);

    const form = new FormData();
    form.append("prompt", finalPrompt);
    form.append("width", String(width));
    form.append("height", String(height));
    if (src) {
      form.append(
        "input_image_0",
        new Blob([base64ToBytes(src.data)], { type: src.mime || "image/jpeg" })
      );
    }

    const formResponse = new Response(form);
    const result = await env.AI.run(IMAGE_MODEL, {
      multipart: {
        body: formResponse.body,
        contentType: formResponse.headers.get("content-type"),
      },
    });

    let b64 = null;
    if (typeof result === "string") b64 = result;
    else if (result && typeof result.image === "string") b64 = result.image;
    else if (result && result.image && result.image.length) b64 = bytesToBase64(new Uint8Array(result.image));

    if (!b64) {
      return json({ error: "Le modèle n'a renvoyé aucune image." }, 500);
    }
    const dataUrl = "data:image/jpeg;base64," + b64;
    return json({ image: dataUrl, url: dataUrl, base64: b64, prompt: finalPrompt });
  } catch (e) {
    const raw = e && e.message ? e.message : String(e);
    let msg = "Erreur image : " + raw;
    if (/4006|neurons|quota|limit/i.test(raw)) {
      msg =
        "Quota gratuit Cloudflare Workers AI épuisé pour aujourd'hui (il se remet à zéro chaque jour). Réessaie plus tard.";
    }
    return json({ error: msg, detail: raw }, 500);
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
        version: "3.4",
        chat: "gemini",
        chat_model: GEMINI_MODEL,
        images: "workers-ai",
        image_model: IMAGE_MODEL,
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

    if (env.ASSETS) return env.ASSETS.fetch(request);

    return new Response("FERIDE AI", { status: 200 });
  },
};
