/* =====================================================================
   FERIDE AI — Moteur de réflexion v1.0
   Fichier : src/feride-think.js   (NOUVEAU fichier, ne remplace rien)
   Rôle :
   1. Classer chaque demande en 4 niveaux (automatique, invisible)
   2. Choisir le modèle adapté (via variables Cloudflare, sans toucher aux clés)
   3. Mesurer les délais et fournir un tableau de bord technique
   Aucun appel réseau, aucun enregistrement vocal conservé : seulement des chiffres.
   ===================================================================== */

export const LEVELS = {
  1: { name: "simple",    targetMs: 1000,  tier: "FAST",   maxTokens: 500  },
  2: { name: "normal",    targetMs: 3000,  tier: "MID",    maxTokens: 1500 },
  3: { name: "complexe",  targetMs: 7000,  tier: "STRONG", maxTokens: 4000 },
  4: { name: "approfondi", targetMs: null, tier: "DEEP",   maxTokens: 8000 }
};

const RE = {
  greet:   /^\W*(salut|bonjour|bonsoir|coucou|hello|hey|hi|salam|merci|ok|d['’]accord|oui|non|ça va|ca va|comment (vas|allez)[- ]?(tu|vous)|au revoir|bonne (nuit|journée))\b/i,
  calc:    /^[\s\d.,+\-*/x×÷()%^=?]*\d[\s\d.,+\-*/x×÷()%^=?]*$|(\bcombien (font|fait|vaut)\b|\bcalcule\b)[^a-z]{0,6}[\d\s.,+\-*/x×÷()%^]+|\d+\s*(fois|multipli[ée]+ par|plus|moins|divis[ée]+ par)\s*\d+/i,
  define:  /^\W*(c['’]est quoi|qu['’]est[- ]ce que|que signifie|que veut dire|d[ée]finition de|d[ée]finis)\b/i,
  convert: /\b(convertis|conversion|combien de (km|m|cm|kg|g|litres?|l|minutes?|heures?|secondes?|jours?)|en (km|miles?|celsius|fahrenheit|euros?|dollars?|kmf))\b/i,
  code:    /```|\b(code|programme|script|fonction|function|bug|erreur|exception|stack ?trace|compile|d[ée]bogu|debug|sql|requ[êe]te|api|worker|javascript|python|c#|java|php|html|css|react|android|apk|linux|bash|regex|algorithme|base de donn[ée]es)\b/i,
  math:    /\b([ée]quation|int[ée]grale|d[ée]riv[ée]e|matrice|probabilit[ée]|d[ée]montre|d[ée]monstration|prouve|th[ée]or[èe]me|syst[èe]me d['’][ée]quations|limite de|suite num[ée]rique|logarithme)\b/i,
  compare: /\b(compare|comparaison|diff[ée]rence entre|avantages et inconv[ée]nients|lequel (choisir|est le meilleur)|vs\.?)\b/i,
  analyse: /\b(analyse|analyser|diagnostic|audit|optimise|am[ée]liore|corrige|explique[- ]moi (pourquoi|comment)|raisonne|argumente)\b/i,
  deep:    /\b(recherche|recherches|[ée]tude|rapport (d[ée]taill[ée]|complet)|analyse (approfondie|compl[èe]te)|documente|sources?|bibliographie|synth[èe]se (compl[èe]te|d[ée]taill[ée]e)|de a [àa] z|projet complet|plan complet|cahier des charges|compare en d[ée]tail|dissertation|m[ée]moire|corrig[ée] complet|sujet complet)\b/i,
  fresh:   /\b(aujourd['’]hui|actualit[ée]s?|derni[èe]res? (nouvelles|versions?)|en ce moment|prix actuel|m[ée]t[ée]o|cours (du|de la)|r[ée]sultats? (du|de la) match)\b/i
};

/* Classification locale : quelques millisecondes, aucun appel API. */
export function classify(message, opts) {
  opts = opts || {};
  const t0 = Date.now();
  const text = String(message || "").trim();
  const len = text.length;
  let level = 2, reason = "question normale";
  const needsSearch = RE.fresh.test(text) || (RE.deep.test(text) && /\b(recherche|sources?|bibliographie)\b/i.test(text));

  if (RE.deep.test(text) || len > 6000 || (opts.fileChars || 0) > 12000) {
    level = 4; reason = "recherche ou travail approfondi";
  } else if (RE.code.test(text) || RE.math.test(text) || RE.compare.test(text) || RE.analyse.test(text) || len > 700 || (opts.fileChars || 0) > 2500) {
    level = 3; reason = "demande technique ou complexe";
  } else if (
    len <= 45 && RE.greet.test(text) ||
    len <= 80 && RE.calc.test(text) ||
    len <= 90 && RE.define.test(text) ||
    len <= 90 && RE.convert.test(text) ||
    len <= 12
  ) {
    level = 1; reason = "question simple";
  }

  // Une image ou un fichier joint demande au minimum une réflexion normale ou plus
  if (opts.hasImage && level < 3 && text && !RE.greet.test(text)) { level = Math.max(level, 2); }
  if (opts.hasFile && level < 3) { level = 3; reason = "document joint à analyser"; }
  // Conversation vocale : on ne dégrade jamais un niveau, mais on ne monte pas un cas banal
  if (opts.voice && level === 2 && len < 60) reason += " (voix)";

  const L = LEVELS[level];
  return { level, name: L.name, tier: L.tier, targetMs: L.targetMs, maxTokens: L.maxTokens, needsSearch, reason, classifyMs: Date.now() - t0 };
}

/* Choix du modèle : lit des variables Cloudflare OPTIONNELLES.
   Si une variable n'existe pas, on garde le modèle actuel (env.TEXT_MODEL) : rien ne change.
   Variables possibles : MODEL_FAST, MODEL_MID, MODEL_STRONG, MODEL_DEEP */
export function pickModel(cls, env) {
  const e = env || {};
  return e["MODEL_" + cls.tier] || e.TEXT_MODEL || null;   // null = utiliser le modèle par défaut du Worker
}

/* ---------- Mesures ---------- */
export function startTimer() {
  return { t0: Date.now(), marks: {} };
}
export function mark(timer, name) {
  if (timer && timer.marks[name] === undefined) timer.marks[name] = Date.now() - timer.t0;
}

/* Enveloppe un flux de réponse : note le premier texte et la fin, puis enregistre. */
export function meterStream(readable, timer, cls, env, ctx, extra) {
  let first = false;
  const ts = new TransformStream({
    transform(chunk, controller) {
      if (!first) { first = true; mark(timer, "firstToken"); }
      controller.enqueue(chunk);
    },
    flush() {
      mark(timer, "total");
      const p = record(timer, cls, env, extra);
      if (ctx && ctx.waitUntil) ctx.waitUntil(p);
    }
  });
  return readable.pipeThrough(ts);
}

/* En-tête Server-Timing : le navigateur peut comparer serveur et temps ressenti. */
export function timingHeader(timer, cls) {
  const m = timer.marks;
  return "classify;dur=" + cls.classifyMs + (m.firstToken !== undefined ? ", first;dur=" + m.firstToken : "") +
    (m.total !== undefined ? ", total;dur=" + m.total : "");
}

/* Stockage : mémoire de l'instance (100 dernières mesures) + KV si la liaison FERIDE_METRICS existe. */
const RING = [];
export async function record(timer, cls, env, extra) {
  const m = timer.marks;
  const row = {
    ts: Date.now(), level: cls.level, tier: cls.tier, reason: cls.reason,
    classifyMs: cls.classifyMs, firstMs: m.firstToken === undefined ? null : m.firstToken,
    modelMs: m.model === undefined ? null : m.model, totalMs: m.total === undefined ? Date.now() - timer.t0 : m.total,
    target: cls.targetMs, voice: !!(extra && extra.voice), model: (extra && extra.model) || null
  };
  row.ok = cls.targetMs === null ? true : (row.firstMs !== null ? row.firstMs : row.totalMs) <= cls.targetMs;
  RING.push(row); if (RING.length > 100) RING.shift();
  try {
    if (env && env.FERIDE_METRICS) {
      const day = new Date().toISOString().slice(0, 10);
      const key = "m:" + day;
      const old = JSON.parse((await env.FERIDE_METRICS.get(key)) || "[]");
      old.push(row);
      await env.FERIDE_METRICS.put(key, JSON.stringify(old.slice(-500)), { expirationTtl: 60 * 60 * 24 * 14 });
    }
  } catch (e) { /* les mesures ne doivent jamais casser une réponse */ }
}

/* ---------- Tableau de bord ---------- */
function stats(rows) {
  const by = {};
  rows.forEach(r => { (by[r.level] = by[r.level] || []).push(r); });
  const med = a => { const s = a.filter(x => x !== null).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
  return Object.keys(by).sort().map(k => {
    const a = by[k];
    return { level: +k, name: LEVELS[k].name, target: LEVELS[k].targetMs, count: a.length,
      medianFirstMs: med(a.map(r => r.firstMs)), medianTotalMs: med(a.map(r => r.totalMs)),
      respectedPct: Math.round(100 * a.filter(r => r.ok).length / a.length) };
  });
}

/* Route à brancher : GET /api/metrics (protégée par le secret ADMIN_TOKEN).
   Ouvrir : https://TON-WORKER/api/metrics?token=TON_SECRET  (JSON)
            https://TON-WORKER/api/metrics?token=TON_SECRET&view=html  (page lisible) */
export async function handleMetrics(request, env) {
  const url = new URL(request.url);
  const tok = url.searchParams.get("token") || (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!env || !env.ADMIN_TOKEN || tok !== env.ADMIN_TOKEN) {
    return new Response(JSON.stringify({ success: false, error: "Accès refusé." }), { status: 403, headers: { "Content-Type": "application/json" } });
  }
  let rows = RING.slice();
  try {
    if (env.FERIDE_METRICS) {
      const day = new Date().toISOString().slice(0, 10);
      rows = JSON.parse((await env.FERIDE_METRICS.get("m:" + day)) || "[]").concat(rows);
    }
  } catch (e) {}
  const data = { success: true, note: "Les délais sont des objectifs, pas des garanties. firstMs = temps serveur avant le premier texte.", summary: stats(rows), last: rows.slice(-20).reverse() };
  if (url.searchParams.get("view") !== "html") {
    return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json" } });
  }
  const f = v => v === null || v === undefined ? "—" : v + " ms";
  const html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FERIDE — Mesures</title>' +
    '<style>body{font-family:system-ui;margin:16px;color:#111}table{border-collapse:collapse;width:100%;margin-bottom:20px}td,th{border:1px solid #ddd;padding:6px;font-size:14px;text-align:left}th{background:#f1f3f6}.g{color:#16a34a}.r{color:#b3261e}</style>' +
    "<h2>Objectifs de réflexion</h2><table><tr><th>Niveau</th><th>Objectif</th><th>Nombre</th><th>1er texte (médiane)</th><th>Total (médiane)</th><th>Objectif respecté</th></tr>" +
    data.summary.map(s => "<tr><td>" + s.level + " — " + s.name + "</td><td>" + (s.target ? s.target + " ms" : "temps nécessaire") + "</td><td>" + s.count + "</td><td>" + f(s.medianFirstMs) + "</td><td>" + f(s.medianTotalMs) + '</td><td class="' + (s.respectedPct >= 80 ? "g" : "r") + '">' + s.respectedPct + " %</td></tr>").join("") +
    "</table><h2>20 dernières demandes</h2><table><tr><th>Niveau</th><th>Classif.</th><th>1er texte</th><th>Total</th><th>Voix</th></tr>" +
    data.last.map(r => "<tr><td>" + r.level + "</td><td>" + f(r.classifyMs) + "</td><td>" + f(r.firstMs) + "</td><td>" + f(r.totalMs) + "</td><td>" + (r.voice ? "oui" : "non") + "</td></tr>").join("") + "</table>";
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

