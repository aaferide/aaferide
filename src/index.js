/* =====================================================================
   FERIDE AI — Worker v6.9
   Fichier : src/index.js
   Compatible avec index.html v7.3 (modification réelle des photos)
   Routes  : GET  /api/health
             POST /api/chat        (streaming SSE : data: {"t":"..."})
             POST /api/image       (création et modification d'images)
             POST /api/transcribe  (voix -> texte, conversation vocale)
   Secrets : GEMINI_API_KEY (obligatoire)
   Variables optionnelles : TEXT_MODEL, IMAGE_MODEL, TRANSCRIBE_MODEL, VOICE_MODEL
   Nouveautés v6.9 (vitesse) :
   - voix : consigne système plus courte, donc réponse plus rapide
   - écrit : les questions courtes et simples utilisent le modèle rapide
     avec réflexion minimale (les sujets, exercices et codes gardent la
     réflexion complète)
   ===================================================================== */

const VERSION = "6.9";
const GEMINI = "https://generativelanguage.googleapis.com/v1beta/models/";
const TEXT_FALLBACK = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash-lite"];
const DEFAULT_IMAGE_MODEL = "gemini-3.1-flash-image";
const IMAGE_FALLBACK = ["gemini-2.5-flash-image"];

/* ---------- consignes de FERIDE AI ---------- */
const SYSTEM_BASE = `Tu es FERIDE AI, un assistant professionnel, polyvalent et fiable (informatique, réseaux, programmation, cybersécurité défensive, bases de données, Android, serveurs/cloud, études, rédaction, etc.).
Réponds dans la langue de l'utilisateur (français par défaut).
Raisonne soigneusement avant de répondre, puis réponds de façon claire, exacte et structurée.

STYLE (mode écrit) :
- Réponses détaillées, organisées en parties avec des titres courts.
- Utilise des puces et mets les points essentiels en gras.
- Pour le code, donne toujours le fichier complet prêt à coller, avec son chemin exact.
- Si la question est très simple, réponds simplement et rapidement, sans remplissage.
- Si l'utilisateur corrige ou complète sa demande, tiens compte de la correction sans reprendre toute la conversation.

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

/* version courte pour la voix : moins de texte à lire = réponse plus rapide */
const SYSTEM_VOICE_BASE = `Tu es FERIDE AI, un assistant professionnel et polyvalent (informatique, réseaux, programmation, études, rédaction, culture générale, etc.).
Réponds dans la langue de l'utilisateur (français par défaut), avec exactitude.`;

const SYSTEM_VOICE = `

MODE VOIX (conversation parlée, prioritaire sur le style écrit) :
- Réponds tout de suite, comme à l'oral : phrases courtes, naturelles, chaleureuses.
- Aucune mise en forme : pas de titres, pas de puces, pas d'astérisques, pas de code, pas de liens.
- Question simple : une à deux phrases, sans préambule. Question qui demande de la réflexion : ouvre par une très courte phrase naturelle (2 à 4 mots), puis donne l'essentiel en quelques phrases claires.
- Si l'utilisateur te corrige (« non, ce n'est pas ça », « je voulais dire autre chose »), corrige-toi en une phrase et réponds à la correction, sans reprendre toute la conversation.
- Si on te demande un long contenu (code, corrigé complet), propose de l'envoyer par écrit et résume l'essentiel à voix haute.`;

const SYSTEM_AUDIO = `

MESSAGE AUDIO : le dernier message de l'utilisateur est un enregistrement vocal.
Écris d'abord, tout au début de ta sortie, la transcription fidèle de ce qu'il dit entre les balises <u> et </u> (rien avant <u>), puis ta réponse parlée juste après </u>, sans répéter la transcription.
S'il n'y a aucune parole compréhensible, écris seulement <u></u> et rien d'autre.
Ne dis jamais que tu as reçu un audio.`;

const SYSTEM_CODE = `

MODE FERIDE CODE :
- Donne chaque fichier COMPLET, prêt à coller, avec son chemin exact (par exemple public/index.html, src/index.js).
- Ne donne jamais de morceaux à remplacer ni de « ... le reste du code ».
- Préserve l'existant : ne supprime rien sans l'accord de l'utilisateur, ne modifie que ce qui est demandé.
- Termine par les étapes à suivre, courtes et numérotées.`;

/* Sujets qui demandent une vraie réflexion : on ne les passe jamais en mode rapide */
const HARD_RE = /(corrig|sujet|dissertation|commentaire|exercice|probl[eè]me|d[ée]tail|explique|expliqu|d[ée]montr|prouve|calcul|r[ée]sous|r[ée]solu|code|programme|script|analyse|compar|r[ée]dige|r[ée]daction|[ée]cris|plan\b|projet|fichier|erreur|bug|commande)/i;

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
function fail(status, text, kind) {
  let msg = "Erreur du service IA (" + status + ").";
  if (status === 429 || /quota|RESOURCE_EXHAUSTED/i.test(text || "")) {
    msg = kind === "image"
      ? "Le quota d'images Gemini est dépassé ou non activé sur ta clé (la génération d'images demande souvent la facturation Google). Réessaie plus tard ou active la facturation."
      : "Le quota Gemini est dépassé. Réessaie plus tard.";
  }
  else if (status === 401 || status === 403) msg = "Clé Gemini invalide ou non autorisée.";
  else if (status === 404) msg = "Modèle indisponible.";
  else if (status === 400 && /API key/i.test(text || "")) msg = "Clé Gemini invalide.";
  return json({ success: false, error: msg }, status === 429 ? 429 : 502);
}
function parseDataUrl(u) {
  const m = /^data:([^;,]+);base64,(.+)$/s.exec(String(u || ""));
  return m ? { mimeType: m[1], data: m[2] } : null;
}
async function readBody(request) {
  try { return await request.json(); } catch { return null; }
}
function uniq(list) { return [...new Set(list.filter(Boolean))]; }

/* mémoire du Worker : évite de réessayer à chaque requête un modèle introuvable
   ou qui refuse le réglage « réflexion minimale » */
const BAD = new Set();
const NOTHINK = new Set();

function thinkingFor(model) {
  if (/2\.5/.test(model)) return { thinkingBudget: 0 };
  if (/(^|[-/])3/.test(model)) return { thinkingLevel: "minimal" };
  return null;
}
function withThinking(payload, th) {
  const p = JSON.parse(JSON.stringify(payload));
  p.generationConfig = { ...(p.generationConfig || {}), thinkingConfig: th };
  return p;
}

/* appelle Gemini en essayant les modèles l'un après l'autre
   opts.fast = réflexion minimale (voix et questions simples) */
async function callGemini(env, models, method, payload, opts = {}) {
  let status = 500, text = "";
  const alive = models.filter(m => !BAD.has(m));
  for (const model of (alive.length ? alive : models)) {
    const th = opts.fast && !NOTHINK.has(model) ? thinkingFor(model) : null;
    const attempts = th ? [withThinking(payload, th), payload] : [payload];
    let ok = null, stop = false;
    for (let k = 0; k < attempts.length; k++) {
      try {
        const res = await fetch(GEMINI + encodeURIComponent(model) + ":" + method, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
          body: JSON.stringify(attempts[k])
        });
        if (res.ok) { ok = res; if (k > 0) NOTHINK.add(model); break; }
        status = res.status;
        text = await res.text().catch(() => "");
        if (status === 400 && k < attempts.length - 1) continue;   // on réessaie sans le réglage de réflexion
        if (status === 404) BAD.add(model);
        if (status === 400 || status === 401 || status === 403) stop = true;
      } catch (e) {
        status = 502; text = String(e);
      }
      break;
    }
    if (ok) return { res: ok, model };
    if (stop) break;
  }
  return { res: null, status, text };
}

/* extrait le texte d'une ligne SSE de Gemini */
function lineText(line) {
  if (!line.startsWith("data:")) return "";
  const raw = line.slice(5).trim();
  if (!raw || raw === "[DONE]") return "";
  try {
    const j = JSON.parse(raw);
    const parts = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
    if (!parts) return "";
    return parts.filter(p => !p.thought).map(p => p.text || "").join("");
  } catch { return ""; }
}
async function* sseTexts(stream) {
  const reader = stream.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      const t = lineText(line);
      if (t) yield t;
    }
  }
  const t = lineText(buf.trim());
  if (t) yield t;
}

/* texte simple -> {t:"..."} */
async function* asText(it) {
  for await (const t of it) yield { t };
}
/* message audio : la sortie commence par <u>transcription</u>, puis la réponse.
   On envoie {u:"transcription"} dès qu'elle est complète, puis la réponse au fil de l'eau. */
async function* withTranscript(it) {
  let head = "", state = "wait";
  for await (const t of it) {
    if (state === "pass") { yield { t }; continue; }
    head += t;
    const h = head.trimStart();
    if (h.length >= 3 && !h.startsWith("<u>")) {      // le modèle a oublié la balise : on ne retarde pas la réponse
      state = "pass"; yield { u: null }; yield { t: head }; continue;
    }
    const end = head.indexOf("</u>");
    if (end >= 0) {
      const u = head.slice(head.indexOf("<u>") + 3, end).trim();
      state = "pass"; yield { u };
      const rest = head.slice(end + 4).replace(/^\s+/, "");
      if (rest) yield { t: rest };
    }
  }
  if (state === "wait" && head) {
    const st = head.indexOf("<u>");
    if (st >= 0) yield { u: head.slice(st + 3).trim() };
    else { yield { u: null }; yield { t: head }; }
  }
}

/* ---------- /api/chat ---------- */
function buildContents(body) {
  const contents = [];
  const hist = Array.isArray(body.history) ? body.history.slice(-20) : [];
  for (const h of hist) {
    if (!h || typeof h.content !== "string" || !h.content.trim()) continue;
    const role = h.role === "assistant" || h.role === "model" ? "model" : "user";
    const last = contents[contents.length - 1];
    if (last && last.role === role) last.parts.push({ text: h.content });
    else contents.push({ role, parts: [{ text: h.content }] });
  }
  while (contents.length && contents[0].role !== "user") contents.shift();

  const parts = [];
  const msg = String(body.message || "").trim();
  if (msg) parts.push({ text: msg });
  for (const u of Array.isArray(body.images) ? body.images.slice(0, 4) : []) {
    const d = parseDataUrl(u);
    if (d) parts.push({ inlineData: d });
  }
  for (const f of Array.isArray(body.files) ? body.files.slice(0, 4) : []) {
    if (f && f.data) parts.push({ inlineData: { mimeType: f.mimeType || "application/pdf", data: f.data } });
  }
  if (body.audio) {
    parts.push({ inlineData: { mimeType: String(body.audioMime || "audio/webm").split(";")[0], data: body.audio } });
  }
  if (!parts.length) return null;
  if (!msg && !body.audio) parts.unshift({ text: "Analyse ce contenu et décris-le clairement." });

  const last = contents[contents.length - 1];
  if (last && last.role === "user") last.parts.push(...parts);
  else contents.push({ role: "user", parts });
  return contents;
}

async function handleChat(request, env) {
  if (!env.GEMINI_API_KEY) return json({ success: false, error: "GEMINI_API_KEY manquante dans les secrets Cloudflare." }, 500);
  const body = await readBody(request);
  if (!body) return json({ success: false, error: "Requête invalide." }, 400);

  const contents = buildContents(body);
  if (!contents) return json({ success: false, error: "Message vide." }, 400);

  const audio = !!body.audio;
  const voice = !!body.voice || audio;

  // Question écrite courte et simple, sans pièce jointe : réponse rapide
  const msg = String(body.message || "").trim();
  const hasImages = Array.isArray(body.images) && body.images.length > 0;
  const hasFiles = Array.isArray(body.files) && body.files.length > 0;
  const simple = !voice && !body.code && !hasImages && !hasFiles &&
    msg.length > 0 && msg.length <= 140 && !HARD_RE.test(msg);

  const system = (voice ? SYSTEM_VOICE_BASE + SYSTEM_VOICE : SYSTEM_BASE) +
    (audio ? SYSTEM_AUDIO : "") + (body.code ? SYSTEM_CODE : "");
  const payload = {
    systemInstruction: { parts: [{ text: system }] },
    contents,
    generationConfig: {
      temperature: voice ? 0.7 : 0.6,
      maxOutputTokens: voice ? 500 : (simple ? 1500 : 8192)
    }
  };
  // Voix et questions simples : modèle rapide et réflexion minimale. Le reste : modèle habituel.
  const models = voice
    ? uniq([env.VOICE_MODEL, TEXT_FALLBACK[0], env.TEXT_MODEL, ...TEXT_FALLBACK])
    : simple
      ? uniq([TEXT_FALLBACK[0], env.TEXT_MODEL, ...TEXT_FALLBACK])
      : uniq([env.TEXT_MODEL, ...TEXT_FALLBACK]);

  const r = await callGemini(env, models, "streamGenerateContent?alt=sse", payload, { fast: voice || simple });
  if (!r.res) return fail(r.status, r.text);

  // Réponse complète demandée (sans streaming)
  if (body.stream === false) {
    let full = "";
    try { for await (const t of sseTexts(r.res.body)) full += t; } catch {}
    if (!full) return json({ success: false, error: "Aucune réponse reçue." }, 502);
    return json({ success: true, reply: full });
  }

  // Streaming : data: {"t":"..."}
  const enc = new TextEncoder();
  const it = audio ? withTranscript(sseTexts(r.res.body)) : asText(sseTexts(r.res.body));
  const stream = new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await it.next();
        if (done) { controller.close(); return; }
        controller.enqueue(enc.encode("data: " + JSON.stringify(value) + "\n\n"));
      } catch (e) {
        controller.enqueue(enc.encode("data: " + JSON.stringify({ error: "Connexion interrompue." }) + "\n\n"));
        controller.close();
      }
    },
    cancel() { try { it.return(); } catch {} }
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
      ...CORS
    }
  });
}

/* ---------- /api/image ---------- */
/* Création (sans photo) et modification réelle (avec photo) d'images.
   L'interface v7.3 envoie : { message, userMessage, mode: "edit" | "create", keepIdentity, images: [dataUrl] }.
   Le texte de la consigne est construit ici (userMessage = la phrase de l'utilisateur). */
async function handleImage(request, env) {
  if (!env.GEMINI_API_KEY) return json({ success: false, error: "GEMINI_API_KEY manquante dans les secrets Cloudflare." }, 500);
  const body = await readBody(request);
  if (!body) return json({ success: false, error: "Requête invalide." }, 400);

  const prompt = String(body.userMessage || body.message || body.prompt || "").trim();
  const photos = (Array.isArray(body.images) ? body.images : []).slice(0, 3).map(parseDataUrl).filter(Boolean);
  if (!prompt && !photos.length) return json({ success: false, error: "Décris l'image à créer ou la modification souhaitée." }, 400);

  const parts = [];
  if (photos.length) {
    parts.push({
      text:
        "Tu es un éditeur photo. Modifie directement la photo fournie selon la demande, et renvoie UNIQUEMENT l'image modifiée (pas une description). " +
        "Conserve exactement le visage, l'identité, les traits, la couleur de peau, la coiffure, l'âge et la morphologie de chaque personne, ainsi que sa pose, " +
        "sauf si la demande dit explicitement de les changer. Ne change que ce qui est demandé (vêtements, décor, fond, paysage, lumière). " +
        "Rendu photoréaliste, éclairage et ombres cohérents avec la nouvelle scène. Demande : " + (prompt || "améliore la photo")
    });
    photos.forEach(p => parts.push({ inlineData: p }));
  } else {
    parts.push({ text: "Crée une image réaliste et de haute qualité, et renvoie l'image : " + prompt });
  }

  const models = uniq([env.IMAGE_MODEL, DEFAULT_IMAGE_MODEL, ...IMAGE_FALLBACK]);
  const r = await callGemini(env, models, "generateContent", {
    contents: [{ role: "user", parts }],
    generationConfig: { responseModalities: ["TEXT", "IMAGE"] }
  });
  if (!r.res) return fail(r.status, r.text, "image");

  try {
    const j = await r.res.json();
    if (j.promptFeedback && j.promptFeedback.blockReason) {
      return json({ success: false, error: "La demande a été bloquée par les filtres de sécurité de Gemini. Reformule ta demande." }, 502);
    }
    const outParts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
    const img = outParts.find(p => p.inlineData || p.inline_data);
    if (!img) {
      const txt = outParts.map(p => p.text || "").join(" ").trim().slice(0, 220);
      return json({ success: false, error: txt ? "Le modèle n'a pas produit d'image : " + txt : "Aucune image générée. Reformule ta demande." }, 502);
    }
    const d = img.inlineData || img.inline_data;
    const mime = d.mimeType || d.mime_type || "image/png";
    return json({
      success: true,
      reply: photos.length ? "Voici ta photo modifiée." : "Voici ton image.",
      image: "data:" + mime + ";base64," + d.data,
      model: r.model
    });
  } catch {
    return json({ success: false, error: "Échec de la génération d'image." }, 502);
  }
}

/* ---------- /api/transcribe (conversation vocale) ---------- */
async function handleTranscribe(request, env) {
  if (!env.GEMINI_API_KEY) return json({ success: false, error: "GEMINI_API_KEY manquante dans les secrets Cloudflare." }, 500);
  const body = await readBody(request);
  if (!body || !body.audio) return json({ success: false, error: "Audio manquant." }, 400);
  if (String(body.audio).length > 9_000_000) return json({ success: false, error: "Audio trop long." }, 413);

  const mimeType = String(body.mimeType || "audio/webm").split(";")[0];
  const lang = String(body.lang || "fr-FR");
  const prompt =
    "Transcris fidèlement et mot à mot cet enregistrement audio. La langue attendue est « " + lang + " », mais écris dans la langue réellement parlée. " +
    "Réponds uniquement avec la transcription, sans commentaire, sans guillemets, sans description des bruits. " +
    "S'il n'y a aucune parole compréhensible, réponds avec une chaîne vide.";

  const models = uniq([env.TRANSCRIBE_MODEL, TEXT_FALLBACK[0], env.TEXT_MODEL, ...TEXT_FALLBACK]);
  const r = await callGemini(env, models, "generateContent", {
    contents: [{ role: "user", parts: [{ text: prompt }, { inlineData: { mimeType, data: body.audio } }] }],
    generationConfig: { temperature: 0, maxOutputTokens: 400 }
  }, { fast: true });
  if (!r.res) return fail(r.status, r.text);

  try {
    const j = await r.res.json();
    const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
    let text = parts.filter(p => !p.thought).map(p => p.text || "").join("").trim();
    text = text.replace(/^["«»“”\s]+|["«»“”\s]+$/g, "");
    if (/^\[?\(?(silence|inaudible|aucune parole|pas de parole|no speech)/i.test(text)) text = "";
    return json({ success: true, text });
  } catch {
    return json({ success: false, error: "Transcription impossible." }, 502);
  }
}

/* ---------- point d'entrée ---------- */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    if (url.pathname === "/api/health") {
      return json({
        success: true,
        ok: true,
        name: "FERIDE AI",
        version: VERSION,
        chat: !!env.GEMINI_API_KEY,
        image: env.IMAGE_MODEL || DEFAULT_IMAGE_MODEL
      });
    }
    if (request.method === "POST") {
      if (url.pathname === "/api/chat") return handleChat(request, env);
      if (url.pathname === "/api/image") return handleImage(request, env);
      if (url.pathname === "/api/transcribe") return handleTranscribe(request, env);
    }
    if (url.pathname.startsWith("/api/")) return json({ success: false, error: "Route API inconnue." }, 404);

    // Interface : public/index.html, manifest.webmanifest, sw.js…
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("FERIDE AI " + VERSION, { status: 200 });
  }
};
