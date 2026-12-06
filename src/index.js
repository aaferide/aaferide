// ============================================================
// FERIDE AI — Worker v5.0  (src/index.js)
// Chat + création d'images + modification de photos (Gemini)
// Routes : /api/health  /api/chat  /api/image  (le reste = fichiers du dossier public)
// Secret requis : GEMINI_API_KEY
// Réglages optionnels (Variables Cloudflare) : TEXT_MODEL, IMAGE_MODEL
// ============================================================

const VERSION = "5.0";
const DEFAULT_TEXT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_IMAGE_MODEL = "gemini-3.1-flash-image";
const API = "https://generativelanguage.googleapis.com/v1beta/models/";

const SYSTEM =
  "Tu es FERIDE AI, un assistant polyvalent et professionnel. " +
  "Réponds dans la langue de l'utilisateur (français par défaut). " +
  "Sois clair, précis et complet.";

// ---------- Détection de la demande (création / modification / chat) ----------
const RE_CREATE = /(cr[ée]+|g[ée]n[èe]re|dessine|fabrique|r[ée]alise|fais(-moi)?|produis|create|generate|draw|make)\b[^.!?\n]{0,60}\b(image|photo|illustration|affiche|logo|poster|dessin|paysage|visuel|banni[èe]re|flyer|portrait|fond d'[ée]cran|wallpaper|miniature|picture|maison|restaurant|plage)/i;
const RE_ANALYZE_START = /^\s*(analyse|analyser|d[ée]cris|d[ée]crire|que |qu'|quel|quelle|c'est|explique|lis\b|lire|traduis|r[ée]sume|combien|est-ce|what|describe|read|translate|who|identifie)/i;
const RE_EDIT = /(modifie|modifier|change|changer|chang[ée]e?s?\b|remplace|ajoute|enl[èe]ve|retire|supprime|efface|place[- ]moi|mets[- ]moi|mettre|transforme|am[ée]liore|retouche|embellis|rends|fais[- ]moi|appara[iî]t|habille|restaure|floute|fond|arri[èe]re-plan|d[ée]cor|plage|restaurant|v[êe]tement|costume|robe|chemise|luminosit|lumi[èe]re|qualit[ée]|edit|replace|remove|add\b|put me|place me|make me|turn)/i;

async function detectAction(env, message, hasImages) {
  if (!hasImages) return RE_CREATE.test(message) ? "create" : "chat";
  if (RE_ANALYZE_START.test(message)) return "chat";
  if (RE_EDIT.test(message)) return "edit";
  // Cas ambigu : on demande au modèle de décider
  try {
    const d = await gemini(env, env.TEXT_MODEL || DEFAULT_TEXT_MODEL, {
      contents: [{ role: "user", parts: [{ text:
        'Une photo est jointe. Classe cette demande. Réponds uniquement par JSON {"action":"chat"} ou {"action":"edit"}. ' +
        '"edit" = l\'utilisateur veut MODIFIER la photo (fond, vêtements, décor, qualité...). ' +
        '"chat" = il veut seulement une analyse, une description ou une réponse écrite.\nDemande : ' + message }] }],
      generationConfig: { responseMimeType: "application/json" },
    });
    const t = textOf(d);
    const a = JSON.parse(t).action;
    return a === "edit" ? "edit" : "chat";
  } catch (e) {
    return "chat";
  }
}

// ---------- Utilitaires ----------
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function parseDataUrl(u) {
  const m = /^data:([^;]+);base64,(.+)$/s.exec(u || "");
  return m ? { mime: m[1], data: m[2] } : null;
}

function getMessage(b) {
  for (const k of ["message", "text", "prompt", "content", "input", "query", "q", "msg"]) {
    if (typeof b[k] === "string" && b[k].trim()) return b[k].trim();
  }
  if (Array.isArray(b.messages)) {
    for (let i = b.messages.length - 1; i >= 0; i--) {
      const m = b.messages[i];
      if (m && m.role === "user" && typeof m.content === "string" && m.content.trim()) return m.content.trim();
    }
  }
  return "";
}

function getImages(b) {
  const list = Array.isArray(b.images) ? b.images.slice() : [];
  if (typeof b.image === "string" && !list.includes(b.image)) list.unshift(b.image);
  return list.map(parseDataUrl).filter(Boolean).slice(0, 4);
}

function getHistory(b) {
  const h = Array.isArray(b.history) ? b.history : [];
  return h
    .filter((x) => x && typeof x.content === "string" && x.content.trim() && (x.role === "user" || x.role === "assistant"))
    .slice(-20);
}

function textOf(d) {
  const c = d.candidates && d.candidates[0];
  const parts = (c && c.content && c.content.parts) || [];
  return parts.filter((p) => p.text).map((p) => p.text).join("\n").trim();
}

async function gemini(env, model, body) {
  const r = await fetch(API + model + ":generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify(body),
  });
  const raw = await r.text();
  let d = {};
  try { d = JSON.parse(raw); } catch (e) {}
  if (!r.ok) {
    const err = new Error((d.error && d.error.message) || "HTTP " + r.status);
    err.status = r.status;
    throw err;
  }
  return d;
}

function niceError(err, kind) {
  const m = String(err && err.message ? err.message : err);
  const s = err && err.status;
  if (s === 429 || /quota|RESOURCE_EXHAUSTED|billing/i.test(m)) {
    return kind === "image"
      ? "Google refuse la génération d'images avec ta clé (quota 0 ou facturation non activée). Active la facturation de ta clé Gemini dans Google AI Studio, puis réessaie."
      : "Quota Google dépassé pour ta clé Gemini. Vérifie ton forfait et ta facturation dans Google AI Studio.";
  }
  if (s === 404 || /not found|no longer available|not supported/i.test(m)) {
    return "Modèle Google introuvable ou retiré (" + m.slice(0, 120) + "). Change la variable TEXT_MODEL ou IMAGE_MODEL dans Cloudflare.";
  }
  if (s === 401 || s === 403 || /API key/i.test(m)) {
    return "Clé GEMINI_API_KEY invalide ou manquante dans les secrets Cloudflare.";
  }
  return m.slice(0, 300);
}

// ---------- Chat (texte + analyse d'images) ----------
async function chat(env, message, imgs, history) {
  const contents = history.map((h) => ({
    role: h.role === "assistant" ? "model" : "user",
    parts: [{ text: h.content }],
  }));
  const parts = [{ text: message || "Analyse cette image." }];
  imgs.forEach((i) => parts.push({ inlineData: { mimeType: i.mime, data: i.data } }));
  contents.push({ role: "user", parts });
  const d = await gemini(env, env.TEXT_MODEL || DEFAULT_TEXT_MODEL, {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents,
  });
  return textOf(d) || "Je n'ai pas pu générer de réponse. Réessaie.";
}

// ---------- Images : création et modification ----------
const EDIT_PROMPT = (r) =>
  'Edit the attached photo according to this request: "' + r + '".\n' +
  "STRICT RULES: keep the exact same person: same face, facial features, skin tone, hair, age and body proportions. " +
  "Never replace, rebuild or alter the face or the identity. Change ONLY what the request asks " +
  "(background, clothes, scene, objects, lighting, quality). Keep the pose natural and consistent with the new scene. " +
  "Photorealistic result, high resolution, natural colors and lighting, realistic skin, correct hands and fingers, " +
  "no distortions, no added text or watermark. Return the edited image.";

const CREATE_PROMPT = (r) =>
  'Create a high-quality, highly detailed, realistic image for this request: "' + r + '".\n' +
  "Natural colors, good lighting, correct anatomy (no deformed faces or hands), professional composition. " +
  "If it is a poster, logo or design, make it clean and professional, with legible text in the language of the request. " +
  "Return the image.";

async function makeImage(env, mode, request, imgs) {
  const model = env.IMAGE_MODEL || DEFAULT_IMAGE_MODEL;
  const parts = [{ text: mode === "edit" ? EDIT_PROMPT(request) : CREATE_PROMPT(request) }];
  imgs.forEach((i) => parts.push({ inlineData: { mimeType: i.mime, data: i.data } }));

  for (let attempt = 0; attempt < 2; attempt++) {
    const d = await gemini(env, model, {
      contents: [{ role: "user", parts }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
    });
    const c = d.candidates && d.candidates[0];
    const ps = (c && c.content && c.content.parts) || [];
    const im = ps.find((p) => p.inlineData || p.inline_data);
    if (im) {
      const x = im.inlineData || im.inline_data;
      return "data:" + (x.mimeType || x.mime_type || "image/png") + ";base64," + x.data;
    }
    if (attempt === 0) {
      parts[0].text += "\n\nIMPORTANT: reply with the generated IMAGE, not only text.";
    } else {
      const why = (d.promptFeedback && d.promptFeedback.blockReason) || (c && c.finishReason) || "";
      const t = textOf(d).slice(0, 200);
      throw new Error("Aucune image reçue" + (why ? " (" + why + ")" : "") + (t ? " : " + t : ""));
    }
  }
}

// ---------- Traitement d'une demande ----------
async function handleApi(request, env, path) {
  let b;
  try { b = await request.json(); } catch (e) { return json({ error: "Requête invalide" }, 400); }
  if (!env.GEMINI_API_KEY) return json({ error: "Secret GEMINI_API_KEY manquant dans Cloudflare." }, 500);

  const message = getMessage(b);
  const imgs = getImages(b);
  const history = getHistory(b);
  if (!message && !imgs.length) return json({ error: "Message vide" }, 400);

  let action;
  if (path === "/api/image") action = imgs.length ? "edit" : "create";
  else action = await detectAction(env, message, imgs.length > 0);

  try {
    if (action === "create" || action === "edit") {
      if (action === "edit" && !imgs.length) action = "create";
      const image = await makeImage(env, action, message || "Améliore cette photo", imgs);
      return json({
        action,
        image,
        reply: action === "edit" ? "Voici ta photo modifiée." : "Voici ton image.",
      });
    }
    const reply = await chat(env, message, imgs, history);
    return json({ action: "chat", reply });
  } catch (err) {
    return json({ error: niceError(err, action === "chat" ? "text" : "image") }, 502);
  }
}

// ---------- Point d'entrée ----------
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;

    if (p === "/api/health" || p === "/api/hello") {
      return json({
        ok: true,
        version: VERSION,
        textModel: env.TEXT_MODEL || DEFAULT_TEXT_MODEL,
        imageModel: env.IMAGE_MODEL || DEFAULT_IMAGE_MODEL,
        geminiKey: !!env.GEMINI_API_KEY,
      });
    }
    if (p === "/api/chat" || p === "/api/image") {
      if (request.method !== "POST") return json({ error: "Utilise POST" }, 405);
      return handleApi(request, env, p);
    }
    if (p.startsWith("/api/")) return json({ error: "Route inconnue" }, 404);

    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("FERIDE AI Worker v" + VERSION, { status: 200 });
  },
};
