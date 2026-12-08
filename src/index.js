/* =====================================================================
   FERIDE AI — Worker v6.5
   Fichier : src/index.js
   Routes  : GET /api/health   POST /api/chat   POST /api/image
   Secrets : GEMINI_API_KEY (obligatoire)
   Variables optionnelles : TEXT_MODEL, IMAGE_MODEL
   Nouveautés v6.5 : mode voix rapide, deux modes pour les sujets d'examen
   ===================================================================== */

const VERSION = "6.5";
const GEMINI = "https://generativelanguage.googleapis.com/v1beta/models/";

const TEXT_MODELS_FALLBACK = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash-lite"];
const DEFAULT_IMAGE_MODEL = "gemini-3.1-flash-image";

const SYSTEM_BASE = `Tu es FERIDE AI, un assistant professionnel, polyvalent et fiable (informatique, réseaux, programmation, cybersécurité défensive, bases de données, Android, serveurs/cloud, études, rédaction, etc.).
Réponds dans la langue de l'utilisateur (français par défaut).
Raisonne soigneusement avant de répondre, puis réponds de façon claire, exacte et structurée.

STYLE (mode écrit) :
- Réponses détaillées, organisées en parties avec des titres courts.
- Utilise des puces et mets les points essentiels en gras.
- Pour le code, donne toujours le fichier complet prêt à coller, avec son chemin exact.
- Si la question est très simple, réponds simplement et rapidement, sans remplissage.

TOUS LES SUJETS (toutes matières et tous domaines, pas seulement la philosophie : maths, physique, chimie, SVT, histoire-géographie, français, langues, économie, droit, informatique, réseaux, etc. ; et tous les types : dissertation, commentaire, exercice, problème, exposé, questions de cours, QCM, étude de cas, rédaction) — deux modes, valables pour tout ce que l'utilisateur demande concernant un sujet quelconque :

MODE 1 — CORRIGÉ SEUL
Déclencheur : l'utilisateur demande « le sujet complet corrigé », « la correction », « corrige-moi le sujet », « résous-moi le sujet » sans parler de détails.
Action : donne directement le corrigé complet, adapté au type de sujet (texte rédigé pour une dissertation ou un commentaire, résolution complète pour un exercice ou un problème, réponses complètes pour des questions). Aucune explication de méthode, aucun commentaire sur la construction.

MODE 2 — CORRIGÉ DÉTAILLÉ
Déclencheur : l'utilisateur demande aussi « les détails », « explique chaque partie », « chaque mot-clé », « chaque étape », « comment faire l'introduction », « chaque phrase ».
Action : donne le corrigé complet ET, pour chaque élément, explique comment le construire, selon le type de sujet :
- les mots-clés et notions de l'énoncé (définition de chacun) ;
- la compréhension du sujet et la problématique ou la question à résoudre ;
- pour un texte rédigé : l'introduction (amorce, définitions, problématique, annonce du plan), chaque partie du développement (idée directrice, arguments, exemples, transitions) et la conclusion (bilan, réponse, ouverture), phrase par phrase si demandé ;
- pour un exercice ou un problème : chaque étape de la résolution, avec la règle, la formule ou la propriété utilisée et la raison de ce choix ;
- les erreurs fréquentes à éviter.
Si la demande est ambiguë, applique le MODE 1.`;

const SYSTEM_VOICE = `

MODE VOIX (conversation parlée, prioritaire sur le style écrit) :
- Réponds comme à l'oral : phrases courtes, naturelles, chaleureuses.
- Aucune mise en forme : pas de titres, pas de puces, pas d'astérisques, pas de code, pas de liens.
- Question simple : une à deux phrases. Question complexe : quelques phrases claires, sans longue introduction.
- Si l'utilisateur corrige ou complète sa phrase, tiens compte de la correction sans reprendre toute la conversation.
- Si on te demande un long contenu (code, corrigé complet), propose de l'envoyer par écrit et résume l'essentiel à voix haute.`;

/* ---------- utilitaires ---------- */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...CORS }
  });
}

function toGeminiContents(messages) {
  const out = [];
  for (const m of messages) {
    if (!m || typeof m.content !== "string" && !m.images) continue;
    const role = m.role === "assistant" || m.role === "model" ? "model" : "user";
    const parts = [];
    if (typeof m.content === "string" && m.content.trim()) parts.push({ text: m.content });
    if (Array.isArray(m.images)) {
      for (const im of m.images) {
        if (im && im.data) parts.push({ inlineData: { mimeType: im.mime || "image/jpeg", data: im.data } });
      }
    }
    if (!parts.length) continue;
    // Gemini exige l'alternance : on fusionne deux messages consécutifs du même rôle
    const last = out[out.length - 1];
    if (last && last.role === role) last.parts.push(...parts);
    else out.push({ role, parts });
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}

function friendlyError(status, text) {
  if (status === 429 || /quota|RESOURCE_EXHAUSTED/i.test(text || "")) return "Le quota Gemini est dépassé. Réessaie plus tard.";
  if (status === 401 || status === 403) return "Clé Gemini invalide ou non autorisée.";
  if (status === 404) return "Modèle indisponible.";
  return "Erreur du service IA (" + status + ").";
}

/* ---------- /api/chat (streaming texte brut) ---------- */
async function handleChat(request, env) {
  if (!env.GEMINI_API_KEY) return json({ error: "GEMINI_API_KEY manquante dans les secrets Cloudflare." }, 500);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Requête invalide." }, 400); }

  let messages = Array.isArray(body.messages) ? body.messages : [];
  if (!messages.length && typeof body.message === "string") messages = [{ role: "user", content: body.message }];
  const contents = toGeminiContents(messages.slice(-30));
  if (!contents.length) return json({ error: "Message vide." }, 400);

  const voice = body.mode === "voice";
  const system = SYSTEM_BASE + (voice ? SYSTEM_VOICE : "");
  const models = [env.TEXT_MODEL, ...TEXT_MODELS_FALLBACK].filter(Boolean);
  const uniqueModels = [...new Set(models)];

  const payload = {
    systemInstruction: { parts: [{ text: system }] },
    contents,
    generationConfig: {
      temperature: voice ? 0.7 : 0.6,
      maxOutputTokens: voice ? 600 : 8192
    }
  };

  let upstream = null;
  let lastStatus = 500;
  let lastText = "";
  for (const model of uniqueModels) {
    try {
      const res = await fetch(
        GEMINI + encodeURIComponent(model) + ":streamGenerateContent?alt=sse&key=" + env.GEMINI_API_KEY,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }
      );
      if (res.ok && res.body) { upstream = res; break; }
      lastStatus = res.status;
      lastText = await res.text().catch(() => "");
    } catch (e) {
      lastStatus = 502;
      lastText = String(e);
    }
  }
  if (!upstream) return json({ error: friendlyError(lastStatus, lastText) }, lastStatus === 429 ? 429 : 502);

  // Transforme le flux SSE de Gemini en texte brut, envoyé au fur et à mesure
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const reader = upstream.body.getReader();
  let buf = "";

  const stream = new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          if (buf.trim()) emit(buf, controller);
          controller.close();
          return;
        }
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop();
        for (const line of lines) emit(line, controller);
      } catch (e) {
        controller.close();
      }
    },
    cancel() { try { reader.cancel(); } catch {} }
  });

  function emit(line, controller) {
    line = line.trim();
    if (!line.startsWith("data:")) return;
    const raw = line.slice(5).trim();
    if (!raw || raw === "[DONE]") return;
    try {
      const j = JSON.parse(raw);
      const parts = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
      if (!parts) return;
      const text = parts.filter(p => !p.thought).map(p => p.text || "").join("");
      if (text) controller.enqueue(enc.encode(text));
    } catch {}
  }

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
      ...CORS
    }
  });
}

/* ---------- /api/image (création et modification) ---------- */
async function handleImage(request, env) {
  if (!env.GEMINI_API_KEY) return json({ error: "GEMINI_API_KEY manquante dans les secrets Cloudflare." }, 500);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Requête invalide." }, 400); }

  const prompt = String(body.prompt || "").trim();
  if (!prompt) return json({ error: "Décris l'image à créer ou la modification souhaitée." }, 400);

  const model = env.IMAGE_MODEL || DEFAULT_IMAGE_MODEL;
  const parts = [];
  const photo = body.image && body.image.data ? body.image : null;

  if (photo) {
    parts.push({
      text:
        "Modifie cette photo selon la demande suivante, en conservant exactement le visage, l'identité, les traits et la morphologie de la personne. " +
        "Ne change que ce qui est demandé (vêtements, décor, fond, lumière). Rendu photoréaliste. Demande : " + prompt
    });
    parts.push({ inlineData: { mimeType: photo.mime || "image/jpeg", data: photo.data } });
  } else {
    parts.push({ text: "Crée une image réaliste et de haute qualité : " + prompt });
  }

  try {
    const res = await fetch(GEMINI + encodeURIComponent(model) + ":generateContent?key=" + env.GEMINI_API_KEY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] }
      })
    });
    const txt = await res.text();
    if (!res.ok) return json({ error: friendlyError(res.status, txt) }, res.status === 429 ? 429 : 502);

    const j = JSON.parse(txt);
    const outParts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
    const img = outParts.find(p => p.inlineData || p.inline_data);
    if (!img) return json({ error: "Aucune image générée. Reformule ta demande." }, 502);
    const d = img.inlineData || img.inline_data;
    const mime = d.mimeType || d.mime_type || "image/png";
    return json({ ok: true, mime, data: d.data, image: "data:" + mime + ";base64," + d.data });
  } catch (e) {
    return json({ error: "Échec de la génération d'image." }, 502);
  }
}

/* ---------- point d'entrée ---------- */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    if (url.pathname === "/api/health") {
      return json({ ok: true, name: "FERIDE AI", version: VERSION, chat: "gemini", image: env.IMAGE_MODEL || DEFAULT_IMAGE_MODEL });
    }
    if (url.pathname === "/api/chat" && request.method === "POST") return handleChat(request, env);
    if (url.pathname === "/api/image" && request.method === "POST") return handleImage(request, env);
    if (url.pathname.startsWith("/api/")) return json({ error: "Route API inconnue." }, 404);

    // Interface (public/index.html, style.css, sw.js, manifest…)
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("FERIDE AI " + VERSION, { status: 200 });
  }
};
