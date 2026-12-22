/* FERIDE AI — src/feride-think.js : moteur de réflexion à 4 niveaux
   Utilisé par src/index.js. Les mesures sont gardées en mémoire du serveur
   (elles sont effacées à chaque redémarrage) et ne contiennent aucun texte ni audio. */

export const LEVELS = {
  1: { name: "simple", tier: "fast", targetMs: 1000, maxTokens: 1024 },
  2: { name: "normal", tier: "mid", targetMs: 3000, maxTokens: 2048 },
  3: { name: "complexe", tier: "strong", targetMs: 7000, maxTokens: 4096 },
  4: { name: "approfondi", tier: "deep", targetMs: 20000, maxTokens: 8192 }
};

const SIMPLE = /^\W*(bonjour|bonsoir|salut|coucou|merci|ok|oui|non|hello|hi|comment (ça |ca )?(vas|va|allez)|au revoir)\b/i;
const DEEP = /(corrig[ée]|dissertation|cahier des charges|projet complet|code complet|architecture|en d[ée]tail|d[ée]taill[ée]|rapport complet|m[ée]moire)/i;
const COMPLEX = /(analys|compare|explique|pourquoi|programme|code|erreur|bug|calcul|r[ée]sous|d[ée]montre|strat[ée]gie|plan\b|r[ée]dige)/i;
const SEARCH = /(aujourd|actualit|m[ée]t[ée]o|en ce moment|derni[èe]res nouvelles|prix actuel)/i;

export function classify(message, info) {
  const t0 = Date.now();
  const text = String(message || "");
  const o = info || {};
  let level = 2, reason = "demande normale";
  if (DEEP.test(text) || o.fileChars > 15000 || text.length > 3000) { level = 4; reason = "travail approfondi"; }
  else if (COMPLEX.test(text) || o.hasFile || text.length > 600) { level = 3; reason = "demande complexe"; }
  else if (!o.hasImage && text.length < 80 && SIMPLE.test(text)) { level = 1; reason = "demande simple"; }
  if (o.voice && level > 3) level = 3;
  return Object.assign({ level, reason, needsSearch: SEARCH.test(text), classifyMs: Date.now() - t0 }, LEVELS[level]);
}

/* Modèle choisi par les variables Cloudflare ; sans variable, index.js utilise son modèle par défaut. */
export function pickModel(cls, env) {
  const names = { fast: "MODEL_FAST", mid: "MODEL_MID", strong: "MODEL_STRONG", deep: "MODEL_DEEP" };
  return env[names[cls.tier]] || undefined;
}

export function startTimer() { return { start: Date.now(), marks: {} }; }

export function mark(timer, name) {
  if (timer.marks[name] === undefined) timer.marks[name] = Date.now() - timer.start;
}

const HISTORY = [];

export async function record(timer, cls, env, info) {
  HISTORY.push({
    date: new Date().toISOString(), level: cls.level,
    voice: !!(info && info.voice), model: (info && info.model) || "",
    modelMs: timer.marks.model, firstTokenMs: timer.marks.firstToken, totalMs: timer.marks.total
  });
  if (HISTORY.length > 200) HISTORY.shift();
}

export function timingHeader(timer, cls) {
  const parts = ["level;desc=\"" + cls.level + "\""];
  if (timer.marks.model !== undefined) parts.push("model;dur=" + timer.marks.model);
  return parts.join(", ");
}

export async function handleMetrics(request, env) {
  const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
  if (!env.ADMIN_TOKEN || request.headers.get("Authorization") !== "Bearer " + env.ADMIN_TOKEN) {
    return new Response(JSON.stringify({ success: false, error: "Accès refusé." }), { status: 401, headers });
  }
  return new Response(JSON.stringify({ success: true, count: HISTORY.length, requests: HISTORY }), { headers });
}

