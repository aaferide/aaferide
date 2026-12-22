/* =====================================================================
   FERIDE AI — Serveur (Cloudflare Worker) v7.8
   Fichier : src/index.js
   Nécessite : src/feride-think.js (moteur de réflexion)
   Routes : /api/health  /api/chat  /api/image  /api/transcribe  /api/metrics
   Secrets Cloudflare : GEMINI_API_KEY (obligatoire), ADMIN_TOKEN (pour /api/metrics)
   Variables facultatives : TEXT_MODEL, TEXT_MODEL_FALLBACK, IMAGE_MODEL, IMAGE_MODEL_FALLBACK,
                            MODEL_FAST, MODEL_MID, MODEL_STRONG, MODEL_DEEP
   v7.8 : météo internationale en direct (Open-Meteo, usage non commercial sans clé) ;
          réponses vocales plus courtes ; message clair pour la modification d'images
   ===================================================================== */
import { LEVELS, classify, pickModel, startTimer, mark, record, timingHeader, handleMetrics } from "./feride-think.js";

const VERSION = "7.8";
const DEFAULT_TEXT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_IMAGE_MODEL = "gemini-3.1-flash-image";
const GEM = "https://generativelanguage.googleapis.com/v1beta/models/";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};

const json = (obj, status, extra) => new Response(JSON.stringify(obj), {
  status: status || 200,
  headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, CORS, extra || {})
});
const uniq = a => Array.from(new Set(a.filter(Boolean)));

function parseDataUrl(u) {
  const m = /^data:([^;,]+);base64,([\s\S]+)$/.exec(String(u || ""));
  return m ? { mimeType: m[1], data: m[2] } : null;
}

function friendly(status, body) {
  const t = String(body || "").toLowerCase();
  if (status === 429 || t.includes("quota") || t.includes("resource_exhausted")) return "Le quota Gemini est dépassé. Réessaie plus tard.";
  if (status === 401 || status === 403 || t.includes("api key")) return "La clé Gemini est refusée ou invalide.";
  if (status === 404 || t.includes("no longer available") || t.includes("not found")) return "Le modèle Gemini demandé n’est pas disponible.";
  if (status >= 500) return "Le service Gemini est momentanément indisponible.";
  return "Erreur du service IA (HTTP " + status + ").";
}

/* ---------- Météo en direct (Open-Meteo) ---------- */
const WEATHER_TOOL = [{ functionDeclarations: [{
  name: "get_weather",
  description: "Météo actuelle et prévisions sur 3 jours pour une ville du monde. À utiliser pour toute question sur la météo, la température, la pluie ou le vent.",
  parameters: {
    type: "OBJECT",
    properties: {
      city: { type: "STRING", description: "Nom de la ville seule, ex. Moroni" },
      country: { type: "STRING", description: "Code pays à 2 lettres si connu, ex. KM, FR" }
    },
    required: ["city"]
  }
}] }];

async function getWeather(args, signal) {
  const city = String((args && args.city) || "").trim().slice(0, 100);
  if (!city) return { error: "Ville manquante. Demande à l'utilisateur quelle ville." };
  const limit = AbortSignal.timeout(6000);
  const sig = signal ? AbortSignal.any([signal, limit]) : limit;
  try {
    let geoUrl = "https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=" + encodeURIComponent(city);
    const cc = String((args && args.country) || "").trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(cc)) geoUrl += "&countryCode=" + cc;
    const g = await fetch(geoUrl, { signal: sig });
    if (!g.ok) return { error: "Service météo indisponible (HTTP " + g.status + ")." };
    const place = ((await g.json()).results || [])[0];
    if (!place) return { error: "Ville introuvable : " + city };
    const f = await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + place.latitude + "&longitude=" + place.longitude +
      "&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
      "&timezone=auto&forecast_days=3", { signal: sig });
    if (!f.ok) return { error: "Service météo indisponible (HTTP " + f.status + ")." };
    const d = await f.json();
    return { city: place.name, country: place.country, current: d.current, units: d.current_units, daily: d.daily, source: "Open-Meteo" };
  } catch (e) {
    return { error: "Impossible de joindre le service météo." };
  }
}

/* Appel Gemini avec modèles de repli (essayés dans l'ordre avant le premier octet reçu). */
async function gemTry(env, models, action, body, signal) {
  let last = { status: 0, text: "" };
  for (const model of models) {
    if (signal && signal.aborted) break;
    let r;
    try {
      r = await fetch(GEM + encodeURIComponent(model) + ":" + action + (action === "streamGenerateContent" ? "?alt=sse" : ""), {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify(body),
        signal
      });
    } catch (e) { last = { status: 0, text: String(e) }; continue; }
    if (r.ok) return { r, model };
    const text = await r.text().catch(() => "");
    last = { status: r.status, text };
    if (![400, 404, 429, 500, 502, 503, 504].includes(r.status)) break;
  }
  const err = new Error(friendly(last.status, last.text));
  err.status = last.status;
  throw err;
}

function systemText(b) {
  let s = "Tu es FERIDE AI, un assistant intelligent, précis et professionnel créé par Feride Abdou. " +
    "Réponds dans la langue de l'utilisateur (français par défaut). Ne prétends jamais avoir fait une action que tu n'as pas faite et n'invente pas d'informations : dis-le si tu n'es pas sûr. " +
    "Si la question est simple, réponds court. Si elle est complexe, raisonne avec soin et donne une réponse détaillée et fiable. " +
    "Si l'utilisateur demande « le sujet complet corrigé », donne directement le corrigé complet ; s'il demande aussi les détails (mots-clés, introduction, chaque partie), explique chaque étape. " +
    "Pour la météo, utilise toujours l'outil get_weather et n'invente jamais de chiffres. ";
  if (b.voice) {
    s += "Tu es en conversation vocale : réponds en 1 ou 2 phrases courtes et naturelles, sans markdown, sans liste, sans symboles. Commence par l'essentiel, sans introduction ni question finale inutile. Ne développe que si l'utilisateur demande des détails.";
  } else {
    s += "Écris en Markdown clair : parties avec titres, puces, points essentiels en **gras**. Pour une question simple, pas de titres.";
  }
  if (b.code) s += " Mode FERIDE CODE : donne des fichiers complets prêts à coller, avec le chemin exact de chaque fichier avant son bloc de code.";
  return s;
}

const AUDIO_INSTR = "Le message de l'utilisateur est l'enregistrement audio joint. " +
  "Commence ta réponse par <<T>> suivi de la transcription exacte de ce qui est dit, puis <<E>>, puis réponds directement à la demande. " +
  "Si l'audio est inaudible ou vide, écris seulement <<T>><<E>> et rien d'autre.";

function buildContents(history, userParts) {
  const out = [];
  for (const h of (Array.isArray(history) ? history : []).slice(-16)) {
    const text = String((h && h.content) || "").slice(0, 6000).trim();
    if (!text) continue;
    const role = h.role === "assistant" ? "model" : "user";
    const last = out[out.length - 1];
    if (last && last.role === role) last.parts[0].text += "\n" + text;
    else out.push({ role, parts: [{ text }] });
  }
  while (out.length && out[0].role !== "user") out.shift();
  const last = out[out.length - 1];
  if (last && last.role === "user") last.parts.push(...userParts);
  else out.push({ role: "user", parts: userParts });
  return out;
}

/* ---------- /api/chat (texte, fichiers, photos, voix directe) ---------- */
async function chat(request, env, ctx) {
  const timer = startTimer();
  let b;
  try { b = await request.json(); } catch { return json({ success: false, error: "Requête invalide." }, 400); }
  if (!env.GEMINI_API_KEY) return json({ success: false, error: "La clé GEMINI_API_KEY est absente dans Cloudflare." }, 500);

  const message = String(b.message || "").trim().slice(0, 60000);
  const images = (Array.isArray(b.images) ? b.images : []).slice(0, 4).map(parseDataUrl).filter(Boolean);
  const files = (Array.isArray(b.files) ? b.files : []).slice(0, 3).filter(f => f && f.data);
  const hasAudio = !!b.audio;
  if (!message && !images.length && !files.length && !hasAudio) return json({ success: false, error: "Message vide." }, 400);

  // Classification automatique (invisible pour l'utilisateur)
  let cls;
  if (hasAudio) {
    const L = LEVELS[2];
    cls = { level: 2, name: L.name, tier: L.tier, targetMs: L.targetMs, maxTokens: L.maxTokens, needsSearch: false, reason: "message vocal", classifyMs: 0 };
  } else {
    cls = classify(message, {
      hasImage: images.length > 0, hasFile: files.length > 0 || message.includes("[Fichier :"),
      voice: !!b.voice, fileChars: message.includes("[Fichier :") ? message.length : 0
    });
  }

  const parts = [];
  files.forEach(f => parts.push({ inlineData: { mimeType: f.mimeType || "application/pdf", data: f.data } }));
  images.forEach(i => parts.push({ inlineData: i }));
  if (hasAudio) {
    parts.push({ inlineData: { mimeType: String(b.audioMime || "audio/webm"), data: b.audio } });
    parts.push({ text: AUDIO_INSTR + (message ? "\n" + message : "") });
  } else {
    parts.push({ text: message || "Analyse ce fichier ou cette image." });
  }

  const body = {
    contents: buildContents(b.history, parts),
    systemInstruction: { parts: [{ text: systemText(b) }] },
    generationConfig: { maxOutputTokens: b.voice ? Math.min(cls.maxTokens, 1500) : cls.maxTokens, temperature: 0.7 },
    tools: WEATHER_TOOL
  };
  const models = uniq([pickModel(cls, env), env.TEXT_MODEL, env.TEXT_MODEL_FALLBACK, DEFAULT_TEXT_MODEL]);

  const abort = new AbortController();
  let res;
  try { mark(timer, "model0"); res = await gemTry(env, models, "streamGenerateContent", body, abort.signal); }
  catch (e) { return json({ success: false, error: e.message || "Erreur du service IA." }, 502); }
  mark(timer, "model");

  const { readable, writable } = new TransformStream();
  const w = writable.getWriter();
  const enc = new TextEncoder();
  // Si le téléphone coupe la connexion (interruption), on arrête aussi Gemini
  w.closed.catch(() => abort.abort());
  const send = async o => {
    try { await w.write(enc.encode("data: " + JSON.stringify(o) + "\n\n")); }
    catch (e) { abort.abort(); throw e; }
  };

  ctx.waitUntil((async () => {
    let any = false, gotU = !hasAudio, pend = "", heard = false;
    const sendT = async t => { mark(timer, "firstToken"); any = true; await send({ t }); };
    const sendU = async u => { if (u !== null) heard = true; await send({ u }); };
    const emit = async t => {
      if (!t) return;
      if (gotU) return sendT(t);
      pend += t;
      const i = pend.indexOf("<<E>>");
      if (i >= 0) {
        const tr = pend.slice(0, i).replace("<<T>>", "").trim();
        const rest = pend.slice(i + 5).replace(/^\s+/, "");
        gotU = true; pend = "";
        await sendU(tr);
        if (rest) await sendT(rest);
      } else if (pend.length > 40 && !pend.trimStart().startsWith("<<T>>")) {
        // Le modèle n'a pas suivi le format : c'est directement la réponse.
        // Une transcription (qui commence par <<T>>) peut être longue : on attend <<E>>.
        gotU = true; const rest = pend; pend = "";
        await sendU(null);
        await sendT(rest);
      }
    };
    // Vide ce qui reste en attente à la fin d'un tour
    const flush = async () => {
      if (gotU || !pend) return;
      gotU = true;
      const rest = pend; pend = "";
      if (rest.trimStart().startsWith("<<T>>")) await sendU(rest.replace("<<T>>", "").trim());
      else { await sendU(null); await sendT(rest); }
    };
    // Lit un flux Gemini ; renvoie les parties reçues (nécessaires après un appel d'outil)
    const readStream = async (response, second) => {
      const got = [];
      const reader = response.body.getReader();
      const dec = new TextDecoder();
      let buf = "", head = "", clean = !(second && hasAudio);
      // Au 2e tour vocal, on retire une éventuelle répétition de la transcription
      const out = async t => {
        if (clean) return emit(t);
        head += t;
        const s = head.trimStart();
        if (s.startsWith("<<T>>")) {
          const i = s.indexOf("<<E>>");
          if (i < 0) return;
          clean = true;
          if (!gotU) return emit(s);
          return emit(s.slice(i + 5).replace(/^\s+/, ""));
        }
        if ("<<T>>".startsWith(s)) return;
        clean = true;
        return emit(head);
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line.startsWith("data:")) continue;
          let d; try { d = JSON.parse(line.slice(5)); } catch { continue; }
          const c = d.candidates && d.candidates[0];
          if (!c) continue;
          for (const p of ((c.content && c.content.parts) || [])) {
            got.push(p);
            if (p.text && !p.thought) await out(p.text);
          }
        }
      }
      if (!clean && head) await emit(head);
      return got;
    };
    try {
      const got = await readStream(res.r, false);
      const calls = got.filter(p => p.functionCall);
      if (calls.length) {
        await flush();
        const answers = await Promise.all(calls.map(async p => {
          const fr = { name: p.functionCall.name, response: await getWeather(p.functionCall.args, abort.signal) };
          if (p.functionCall.id) fr.id = p.functionCall.id;
          return { functionResponse: fr };
        }));
        body.contents.push({ role: "model", parts: got }, { role: "user", parts: answers });
        body.toolConfig = { functionCallingConfig: { mode: "NONE" } };
        const next = await gemTry(env, [res.model], "streamGenerateContent", body, abort.signal);
        await readStream(next.r, true);
      }
      await flush();
      if (!any && !(hasAudio && gotU && !heard)) {
        await send({ error: "Le modèle n’a rien répondu. Reformule ta demande." });
      }
    } catch (e) {
      if (!abort.signal.aborted) {
        try { await send({ error: "La réponse a été interrompue. Réessaie." }); } catch {}
      }
    } finally {
      mark(timer, "total");
      try { await record(timer, cls, env, { voice: !!b.voice, model: res.model }); } catch {}
      try { await w.close(); } catch {}
    }
  })());

  return new Response(readable, {
    headers: Object.assign({
      "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no",
      "Server-Timing": timingHeader(timer, cls), "X-Feride-Level": String(cls.level)
    }, CORS)
  });
}

/* ---------- /api/image (création et modification) ---------- */
async function image(request, env) {
  let b;
  try { b = await request.json(); } catch { return json({ success: false, error: "Requête invalide." }, 400); }
  if (!env.GEMINI_API_KEY) return json({ success: false, error: "La clé GEMINI_API_KEY est absente dans Cloudflare." }, 500);
  const text = String(b.message || b.userMessage || "").trim().slice(0, 4000);
  if (!text) return json({ success: false, error: "Décris l’image souhaitée." }, 400);
  const imgs = (Array.isArray(b.images) ? b.images : []).slice(0, 3).map(parseDataUrl).filter(Boolean);
  const parts = imgs.map(i => ({ inlineData: i }));
  parts.push({ text: imgs.length ? text : "Crée cette image, rendu soigné et réaliste : " + text });
  const body = { contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["TEXT", "IMAGE"] } };
  const models = uniq([env.IMAGE_MODEL, env.IMAGE_MODEL_FALLBACK, DEFAULT_IMAGE_MODEL]);
  try {
    const { r } = await gemTry(env, models, "generateContent", body);
    const d = await r.json();
    const ps = (d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
    const img = ps.find(p => p.inlineData && p.inlineData.data);
    const reply = ps.filter(p => p.text).map(p => p.text).join(" ").trim();
    if (!img) return json({ success: false, error: reply || "Aucune image n’a été générée. Reformule ta demande." }, 502);
    return json({ success: true, image: "data:" + (img.inlineData.mimeType || "image/png") + ";base64," + img.inlineData.data, reply: "" });
  } catch (e) {
    const error = e.status === 429
      ? "La création et la modification d’images ne sont pas disponibles avec le quota actuel. Il faut activer la facturation Gemini."
      : e.message || "Génération impossible.";
    return json({ success: false, error }, 502);
  }
}

/* ---------- /api/transcribe (voix -> texte, chemin de secours) ---------- */
async function transcribe(request, env) {
  let b;
  try { b = await request.json(); } catch { return json({ success: false, error: "Requête invalide." }, 400); }
  if (!env.GEMINI_API_KEY) return json({ success: false, error: "La clé GEMINI_API_KEY est absente dans Cloudflare." }, 500);
  if (!b.audio) return json({ success: false, error: "Audio manquant." }, 400);
  const body = {
    contents: [{ role: "user", parts: [
      { inlineData: { mimeType: String(b.mimeType || "audio/webm"), data: b.audio } },
      { text: "Transcris exactement ce qui est dit (langue : " + String(b.lang || "fr-FR") + "). Réponds uniquement par la transcription. Si l'audio est vide ou inaudible, réponds avec une chaîne vide." }
    ] }],
    generationConfig: { maxOutputTokens: 800, temperature: 0 }
  };
  try {
    const { r } = await gemTry(env, uniq([env.TEXT_MODEL, env.TEXT_MODEL_FALLBACK, DEFAULT_TEXT_MODEL]), "generateContent", body);
    const d = await r.json();
    const ps = (d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
    return json({ success: true, text: ps.map(p => p.text || "").join(" ").trim() });
  } catch (e) { return json({ success: false, error: e.message || "Transcription impossible." }, 502); }
}

/* ---------- Routeur ---------- */
export default {
  async fetch(request, env, ctx) {
    const p = new URL(request.url).pathname;
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    try {
      if (p === "/api/health") return json({ success: true, version: VERSION, chat: !!env.GEMINI_API_KEY, image: !!env.GEMINI_API_KEY });
      if (p === "/api/metrics") return await handleMetrics(request, env);
      if (p === "/api/chat" && request.method === "POST") return await chat(request, env, ctx);
      if (p === "/api/image" && request.method === "POST") return await image(request, env);
      if (p === "/api/transcribe" && request.method === "POST") return await transcribe(request, env);
      if (p.startsWith("/api/")) return json({ success: false, error: "Route API inconnue." }, 404);
      return env.ASSETS ? env.ASSETS.fetch(request) : new Response("FERIDE AI", { status: 200 });
    } catch (e) {
      return json({ success: false, error: "Erreur interne du serveur." }, 500);
    }
  }
};
