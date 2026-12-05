// FERIDE AI — Worker Cloudflare (v3.1, compatible avec index.html v3.0)
// À coller dans : src/index.js
//
// Liaisons (wrangler.jsonc) : "ai": { "binding": "AI" } et "assets": { "binding": "ASSETS", "directory": "./public" }
// Secret optionnel : GEMINI_API_KEY  -> le chat texte passe par Gemini (économise les neurons Cloudflare)
// Variables optionnelles : GEMINI_MODEL (défaut gemini-2.5-flash), CHAT_MODEL, IMAGE_MODEL, PREMIUM ("1" pour activer image_hd)

const DEFAULT_CHAT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const DEFAULT_IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

const MAX_HISTORY = 20;
const MAX_CONTENT = 40000;

const SYSTEM_PROMPT =
  "Tu es FERIDE AI, un assistant polyvalent, professionnel et rapide. " +
  "Tu réponds dans la langue de l'utilisateur (français par défaut). " +
  "Tu raisonnes avec précision, tu donnes des réponses claires et structurées. " +
  "Pour le code, tu fournis toujours des fichiers complets, prêts à coller. " +
  "Tu peux analyser les images que l'utilisateur envoie.";

const VOICE_HINT =
  " Tu parles à voix haute : réponds en français parlé naturel, en 2 à 4 phrases courtes, sans titres, sans listes, sans symboles.";

const CODE_FORMAT =
  "Tu es un ingénieur logiciel senior. Tu crées des projets COMPLETS et fonctionnels. " +
  "FORMAT OBLIGATOIRE : commence par une courte introduction (1 à 3 phrases), puis donne CHAQUE fichier ainsi :\n" +
  "=== FILE: chemin/du/fichier.ext ===\n(contenu complet du fichier, sans balises ```)\n=== END FILE ===\n" +
  "N'écris jamais de fichier partiel ni de « ... ». Termine par une courte conclusion (1 à 3 phrases) avec les étapes pour lancer le projet. " +
  "Les chemins sont relatifs, sans slash au début.";

const KIND_HINTS = {
  web: "Type : site web statique. Fournis au minimum index.html, style.css et script.js (ou un seul index.html autonome si le projet est petit). Le site doit être responsive et fonctionner en l'ouvrant directement.",
  apk: "Type : application Android (APK). Fournis UNIQUEMENT l'application web qui sera affichée dans une WebView : index.html obligatoire (HTML, CSS et JavaScript, de préférence dans un seul fichier index.html autonome, adapté au téléphone, sans serveur). N'écris PAS de fichiers Gradle, Java ni manifeste : ils sont ajoutés automatiquement.",
  python: "Type : programme Python 3. Fournis main.py (et les modules utiles), requirements.txt si nécessaire et README.md avec la commande de lancement.",
  worker: "Type : Cloudflare Worker. Fournis src/index.js (ES modules), wrangler.jsonc, et README.md avec les étapes de déploiement.",
  free: "Type libre : choisis le langage et la structure les mieux adaptés à la demande.",
};

/* ------------------------------------------------------------------ */
/*  Utilitaires                                                        */
/* ------------------------------------------------------------------ */

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-expose-headers": "x-images-received",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...CORS },
  });
}

function friendlyError(err) {
  const msg = (err && err.message) || String(err);
  if (/4006|daily free allocation|neurons/i.test(msg)) {
    return {
      status: 429,
      message:
        "Le quota gratuit quotidien de Cloudflare (10 000 neurons) est épuisé. Il se remet à zéro chaque jour, ou passez au plan Workers Paid.",
    };
  }
  return { status: 500, message: "Erreur du serveur : " + msg };
}

function parseDataUrl(dataUrl) {
  const m = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl || "");
  return m ? { mime: m[1], b64: m[2] } : null;
}

function dataUrlToBlob(dataUrl) {
  const p = parseDataUrl(dataUrl);
  if (!p) return null;
  const bin = atob(p.b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: p.mime });
}

function bytesToBase64(bytes) {
  let s = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(s);
}

function isImageUrl(u) {
  return typeof u === "string" && u.startsWith("data:image/");
}

function sseHeaders(imagesReceived) {
  return {
    "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "no-cache, no-transform",
    "x-images-received": String(imagesReceived),
    ...CORS,
  };
}

function sseChunk(text) {
  return new TextEncoder().encode("data: " + JSON.stringify({ choices: [{ delta: { content: text } }] }) + "\n\n");
}

/* ------------------------------------------------------------------ */
/*  Préparation des messages                                           */
/* ------------------------------------------------------------------ */

function cleanMessages(raw) {
  const out = [];
  let images = 0;
  const list = (Array.isArray(raw) ? raw : [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-MAX_HISTORY);
  for (const m of list) {
    const imgs = Array.isArray(m.images) ? m.images.filter(isImageUrl).slice(0, 2) : [];
    images += imgs.length;
    out.push({ role: m.role, content: m.content.slice(0, MAX_CONTENT), images: imgs });
  }
  return { messages: out, images };
}

function buildSystem(body) {
  if (body.mode === "code") {
    const hint = KIND_HINTS[body.kind] || KIND_HINTS.free;
    return CODE_FORMAT + "\n" + hint;
  }
  return SYSTEM_PROMPT + (body.voice ? VOICE_HINT : "");
}

/* ------------------------------------------------------------------ */
/*  Gemini (chat texte, en flux)                                       */
/* ------------------------------------------------------------------ */

function toGeminiContents(messages) {
  const contents = [];
  for (const m of messages) {
    const role = m.role === "assistant" ? "model" : "user";
    const parts = [{ text: m.content || " " }];
    for (const img of m.images) {
      const p = parseDataUrl(img);
      if (p) parts.push({ inlineData: { mimeType: p.mime, data: p.b64 } });
    }
    const last = contents[contents.length - 1];
    if (last && last.role === role) last.parts.push(...parts);
    else contents.push({ role, parts });
  }
  while (contents.length && contents[0].role !== "user") contents.shift();
  return contents;
}

async function geminiStream(env, system, messages, maxTokens) {
  const model = env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: toGeminiContents(messages),
      generationConfig: { maxOutputTokens: maxTokens },
    }),
  });
  if (!res.ok || !res.body) throw new Error("Gemini " + res.status);

  const dec = new TextDecoder();
  let buf = "";
  const emit = (line, ctrl) => {
    line = line.trim();
    if (!line.startsWith("data:")) return;
    const s = line.slice(5).trim();
    if (!s || s === "[DONE]") return;
    try {
      const o = JSON.parse(s);
      const parts = o?.candidates?.[0]?.content?.parts || [];
      let text = "";
      for (const p of parts) if (typeof p.text === "string" && !p.thought) text += p.text;
      if (text) ctrl.enqueue(sseChunk(text));
    } catch (_) {}
  };
  return res.body.pipeThrough(
    new TransformStream({
      transform(chunk, ctrl) {
        buf += dec.decode(chunk, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop();
        for (const l of lines) emit(l, ctrl);
      },
      flush(ctrl) {
        if (buf) emit(buf, ctrl);
        ctrl.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
      },
    })
  );
}

/* ------------------------------------------------------------------ */
/*  Workers AI (chat, secours ou principal)                            */
/* ------------------------------------------------------------------ */

function toAiMessages(system, messages) {
  const out = [{ role: "system", content: system }];
  for (const m of messages) {
    if (m.images.length) {
      const content = [{ type: "text", text: m.content || "Décris cette image." }];
      for (const img of m.images) content.push({ type: "image_url", image_url: { url: img } });
      out.push({ role: m.role, content });
    } else {
      out.push({ role: m.role, content: m.content });
    }
  }
  return out;
}

function extractText(result) {
  if (typeof result === "string") return result;
  const r = result?.response ?? result?.choices?.[0]?.message?.content ?? result?.result?.response ?? "";
  return typeof r === "string" ? r : JSON.stringify(r);
}

async function aiStream(env, system, messages, maxTokens) {
  const model = env.CHAT_MODEL || DEFAULT_CHAT_MODEL;
  const result = await env.AI.run(model, {
    messages: toAiMessages(system, messages),
    max_tokens: maxTokens,
    stream: true,
  });
  if (result instanceof ReadableStream) return result;
  // Le modèle a répondu en bloc : on le transforme en flux
  const text = extractText(result).trim();
  return new ReadableStream({
    start(ctrl) {
      if (text) ctrl.enqueue(sseChunk(text));
      ctrl.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
      ctrl.close();
    },
  });
}

/* ------------------------------------------------------------------ */
/*  Route /api/chat                                                    */
/* ------------------------------------------------------------------ */

async function collectSSE(stream) {
  const reader = stream.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let full = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop();
    for (const line of lines) {
      const l = line.trim();
      if (!l.startsWith("data:")) continue;
      const s = l.slice(5).trim();
      if (!s || s === "[DONE]") continue;
      try {
        const o = JSON.parse(s);
        const c = o?.choices?.[0];
        const piece = c?.delta?.content || c?.text || (typeof o.response === "string" ? o.response : "");
        if (piece) full += piece;
      } catch (_) {}
    }
  }
  return full;
}

async function handleChat(request, env) {
  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.messages)) return json({ error: "Requête invalide." }, 400);

  const { messages, images } = cleanMessages(body.messages);
  if (!messages.length) return json({ error: "Message vide." }, 400);

  const system = buildSystem(body);
  const maxTokens = body.mode === "code" ? 12000 : body.voice ? 500 : 3000;

  let stream = null;
  let lastError = null;

  if (env.GEMINI_API_KEY) {
    try {
      stream = await geminiStream(env, system, messages, maxTokens);
    } catch (err) {
      lastError = err; // on tente Workers AI en secours
    }
  }
  if (!stream) {
    try {
      stream = await aiStream(env, system, messages, maxTokens);
    } catch (err) {
      const f = friendlyError(err || lastError);
      return json({ error: f.message }, f.status);
    }
  }

  if (body.stream === false) {
    const reply = (await collectSSE(stream)).trim();
    return json({ reply: reply || "Je n'ai pas pu générer de réponse. Réessayez.", images_received: images });
  }
  return new Response(stream, { status: 200, headers: sseHeaders(images) });
}

/* ------------------------------------------------------------------ */
/*  Route /api/image (studio photo)                                    */
/* ------------------------------------------------------------------ */

const KEEP =
  "Keep exactly the same person: same face, facial features, identity, skin tone, hair and body proportions. ";

function buildImagePrompt(action, text, hasImage) {
  const t = (text || "").trim();
  if (!hasImage) return (t || "A beautiful realistic image") + ". Photorealistic, high quality, natural light.";
  switch (action) {
    case "clothes":
      return `Edit this photo: change only the clothing of the person as follows: ${t || "a different elegant outfit"}. ${KEEP}Keep the same pose, background and lighting. Photorealistic.`;
    case "pose":
      return `Edit this photo: change the pose of the person as follows: ${t || "a natural different pose"}. ${KEEP}Keep the same clothing, background and lighting. Photorealistic.`;
    case "objects":
      return `Edit this photo: ${t || "add a small realistic accessory"}. ${KEEP}Change nothing else. Photorealistic.`;
    case "light":
      return `Edit this photo: change the lighting and/or background as follows: ${t || "warm golden light"}. ${KEEP}Keep the same clothing and pose. Photorealistic.`;
    case "enhance":
      return `Enhance this photo: increase sharpness, detail and overall quality, natural colors, reduce noise. ${KEEP}Do not change the composition. ${t}`.trim();
    case "montage":
    case "scene":
      return `Place the same person into this new setting (instruction written in French): "${t}". ${KEEP}Keep the same clothing unless stated. Realistic lighting and shadows matching the new environment, photorealistic, high quality.`;
    default:
      return `Edit this photo according to this instruction (written in French): "${t || "improve the photo"}". ${KEEP}Change only what is requested. Photorealistic.`;
  }
}

function clampSize(v, fallback) {
  let n = parseInt(v, 10);
  if (!Number.isFinite(n)) n = fallback;
  n = Math.max(256, Math.min(1024, n));
  return Math.round(n / 16) * 16;
}

async function handleImage(request, env) {
  const body = await request.json().catch(() => null);
  if (!body) return json({ error: "Requête invalide." }, 400);

  const action = (body.action || "free").toString();
  const text = (body.prompt || "").toString().trim().slice(0, 2000);
  const premium = env.PREMIUM === "1";
  const source = premium && isImageUrl(body.image_hd) ? body.image_hd : body.image;
  const hasImage = isImageUrl(source);

  if (!hasImage && !text) return json({ error: "Décrivez l'image à créer." }, 400);

  const prompt = buildImagePrompt(action, text, hasImage);
  const width = clampSize(body.width, 1024);
  const height = clampSize(body.height, 1024);

  const form = new FormData();
  form.append("prompt", prompt);
  form.append("width", String(width));
  form.append("height", String(height));
  if (hasImage) {
    const blob = dataUrlToBlob(source);
    if (blob) form.append("input_image_0", blob, "photo.jpg");
  }

  try {
    const formResponse = new Response(form);
    const result = await env.AI.run(env.IMAGE_MODEL || DEFAULT_IMAGE_MODEL, {
      multipart: { body: formResponse.body, contentType: formResponse.headers.get("content-type") },
    });

    let base64 = null;
    if (typeof result === "string") base64 = result;
    else if (typeof result?.image === "string") base64 = result.image;
    else if (result instanceof ReadableStream) {
      base64 = bytesToBase64(new Uint8Array(await new Response(result).arrayBuffer()));
    } else if (result instanceof ArrayBuffer) {
      base64 = bytesToBase64(new Uint8Array(result));
    }
    if (!base64) return json({ error: "Le modèle n'a pas renvoyé d'image." }, 502);

    const image = base64.startsWith("data:") ? base64 : "data:image/png;base64," + base64;
    return json({ image, edited: hasImage, prompt_used: prompt });
  } catch (err) {
    const f = friendlyError(err);
    return json({ error: f.message }, f.status);
  }
}

/* ------------------------------------------------------------------ */
/*  Point d'entrée                                                     */
/* ------------------------------------------------------------------ */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });

    try {
      if (path === "/api/health") {
        return json({
          ok: true,
          name: "FERIDE AI",
          version: "3.1",
          premium: env.PREMIUM === "1",
          chat: env.GEMINI_API_KEY ? "gemini+workers-ai" : "workers-ai",
        });
      }
      if (path === "/api/chat" && request.method === "POST") return await handleChat(request, env);
      if (path === "/api/image" && request.method === "POST") return await handleImage(request, env);
      if (path.startsWith("/api/")) return json({ error: "Route inconnue." }, 404);
    } catch (err) {
      const f = friendlyError(err);
      return json({ error: f.message }, f.status);
    }

    // Tout le reste : index.html, manifest, service worker, icônes (dossier public)
    return env.ASSETS.fetch(request);
  },
};
