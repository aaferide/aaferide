<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#ffffff">
<title>FERIDE AI</title>
<link rel="manifest" href="manifest.webmanifest">
<style>
:root{
  --bg:#ffffff; --panel:#f5f6f8; --panel2:#e9ecf1; --line:#dfe3ea;
  --text:#111111; --muted:#6b7280; --blue:#2f6bff; --blue2:#1c4fd6;
  --red:#e5354a; --green:#16a34a;
  --safe-b:env(safe-area-inset-bottom,0px); --safe-t:env(safe-area-inset-top,0px);
}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{height:100%;margin:0;background:var(--bg);color:var(--text);
  font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:16px}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}
.app{display:flex;flex-direction:column;height:100%;padding-top:var(--safe-t)}

/* En-tête */
header{display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid var(--line);flex:none}
.iconbtn{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;flex:none}
.iconbtn:active{background:var(--panel2)}
.iconbtn svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.brand{font-weight:700;letter-spacing:.2px}
.sign{font-size:12px;color:var(--muted)}
.status{margin-left:auto;font-size:13px;color:var(--muted);display:flex;align-items:center;gap:6px}
.dot{width:9px;height:9px;border-radius:50%;background:var(--muted)}
.status.ok .dot{background:var(--green)} .status.bad .dot{background:var(--red)}

/* Menu latéral */
.scrim{position:fixed;inset:0;background:rgba(0,0,0,.55);opacity:0;pointer-events:none;transition:opacity .2s;z-index:20}
.scrim.open{opacity:1;pointer-events:auto}
aside{position:fixed;top:0;bottom:0;left:0;width:min(82vw,320px);background:var(--panel);border-right:1px solid var(--line);
  transform:translateX(-102%);transition:transform .22s;z-index:21;display:flex;flex-direction:column;
  padding:calc(var(--safe-t) + 12px) 10px calc(var(--safe-b) + 10px)}
aside.open{transform:none}
.nav button{display:flex;align-items:center;gap:12px;width:100%;padding:12px;border-radius:12px;text-align:left}
.nav button.on,.nav button:active{background:var(--panel2)}
.nav .new{color:#fff;background:var(--blue);font-weight:600;margin-bottom:6px}
.nav .new:active{background:var(--blue2)}
.convs{margin-top:10px;overflow:auto;flex:1;border-top:1px solid var(--line);padding-top:8px}
.convs h4{margin:4px 10px 6px;font-size:13px;font-weight:600;color:var(--muted)}
.conv{display:flex;align-items:center;border-radius:10px}
.conv.on{background:var(--panel2)}
.conv .t{flex:1;padding:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left;font-size:15px}
.conv .a{padding:8px;color:var(--muted);font-size:14px}

/* Zone centrale */
main{flex:1;min-height:0;display:flex;flex-direction:column;position:relative}
.view{display:none;flex:1;min-height:0;overflow:auto}
.view.on{display:block}
#view-chat.on{display:flex;flex-direction:column}
#msgs{flex:1;overflow:auto;padding:14px 14px 8px;scroll-behavior:smooth}
.wrap{max-width:760px;margin:0 auto}

.welcome{text-align:center;padding:26px 6px 10px}
.brain{font-size:64px;line-height:1}
.welcome h1{font-size:26px;margin:12px 0 6px}
.welcome p{color:var(--muted);margin:0 auto 18px;max-width:480px;line-height:1.5}
.cards{display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:left}
.card{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:13px}
.card:active{background:var(--panel2)}
.card b{display:block;margin-bottom:4px}
.card span{color:var(--muted);font-size:13px;line-height:1.35}

.m{margin:0 0 18px}
.m.user{display:flex;justify-content:flex-end}
.bubble{background:var(--panel2);color:var(--text);border-radius:18px 18px 4px 18px;padding:10px 14px;max-width:86%;white-space:pre-wrap;word-break:break-word;line-height:1.45}
.bubble img{display:block;max-width:100%;border-radius:12px;margin-bottom:8px}
.fchip{display:inline-block;background:rgba(0,0,0,.08);border-radius:8px;padding:3px 8px;font-size:13px;margin:0 6px 6px 0}
.ai{line-height:1.6;word-break:break-word}
.ai.err{color:#b3261e}
.ai img.gen{display:block;max-width:100%;border-radius:14px;margin:8px 0}
.tools{display:flex;gap:4px;margin-top:6px}
.tools button{padding:6px 8px;border-radius:8px;color:var(--muted);font-size:13px}
.tools button:active{background:var(--panel2)}
.dl{color:#1d4ed8;font-size:14px}
.typing{color:var(--muted)}
.typing i{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--muted);margin-right:4px;animation:bl 1.2s infinite}
.typing i:nth-child(2){animation-delay:.2s}.typing i:nth-child(3){animation-delay:.4s}
@keyframes bl{0%,80%,100%{opacity:.25}40%{opacity:1}}

/* Markdown */
.ai h1,.ai h2,.ai h3,.ai h4{margin:16px 0 6px;line-height:1.3}
.ai h1{font-size:22px}.ai h2{font-size:19px}.ai h3{font-size:17px}.ai h4{font-size:16px}
.ai p{margin:0 0 10px}
.ai ul,.ai ol{margin:0 0 10px;padding-left:22px}
.ai li{margin:3px 0}
.ai code{background:var(--panel2);padding:1px 6px;border-radius:6px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.9em}
.ai blockquote{margin:0 0 10px;padding:4px 12px;border-left:3px solid var(--blue);color:var(--muted)}
.ai a{color:#1d4ed8}
.ai strong{font-weight:700;color:#000}
.ai hr{border:0;border-top:1px solid var(--line);margin:14px 0}
.tablewrap{overflow-x:auto;margin:0 0 10px}
.ai table{border-collapse:collapse;min-width:100%}
.ai th,.ai td{border:1px solid var(--line);padding:6px 10px;text-align:left;font-size:15px}
.ai th{background:var(--panel2)}
.codeblk{background:#0f1424;border:1px solid var(--line);border-radius:12px;margin:0 0 12px;overflow:hidden}
.codebar{display:flex;justify-content:space-between;padding:6px 12px;background:#1b2236;color:#aab4d4;font-size:13px}
.codebar a{color:#8fb0ff;cursor:pointer}
.codeblk pre{margin:0;padding:12px;overflow-x:auto}
.codeblk code{background:none;color:#e9edf8;padding:0;font-size:13.5px;line-height:1.5}

/* Barre de saisie : exactement trois boutons */
.dock{flex:none;padding:6px 10px calc(var(--safe-b) + 8px)}
.chips{display:flex;gap:8px;overflow-x:auto;padding:0 2px 8px}
.chip{position:relative;flex:none;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:6px 28px 6px 8px;display:flex;align-items:center;gap:8px;font-size:13px;max-width:200px}
.chip img{width:42px;height:42px;object-fit:cover;border-radius:8px}
.chip .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chip .x{position:absolute;top:2px;right:2px;width:24px;height:24px;color:var(--muted);font-size:16px}
.bar{box-shadow:0 2px 10px rgba(0,0,0,.08);display:flex;align-items:center;gap:4px;background:var(--panel);border:1px solid var(--line);border-radius:28px;padding:5px;max-width:760px;margin:0 auto}
.bar .b{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;flex:none}
.bar .b svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.bar .b:active{background:var(--panel2)}
.bar .b.on{background:var(--red);color:#fff;animation:pulse 1.2s infinite}
.bar .voice{background:var(--blue);color:#fff}
.bar .voice:active{background:var(--blue2)}
.bar textarea{flex:1;min-width:0;background:none;border:0;outline:0;color:var(--text);font:inherit;resize:none;max-height:120px;padding:10px 4px;line-height:1.35}
.bar textarea::placeholder{color:var(--muted)}
@keyframes pulse{0%,100%{box-shadow:0 0 0 0 rgba(255,93,108,.5)}50%{box-shadow:0 0 0 8px rgba(255,93,108,0)}}

/* Pages secondaires */
.page{max-width:760px;margin:0 auto;padding:16px}
.page h2{margin:4px 0 14px}
.page p.hint{color:var(--muted);line-height:1.5}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.grid .it{background:var(--panel);border:1px solid var(--line);border-radius:12px;overflow:hidden}
.grid img{width:100%;aspect-ratio:1;object-fit:cover;display:block}
.grid .cap{padding:8px;font-size:13px;color:var(--muted)}
.list .row{display:flex;align-items:center;gap:10px;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px;margin-bottom:8px}
.list .row .g{flex:1;min-width:0}
.list .row .g b,.list .row .g span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.list .row .g span{color:var(--muted);font-size:13px}
.btn{background:var(--blue);color:#fff;border-radius:12px;padding:11px 16px;font-weight:600}
.btn.alt{background:var(--panel2);color:var(--text)} .btn.danger{background:#8c2433}
.field{display:block;margin:0 0 16px}
.field>span{display:block;margin-bottom:6px;color:var(--muted);font-size:14px}
select,input[type=text],input[type=search]{width:100%;background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:12px;padding:11px;font:inherit}
input[type=range]{width:100%}
.row2{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}

/* Conversation vocale */
.voiceov{position:fixed;inset:0;background:rgba(255,255,255,.98);z-index:40;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:24px;text-align:center}
.voiceov[hidden]{display:none}
.orb{width:170px;height:170px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#7aa2ff,#2f6bff 55%,#1236a8);box-shadow:0 0 60px rgba(47,107,255,.55);transition:transform .3s,filter .3s}
[data-state=listen] .orb{animation:listen 1.6s ease-in-out infinite}
[data-state=think] .orb{animation:think 1.1s linear infinite;filter:hue-rotate(40deg)}
[data-state=speak] .orb{animation:speak .7s ease-in-out infinite}
[data-state=pause] .orb,[data-state=stop] .orb{filter:grayscale(1) brightness(.6);box-shadow:none}
@keyframes listen{0%,100%{transform:scale(1)}50%{transform:scale(1.1)}}
@keyframes think{0%{transform:scale(.95) rotate(0)}50%{transform:scale(1.03) rotate(180deg)}100%{transform:scale(.95) rotate(360deg)}}
@keyframes speak{0%,100%{transform:scale(1)}25%{transform:scale(1.14)}60%{transform:scale(.97)}}
.vlabel{font-size:20px;font-weight:600}
.vtext{color:var(--muted);min-height:48px;max-width:420px;line-height:1.4}
.vbtns{display:flex;gap:12px}

.toast{color:#fff;position:fixed;left:50%;bottom:calc(var(--safe-b) + 96px);transform:translateX(-50%);background:#222c52;border:1px solid var(--line);padding:10px 16px;border-radius:12px;z-index:60;max-width:90%;font-size:14px;text-align:center}
.toast[hidden]{display:none}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>
</head>
<body>
<div class="app">
  <header>
    <button class="iconbtn" id="menuBtn" aria-label="Menu"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
    <div><div class="brand">FERIDE AI</div></div>
    <div class="status" id="status"><span class="dot"></span><span id="statusTxt">Vérification…</span></div>
  </header>

  <main>
    <section class="view on" id="view-chat">
      <div id="msgs"><div class="wrap" id="thread"></div></div>
      <div class="dock">
        <div class="chips" id="chips"></div>
        <div class="bar">
          <button class="b" id="attachBtn" aria-label="Joindre un fichier ou une photo"><svg viewBox="0 0 24 24"><path d="M21 12.5l-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l9-9a3.7 3.7 0 0 1 5.2 5.2l-9 9a1.8 1.8 0 0 1-2.6-2.6l8.3-8.3"/></svg></button>
          <textarea id="inp" rows="1" placeholder="Message à FERIDE AI" enterkeyhint="send" autocomplete="off"></textarea>
          <button class="b" id="micBtn" aria-label="Message vocal"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
          <button class="b voice" id="voiceBtn" aria-label="Conversation vocale"><svg viewBox="0 0 24 24"><path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/></svg></button>
        </div>
      </div>
    </section>
    <section class="view" id="view-page"><div class="page" id="page"></div></section>
  </main>
</div>

<div class="scrim" id="scrim"></div>
<aside id="side">
  <div class="nav" id="nav">
    <button class="new" data-v="new">＋&nbsp; Nouvelle discussion</button>
    <button data-v="chat">🧠&nbsp; FERIDE AI</button>
    <button data-v="images">🖼️&nbsp; Images</button>
    <button data-v="library">📚&nbsp; Bibliothèque personnelle</button>
    <button data-v="projects">💻&nbsp; Projets</button>
    <button data-v="comm">✉️&nbsp; Communication</button>
    <button data-v="explore">🧭&nbsp; Explorer</button>
    <button data-v="settings">⚙️&nbsp; Paramètres</button>
    <button data-v="space">👤&nbsp; Mon espace</button>
  </div>
  <div class="convs" id="convs"></div>
</aside>

<div class="voiceov" id="voiceov" hidden data-state="listen">
  <div class="orb" id="orb"></div>
  <div class="vlabel" id="vlabel">Écoute…</div>
  <div class="vtext" id="vtext"></div>
</div>

<div class="toast" id="toast" hidden></div>
<input type="file" id="file" hidden multiple accept="image/*,.pdf,.docx,.txt,.md,.csv,.json,.js,.ts,.html,.css,.py,.php,.java,.xml,.log,.sql,.sh,.yml,.yaml">

<script>
"use strict";
/* ============================================================
   FERIDE AI — interface v7.1 (voix accélérée)
   ============================================================ */
const VERSION_UI = "7.1";
const API_BASE = /github\.io$/.test(location.hostname)
  ? "https://aaferide.aaferide-abdou-bb.workers.dev" : "";

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- Réglages ---------- */
const S = Object.assign({ lang: "fr-FR", rate: 1, volume: 1, voice: "", barge: true },
  (() => { try { return JSON.parse(localStorage.getItem("feride_settings") || "{}"); } catch { return {}; } })());
const saveSettings = () => { try { localStorage.setItem("feride_settings", JSON.stringify(S)); } catch {} };

/* ---------- Stockage (IndexedDB, repli mémoire) ---------- */
const idb = (() => {
  let p = null;
  const open = () => p || (p = new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error("no idb"));
    const r = indexedDB.open("feride_ai", 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("convs", { keyPath: "id" });
      r.result.createObjectStore("library", { keyPath: "id" });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const tx = async (store, mode, fn) => {
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode);
      const rq = fn(t.objectStore(store));
      t.oncomplete = () => res(rq && rq.result);
      t.onerror = () => rej(t.error);
    });
  };
  return {
    all: s => tx(s, "readonly", o => o.getAll()).catch(() => []),
    put: (s, v) => tx(s, "readwrite", o => o.put(v)).catch(() => {}),
    del: (s, k) => tx(s, "readwrite", o => o.delete(k)).catch(() => {}),
    clear: s => tx(s, "readwrite", o => o.clear()).catch(() => {})
  };
})();

let convs = [], lib = [], cur = null, busy = false, pending = [];

/* ---------- Utilitaires interface ---------- */
let toastT;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3800);
}
function download(name, href) {
  const a = document.createElement("a"); a.href = href; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast("Copié"); }
  catch { toast("Copie impossible sur ce navigateur."); }
}

/* ---------- Markdown sécurisé ---------- */
function md(src) {
  const blocks = [];
  let s = String(src || "").replace(/\r/g, "");
  s = s.replace(/```([\w+#.-]*)[^\n]*\n([\s\S]*?)(```|$)/g, (m, l, c) => {
    blocks.push('<div class="codeblk"><div class="codebar"><span>' + esc(l || "code") +
      '</span><a data-copycode>Copier</a></div><pre><code>' + esc(c.replace(/\n$/, "")) + "</code></pre></div>");
    return "\n\u0000B" + (blocks.length - 1) + "\u0000\n";
  });
  const inline = t => {
    t = esc(t);
    t = t.replace(/`([^`]+)`/g, "<code>$1</code>");
    t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/__([^_]+)__/g, "<strong>$1</strong>");
    t = t.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>");
    t = t.replace(/~~([^~]+)~~/g, "<del>$1</del>");
    t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return t;
  };
  const L = s.split("\n");
  const isSpecial = l => /^\s*(#{1,6}\s|[-*+]\s+|\d+[.)]\s+|>|\u0000B)/.test(l) || /^\s*([-*_])\1{2,}\s*$/.test(l);
  const sepRe = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
  const cells = r => r.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
  let out = "", i = 0;
  while (i < L.length) {
    const l = L[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^\u0000B(\d+)\u0000$/))) { out += blocks[+m[1]]; i++; continue; }
    if ((m = l.match(/^(#{1,6})\s+(.*)$/))) {
      const n = Math.min(m[1].length + 1, 4);
      out += "<h" + n + ">" + inline(m[2].replace(/#+\s*$/, "")) + "</h" + n + ">"; i++; continue;
    }
    if (/^\s*([-*_])\1{2,}\s*$/.test(l)) { out += "<hr>"; i++; continue; }
    if (l.includes("|") && i + 1 < L.length && sepRe.test(L[i + 1]) && L[i + 1].includes("-")) {
      const head = cells(l); i += 2; const rows = [];
      while (i < L.length && L[i].includes("|") && L[i].trim()) { rows.push(cells(L[i])); i++; }
      out += '<div class="tablewrap"><table><thead><tr>' + head.map(c => "<th>" + inline(c) + "</th>").join("") +
        "</tr></thead><tbody>" + rows.map(r => "<tr>" + head.map((_, k) => "<td>" + inline(r[k] || "") + "</td>").join("") + "</tr>").join("") +
        "</tbody></table></div>";
      continue;
    }
    if (/^\s*[-*+]\s+/.test(l)) {
      let it = "";
      while (i < L.length && /^\s*[-*+]\s+/.test(L[i])) { it += "<li>" + inline(L[i].replace(/^\s*[-*+]\s+/, "")) + "</li>"; i++; }
      out += "<ul>" + it + "</ul>"; continue;
    }
    if (/^\s*\d+[.)]\s+/.test(l)) {
      let it = "";
      while (i < L.length && /^\s*\d+[.)]\s+/.test(L[i])) { it += "<li>" + inline(L[i].replace(/^\s*\d+[.)]\s+/, "")) + "</li>"; i++; }
      out += "<ol>" + it + "</ol>"; continue;
    }
    if (/^>/.test(l)) {
      let q = [];
      while (i < L.length && /^>/.test(L[i])) { q.push(L[i].replace(/^>\s?/, "")); i++; }
      out += "<blockquote>" + q.map(inline).join("<br>") + "</blockquote>"; continue;
    }
    const para = [];
    while (i < L.length && L[i].trim() && !isSpecial(L[i])) { para.push(L[i]); i++; }
    if (!para.length) { para.push(L[i]); i++; }
    out += "<p>" + para.map(inline).join("<br>") + "</p>";
  }
  return out;
}

/* ---------- Appels réseau ---------- */
let chatCtrl = null, userAbort = false;
function abortChat() { if (chatCtrl) { userAbort = true; try { chatCtrl.abort(); } catch {} } }
async function apiStream(body, onChunk) {
  userAbort = false; chatCtrl = new AbortController();
  const killer = setTimeout(() => { try { chatCtrl.abort(); } catch {} }, 120000);
  const opts = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ stream: true }, body)) };
  opts.signal = chatCtrl.signal;
  let r;
  try { r = await fetch(API_BASE + "/api/chat", opts); }
  catch (e) { clearTimeout(killer); if (userAbort) throw e; throw new Error(navigator.onLine ? "Le serveur est injoignable. Réessaie dans un instant." : "Tu es hors connexion."); }
  const ct = r.headers.get("content-type") || "";
  if (!r.ok || ct.includes("application/json") || !r.body) {
    let d = null; try { d = await r.json(); } catch {}
    if (d && d.success !== false && d.reply) { onChunk(d.reply); return d.reply; }
    throw new Error((d && d.error) || "Erreur HTTP " + r.status);
  }
  const reader = r.body.getReader(), dec = new TextDecoder();
  let buf = "", full = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      let d; try { d = JSON.parse(line.slice(5)); } catch { continue; }
      if (d.error) throw new Error(d.error);
      if (d.t) { full += d.t; onChunk(d.t); }
    }
  }
  clearTimeout(killer);
  if (!full) throw new Error("Aucune réponse reçue.");
  return full;
}
async function api(path, body) {
  const opts = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  if (typeof AbortSignal !== "undefined" && AbortSignal.timeout) opts.signal = AbortSignal.timeout(110000);
  let r;
  try { r = await fetch(API_BASE + path, opts); }
  catch { throw new Error(navigator.onLine ? "Le serveur est injoignable. Réessaie dans un instant." : "Tu es hors connexion."); }
  let d;
  try { d = await r.json(); } catch { throw new Error("Réponse invalide du serveur (HTTP " + r.status + ")."); }
  if (!r.ok || d.success === false) throw new Error(d.error || "Erreur HTTP " + r.status);
  return d;
}

async function checkHealth() {
  const st = $("#status"), tx = $("#statusTxt");
  if (!navigator.onLine) { st.className = "status bad"; tx.textContent = "Hors connexion"; return; }
  try {
    const r = await fetch(API_BASE + "/api/health", { cache: "no-store" });
    const d = await r.json();
    if (d.success) { st.className = "status ok"; tx.textContent = d.chat ? "En ligne" : "En ligne (clé manquante)"; S._ver = d.version; }
    else throw 0;
  } catch { st.className = "status bad"; tx.textContent = "Serveur injoignable"; }
}

/* ---------- Conversations ---------- */
function newConv(code) {
  cur = { id: uid(), title: "Nouvelle discussion", updated: Date.now(), code: !!code, msgs: [] };
}
async function saveCur() {
  if (!cur || !cur.msgs.length) return;
  cur.updated = Date.now();
  if (!convs.includes(cur)) convs.unshift(cur);
  await idb.put("convs", cur);
  renderConvs();
}
function renderConvs() {
  const sorted = [...convs].sort((a, b) => b.updated - a.updated);
  $("#convs").innerHTML = sorted.length
    ? "<h4>Discussions</h4>" + sorted.map(c =>
      '<div class="conv' + (cur && c.id === cur.id ? " on" : "") + '"><button class="t" data-open="' + c.id + '">' +
      (c.code ? "💻 " : "") + esc(c.title) + '</button><button class="a" data-ren="' + c.id +
      '" aria-label="Renommer">✎</button><button class="a" data-del="' + c.id + '" aria-label="Supprimer">🗑</button></div>').join("")
    : "";
}

/* ---------- Affichage du fil ---------- */
const WELCOME = [
  ["Expliquer un sujet", "Comprendre simplement un sujet technique", "Explique-moi simplement "],
  ["Créer un document", "Lettre, CV, rapport, résumé", "Rédige un document : "],
  ["Aide informatique", "Windows, Linux, réseaux, erreurs", "J'ai un problème informatique : "],
  ["Analyser une image", "Joindre une photo et la décrire", "@photo"],
  ["Créer une image", "Affiche, paysage, illustration", "Crée une image de "],
  ["FERIDE CODE", "Créer des projets et du code complet", "@code"]
];
function renderThread() {
  const th = $("#thread");
  if (!cur || !cur.msgs.length) {
    th.innerHTML = '<div class="welcome"><div class="brain">🧠</div><h1>Bonjour, je suis FERIDE AI.</h1>' +
      "<p>Pose une question, joins une photo ou un document, ou lance une conversation vocale.</p></div>";
    return;
  }
  th.innerHTML = cur.msgs.map((m, i) => {
    if (m.role === "user") {
      return '<div class="m user"><div class="bubble">' +
        (m.images || []).map(s => '<img src="' + s + '" alt="Photo envoyée">').join("") +
        (m.files || []).map(f => '<span class="fchip">📎 ' + esc(f) + "</span>").join("") +
        (m.files && m.files.length && m.content ? "<br>" : "") + esc(m.content) + "</div></div>";
    }
    const img = m.image ? '<img class="gen" src="' + m.image + '" alt="Image générée"><a class="dl" data-dl="' + i + '">Télécharger l’image</a>' : "";
    return '<div class="m"><div class="ai' + (m.error ? " err" : "") + '">' + md(m.content) + img + "</div>" +
      (m.error ? "" : '<div class="tools"><button data-act="copy" data-i="' + i + '">Copier</button><button data-act="speak" data-i="' + i + '">Écouter</button></div>') + "</div>";
  }).join("");
  scrollDown();
}
function scrollDown() { const m = $("#msgs"); m.scrollTop = m.scrollHeight; }
function typing(on) {
  const old = $("#typing"); if (old) old.remove();
  if (!on) return;
  const d = document.createElement("div"); d.id = "typing"; d.className = "m";
  d.innerHTML = '<div class="ai typing"><i></i><i></i><i></i></div>';
  $("#thread").appendChild(d); scrollDown();
}

/* ---------- Pièces jointes ---------- */
function renderChips() {
  if (typeof updateMain === "function" && typeof inp !== "undefined") updateMain();
  $("#chips").innerHTML = pending.map((p, i) =>
    '<div class="chip">' + (p.kind === "image" ? '<img src="' + p.dataUrl + '" alt="">' : "<span>📄</span>") +
    '<span class="n">' + esc(p.name) + '</span><button class="x" data-rm="' + i + '" aria-label="Retirer">×</button></div>').join("");
}
function compressImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const max = 1280, k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Image illisible.")); };
    img.src = url;
  });
}
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
async function readDocx(file) {
  if (!window.JSZip) await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js");
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const xml = await zip.file("word/document.xml").async("string");
  return xml.replace(/<\/w:p>/g, "\n").replace(/<w:tab\/>/g, "\t").replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}
const toB64 = file => new Promise((res, rej) => {
  const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = () => rej(new Error("Lecture impossible.")); r.readAsDataURL(file);
});
async function addFiles(list) {
  for (const f of Array.from(list)) {
    if (pending.length >= 4) { toast("4 pièces jointes maximum."); break; }
    const n = f.name.toLowerCase();
    try {
      if (f.type.startsWith("image/")) {
        pending.push({ kind: "image", name: f.name, dataUrl: await compressImage(f) });
      } else if (f.type === "application/pdf" || n.endsWith(".pdf")) {
        if (f.size > 10 * 1024 * 1024) { toast("PDF trop lourd (10 Mo maximum)."); continue; }
        pending.push({ kind: "pdf", name: f.name, data: await toB64(f), size: f.size });
      } else if (n.endsWith(".docx")) {
        pending.push({ kind: "text", name: f.name, text: (await readDocx(f)).slice(0, 40000), size: f.size });
      } else if (n.endsWith(".doc")) {
        toast("Le format .doc n’est pas pris en charge : enregistre le fichier en .docx.");
      } else if (f.size <= 1024 * 1024 && (f.type.startsWith("text/") || /\.(txt|md|csv|json|js|ts|html|css|py|php|java|xml|log|sql|sh|ya?ml)$/.test(n))) {
        pending.push({ kind: "text", name: f.name, text: (await f.text()).slice(0, 40000), size: f.size });
      } else {
        toast("Fichier non pris en charge : " + f.name);
      }
    } catch (e) { toast(e.message || "Fichier illisible."); }
  }
  renderChips();
}

/* ---------- Envoi ---------- */
const EDIT_RE = /(modifi|chang|transform|remplac|ajout|supprim|enl[eè]v|retir|am[ée]lior|retouch|mets|mettre|habill|d[ée]cor|arri[eè]re[- ]plan|\bfond\b|plage|restaurant|luminosit|posture|v[êe]tement|costume|robe|chemise|enhance|edit|remove|background|rends|pose|pays|ville|\blieu\b|voyage|\bFrance\b|\bParis\b)/i;
const NOEDIT_RE = /(d[ée]cri|analys|expliq|qu['’ ]est|que vois|\blis\b|traduis|r[ée]sum|combien|c['’]est quoi|identifie)/i;
const CREATE_RE = /((cr[ée]e|g[ée]n[èe]re|dessine|fabrique|produis|imagine|fais)[^.?!]{0,50}(image|photo|illustration|affiche|logo|dessin|paysage|portrait|visuel|banni[eè]re|poster|flyer))|((une?|des) (image|illustration|affiche|logo|visuel) (de|d['’]|du|pour))/i;

async function send(text, opts) {
  opts = opts || {};
  text = (text || "").trim();
  if (busy) return "";
  const atts = pending.splice(0); renderChips();
  if (!text && !atts.length) return "";
  if (!cur) newConv();
  busy = true; $("#inp").value = ""; autosize();

  const images = atts.filter(a => a.kind === "image").map(a => a.dataUrl);
  const pdfs = atts.filter(a => a.kind === "pdf").map(a => ({ mimeType: "application/pdf", data: a.data }));
  const texts = atts.filter(a => a.kind === "text");
  let message = text;
  texts.forEach(t => { message += "\n\n[Fichier : " + t.name + "]\n" + t.text; });

  // En mode vocal, on n'envoie que les derniers échanges : requête plus légère, réponse plus rapide
  const history = cur.msgs.filter(m => !m.error && m.content).slice(opts.voice ? -8 : -16).map(m => ({ role: m.role, content: m.content }));
  cur.msgs.push({ role: "user", content: text, images, files: atts.filter(a => a.kind !== "image").map(a => a.name) });
  if (cur.msgs.length === 1) cur.title = (text || atts[0].name).slice(0, 42);
  atts.forEach(a => lib.unshift({ id: uid(), type: a.kind === "image" ? "image-in" : "doc", name: a.name, date: Date.now(), conv: cur.id, data: a.kind === "image" ? a.dataUrl : undefined }));
  atts.forEach(() => {}); lib.slice(0, atts.length).forEach(it => idb.put("library", it));
  renderThread(); typing(true);

  let route = "chat";
  if (images.length) route = (EDIT_RE.test(text) && !NOEDIT_RE.test(text)) ? "image" : "chat";
  else if (!pdfs.length && !texts.length && CREATE_RE.test(text)) route = "image";

  let reply = "";
  try {
    let d;
    if (route === "image") {
      d = await api("/api/image", { message: text, images });
      cur.msgs.push({ role: "assistant", content: d.reply, image: d.image });
      const it = { id: uid(), type: "image", name: (text || "Image").slice(0, 50), date: Date.now(), conv: cur.id, data: d.image };
      lib.unshift(it); idb.put("library", it);
      reply = "";
    } else {
      const msg = { role: "assistant", content: "" };
      let first = true, raf = 0;
      const upd = () => {
        raf = 0;
        const els = document.querySelectorAll("#thread .m .ai");
        const el = els[els.length - 1];
        if (el) el.innerHTML = md(msg.content);
        scrollDown();
      };
      try {
        reply = await apiStream({ message: message || text, history, images, files: pdfs, voice: !!opts.voice, code: !!cur.code }, t => {
          msg.content += t;
          if (opts.onText) opts.onText(t);
          if (first) { first = false; typing(false); cur.msgs.push(msg); renderThread(); }
          else if (!raf) raf = requestAnimationFrame(upd);
        });
      } catch (e) {
        if (userAbort) { reply = msg.content; }   // interruption voulue par l'utilisateur : on garde ce qui a été dit
        else if (first) { cur.msgs.push({ role: "assistant", content: "⚠️ " + (e.message || "Erreur inconnue."), error: true }); reply = ""; }
        else { msg.content += "\n\n⚠️ " + (e.message || "Erreur inconnue."); reply = ""; }
      }
    }
  } catch (e) {
    cur.msgs.push({ role: "assistant", content: "⚠️ " + (e.message || "Erreur inconnue."), error: true });
  }
  typing(false); busy = false;
  renderThread(); await saveCur();
  return reply;
}

/* ---------- Dictée (microphone) ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let dict = null;
function toggleMic() {
  if (!SR) return toast("La dictée vocale n’est pas disponible sur ce navigateur. Utilise Chrome.");
  if (dict) { dict.stop(); return; }
  const r = new SR(); r.lang = S.lang; r.interimResults = true; r.continuous = false;
  const inp = $("#inp"), base = inp.value ? inp.value.trim() + " " : "";
  r.onresult = e => {
    let t = ""; for (const x of e.results) t += x[0].transcript;
    inp.value = base + t; autosize();
  };
  r.onerror = e => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") toast("Autorise le microphone dans les réglages du navigateur.");
    else if (e.error === "network") toast("La dictée demande une connexion Internet.");
    else if (e.error === "no-speech") toast("Je n’ai rien entendu.");
  };
  r.onend = () => { dict = null; $("#micBtn").classList.remove("on"); if ($("#inp").value.trim() || pending.length) send($("#inp").value); };
  dict = r; $("#micBtn").classList.add("on");
  try { r.start(); } catch { dict = null; $("#micBtn").classList.remove("on"); }
}

/* ---------- Synthèse vocale ---------- */
let speakTok = 0, voiceCache = null;
function plain(t) {
  return String(t).replace(/```[\s\S]*?```/g, " (code) ").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_#`>|~]/g, "").replace(/\s+/g, " ").trim();
}
function pickVoice() {
  const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
  const key = S.voice + "|" + S.lang + "|" + vs.length;
  if (voiceCache && voiceCache.key === key) return voiceCache.v;
  let v = null;
  if (S.voice) v = vs.find(x => x.voiceURI === S.voice) || null;
  if (!v) v = vs.find(x => x.lang === S.lang) || vs.find(x => x.lang && x.lang.startsWith(S.lang.slice(0, 2))) || null;
  voiceCache = { key, v };
  return v;
}
function speak(text, done) {
  const syn = window.speechSynthesis;
  if (!syn) { toast("La lecture vocale n’est pas disponible."); done && done(); return; }
  syn.cancel();
  const tok = ++speakTok;
  const parts = plain(text).match(/[^.!?;:\n]+[.!?;:]?/g) || [];
  const chunks = []; let c = "";
  parts.forEach(p => { if ((c + p).length > 170) { if (c) chunks.push(c); c = p; } else c += p; });
  if (c.trim()) chunks.push(c);
  let i = 0;
  const next = () => {
    if (tok !== speakTok) return;
    if (i >= chunks.length) { done && done(); return; }
    const u = new SpeechSynthesisUtterance(chunks[i++]);
    u.lang = S.lang; u.rate = S.rate; u.volume = S.volume;
    const v = pickVoice(); if (v) u.voice = v;
    u.onend = next; u.onerror = next; syn.speak(u);
  };
  next();
}
function stopSpeaking() { speakTok++; if (window.speechSynthesis) speechSynthesis.cancel(); }

/* Lecture au fil de l'eau : la première phrase est dite dès qu'elle est reçue,
   et toutes les phrases suivantes sont mises en file d'attente directement dans la synthèse vocale
   (pas de pause entre les phrases). */
function voiceStreamer() {
  const tok = ++speakTok;
  let buf = "", pend = 0, fin = false, onDone = null, called = false, started = false, firstOut = false;
  const check = () => {
    if (tok !== speakTok) return;
    if (fin && pend === 0 && !called) { called = true; onDone && onDone(); }
  };
  const say = t => {
    const p = plain(t); if (!p) return;
    V.spoken += " " + p;
    const v = pickVoice();
    (p.match(/.{1,170}(\s|$)/g) || [p]).forEach(x => {
      x = x.trim(); if (!x) return;
      const u = new SpeechSynthesisUtterance(x);
      u.lang = S.lang; u.rate = S.rate; u.volume = S.volume;
      if (v) u.voice = v;
      pend++;
      u.onend = u.onerror = () => { pend = Math.max(0, pend - 1); check(); };
      speechSynthesis.speak(u);
    });
    firstOut = true;
    if (!started) { started = true; setPhase("speak"); }
  };
  return {
    push(t) {
      if (tok !== speakTok || !window.speechSynthesis) return;
      buf += t;
      const re = firstOut ? /[.!?…:\n]\s/g : /[.!?…,;:\n]\s/g;
      let m, cut = -1;
      while ((m = re.exec(buf))) cut = m.index + 1;
      if (cut >= (firstOut ? 1 : 12)) { say(buf.slice(0, cut)); buf = buf.slice(cut); }
      else if (!firstOut && buf.length > 60) {
        const c = buf.lastIndexOf(" ");
        if (c > 25) { say(buf.slice(0, c)); buf = buf.slice(c); }
      } else if (firstOut && buf.length > 140) {
        const c = buf.lastIndexOf(", "), c2 = buf.lastIndexOf(" "), k = c > 40 ? c + 1 : c2;
        if (k > 40) { say(buf.slice(0, k)); buf = buf.slice(k); }
      }
    },
    finish(cb) {
      if (tok !== speakTok) return;
      onDone = cb; fin = true;
      if (buf.trim()) say(buf);
      buf = "";
      check();
    }
  };
}

/* ---------- Conversation vocale mains libres ---------- */
const V = { on: false, rec: null, mic: null, starting: false, phase: "listen", spoken: "", carry: "", carryT: null };
/* Réglages de vitesse (en millisecondes) :
   endListen : silence qui marque la fin de ta phrase
   endOther  : idem pendant que l'IA réfléchit ou parle
   minSpeech : durée minimale d'une parole prise en compte
   bargeMs   : durée de voix qui coupe la réponse de l'IA
   carryMs   : attente maximale si ta phrase semble inachevée */
const VT = { endListen: 750, endOther: 600, minSpeech: 220, minBlob: 1500, bargeMs: 500, carryMs: 1700 };
const VLAB = { listen: "Écoute…", think: "Réflexion…", speak: "Réponse vocale", pause: "En pause", stop: "Arrêt" };
const STOP_RE = /^\W*(arr[êe]t\w*|stop|tais[- ]?toi|silence|[çc]a suffit|attends?|attendez|pause)/i;
const END_RE = /(fin de (la )?conversation|termine[rz]? la conversation|au revoir|quitte|c['’]est fini|on arr[êe]te tout)/i;
const HES = new Set(["euh", "heu", "hum", "et", "mais", "donc", "alors", "ou", "que", "qui", "de", "du", "des", "le", "la", "les", "un", "une", "au", "en", "pour", "avec", "comme", "si", "quand", "dans", "sur", "mon", "ma", "mes", "ce", "cette", "puis", "ensuite", "je", "tu", "il", "elle", "nous", "vous", "ils", "elles"]);
const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\u0600-\u06ff\s]/g, " ").split(/\s+/).filter(Boolean);
function isEnd(t) { t = (t || "").trim(); return !!t && t.split(/\s+/).length <= 6 && END_RE.test(t); }
function isEcho(t) {            // ce que le micro entend est-il juste la voix de l'assistant ?
  const w = norm(t); if (!w.length) return true;
  const sp = new Set(norm(V.spoken));
  if (w.length < 2) return sp.has(w[0]) && w[0].length > 3;
  return w.filter(x => sp.has(x)).length / w.length >= 0.6;
}
function incomplete(t) {        // la phrase semble-t-elle inachevée ? (« euh », « et », « mais »…)
  t = (t || "").trim();
  if (!t || /[.?!»"]$/.test(t)) return false;
  if (/[,…]$/.test(t)) return true;
  const w = norm(t); if (!w.length) return false;
  return HES.has(w[w.length - 1]) || w.slice(-2).join(" ") === "parce que";
}
function vstate(s) { $("#voiceov").dataset.state = s; $("#vlabel").textContent = VLAB[s]; }
function isStop(t) { t = (t || "").trim(); return !!t && t.split(/\s+/).length <= 4 && STOP_RE.test(t); }
function setPhase(p) { V.phase = p; vstate(p); }
function voiceStart() {
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) return toast("La conversation vocale n’est pas disponible sur ce navigateur. Utilise Chrome.");
  if (!cur) newConv();
  V.on = true; V.carry = ""; clearTimeout(V.carryT); V.spoken = "";
  $("#voiceov").hidden = false; setPhase("listen"); ensureRec();
  // Préchauffage : ouvre la connexion au serveur et réveille la voix de synthèse
  try { fetch(API_BASE + "/api/health", { cache: "no-store" }).catch(() => {}); } catch {}
  try {
    if (window.speechSynthesis) {
      pickVoice();
      const w = new SpeechSynthesisUtterance(" "); w.volume = 0; w.lang = S.lang;
      speechSynthesis.speak(w);
    }
  } catch {}
}
function voiceStop() {
  V.on = false; clearTimeout(V.carryT); V.carry = "";
  stopSpeaking(); stopMic();
  if (V.rec) { const r = V.rec; V.rec = null; try { r.abort(); } catch {} }
  vstate("stop"); $("#voiceov").hidden = true;
}
function ensureRec() { if (V.on && !V.rec) startRec(); }

/* Écoute silencieuse : le téléphone enregistre ta voix (aucun bip de Chrome),
   détecte la fin de ta phrase, puis le serveur la transcrit. */
function blobToB64(blob) {
  return new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(",")[1]); f.onerror = rej; f.readAsDataURL(blob); });
}
async function transcribe(blob) {
  const audio = await blobToB64(blob);
  const mimeType = (blob.type || "audio/webm").split(";")[0];
  const r = await fetch(API_BASE + "/api/transcribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ audio, mimeType, lang: S.lang }) });
  let d; try { d = await r.json(); } catch { throw new Error("Réponse invalide du serveur."); }
  if (!r.ok || d.success === false) throw new Error(d.error || "Transcription impossible.");
  return d.text || "";
}
function stopMic() {
  const m = V.mic; V.mic = null; if (!m) return;
  m.dead = true; cancelAnimationFrame(m.raf);
  try { if (m.rec && m.rec.state !== "inactive") m.rec.stop(); } catch {}
  try { m.stream.getTracks().forEach(t => t.stop()); } catch {}
  try { m.ctx.close(); } catch {}
}
function flushCarry() {           // la phrase en attente n'a pas été complétée : on l'envoie telle quelle
  const c = V.carry; V.carry = ""; clearTimeout(V.carryT);
  if (c && V.on) { abortChat(); stopSpeaking(); handleVoice(c); }
}
async function startRec() {
  if (V.starting || V.mic) return;
  V.starting = true;
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); }
  catch { V.starting = false; toast("Autorise le microphone dans les réglages du navigateur."); voiceStop(); return; }
  V.starting = false;
  if (!V.on) { stream.getTracks().forEach(t => t.stop()); return; }

  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC(), src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser();
  an.fftSize = 1024; src.connect(an);
  const buf = new Uint8Array(an.fftSize);
  const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || "";
  const m = { stream, ctx, rec: null, raf: 0, dead: false };
  V.mic = m;

  let rec = null, chunks = [], speaking = false, speechStart = 0, lastVoice = 0, noise = 0.012, interrupted = false, bargeT = 0, t0 = performance.now();
  const startUtt = () => {
    if (rec) return;
    chunks = [];
    const o = type ? { mimeType: type, audioBitsPerSecond: 32000 } : { audioBitsPerSecond: 32000 };
    try { rec = new MediaRecorder(stream, o); } catch { rec = new MediaRecorder(stream); }
    m.rec = rec;
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.start(200);
  };
  const endUtt = (send) => {
    const wasInt = interrupted;
    const r = rec; rec = null; m.rec = null;
    if (!r || r.state === "inactive") return;
    r.onstop = async () => {
      const blob = new Blob(chunks, { type: r.mimeType || type || "audio/webm" }); chunks = [];
      if (!send || m.dead || !V.on || blob.size < VT.minBlob) return;
      let text = "";
      try { text = await transcribe(blob); }
      catch (e) { if (V.on) { toast(e.message || "Transcription impossible."); if (V.phase === "think") setPhase("listen"); } return; }
      text = (text || "").trim();
      if (!V.on) return;
      if (!text) { if (V.phase === "think") setPhase("listen"); return; }

      const stopW = isStop(text);
      // Ce que le micro a entendu n'est que la voix de FERIDE AI : on l'ignore
      if (wasInt && !stopW && isEcho(text)) return;

      // Suite d'une phrase restée en attente
      clearTimeout(V.carryT);
      const had = V.carry; V.carry = "";
      if (had) text = (had + " " + text).trim();

      if (isEnd(text)) { voiceStop(); return; }
      if (stopW && !had) {
        if (V.phase === "listen" && !wasInt) voiceStop();
        else { abortChat(); stopSpeaking(); setPhase("listen"); }
        return;
      }
      // Phrase inachevée (« euh », « et », « mais »…) : on attend la suite avant de répondre
      if (incomplete(text)) {
        if (V.phase !== "listen") { abortChat(); stopSpeaking(); setPhase("listen"); }
        V.carry = text; V.carryT = setTimeout(flushCarry, VT.carryMs);
        return;
      }
      abortChat(); stopSpeaking(); handleVoice(text);
    };
    try { r.stop(); } catch {}
  };

  const tick = () => {
    if (m.dead || V.mic !== m) return;
    an.getByteTimeDomainData(buf);
    let s = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; s += v * v; }
    const rms = Math.sqrt(s / buf.length), now = performance.now();
    if (now - t0 < 400) noise = Math.max(noise, Math.min(rms * 1.5, 0.03));
    const inSpeak = V.phase === "speak";
    let talking = inSpeak ? rms > Math.max(noise * 3.2, 0.06) : rms > Math.max(noise * 2.4, 0.022);
    if (inSpeak && !S.barge) talking = false;     // écoute coupée pendant la réponse (réglage)

    // Interruption à la voix : si tu parles franchement par-dessus FERIDE AI, elle se tait aussitôt
    if (inSpeak && S.barge) {
      if (rms > Math.max(noise * 4, 0.085)) {
        if (!bargeT) bargeT = now;
        else if (now - bargeT > VT.bargeMs) { bargeT = 0; abortChat(); stopSpeaking(); setPhase("listen"); }
      } else bargeT = 0;
    } else bargeT = 0;

    if (talking) {
      lastVoice = now;
      if (!speaking) { speaking = true; speechStart = now; interrupted = V.phase !== "listen"; startUtt(); }
    } else if (speaking && now - lastVoice > (V.phase === "listen" ? VT.endListen : VT.endOther)) {
      speaking = false;
      endUtt(lastVoice - speechStart > VT.minSpeech);
    }
    if (speaking && now - speechStart > 45000) { speaking = false; endUtt(true); }
    if (!speaking && !talking && V.phase === "listen" && !rec) noise = noise * 0.995 + Math.min(rms, 0.04) * 0.005;
    m.raf = requestAnimationFrame(tick);
  };
  m.raf = requestAnimationFrame(tick);
}
async function handleVoice(text) {
  if (busy) { abortChat(); for (let k = 0; k < 40 && busy; k++) await new Promise(x => setTimeout(x, 50)); }
  V.spoken = "";
  setPhase("think");
  if (!window.speechSynthesis) { await send(text, { voice: true }); if (V.on) { setPhase("listen"); ensureRec(); } return; }
  const vs = voiceStreamer();
  await send(text, { voice: true, onText: t => vs.push(t) });
  if (!V.on) return;
  vs.finish(() => { if (V.on) { setPhase("listen"); ensureRec(); } });
}

/* ---------- Pages secondaires ---------- */
let view = "chat";
function show(v) {
  view = v;
  const chat = v === "chat";
  $("#view-chat").classList.toggle("on", chat);
  $("#view-page").classList.toggle("on", !chat);
  document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.v === v));
  if (!chat) renderPage(v);
}
function startWith(text, code) {
  newConv(code); show("chat"); renderThread(); renderConvs();
  const inp = $("#inp"); inp.value = text; autosize(); inp.focus();
}
function renderPage(v) {
  const p = $("#page");
  if (v === "images") {
    const imgs = lib.filter(x => x.type === "image");
    p.innerHTML = "<h2>Images</h2>" + (imgs.length
      ? '<div class="grid">' + imgs.map(x => '<div class="it"><img src="' + x.data + '" alt=""><div class="cap">' + esc(x.name) +
        '<br><a class="dl" data-libdl="' + x.id + '">Télécharger</a></div></div>').join("") + "</div>"
      : '<p class="hint">Aucune image pour le moment. Demande à FERIDE AI de créer une image ou de modifier une photo : le résultat sera enregistré ici.</p>');
  } else if (v === "library") {
    p.innerHTML = '<h2>Bibliothèque personnelle</h2><label class="field"><input type="search" id="libq" placeholder="Rechercher un fichier, une image, un projet"></label><div class="list" id="libl"></div>';
    const draw = () => {
      const q = ($("#libq").value || "").toLowerCase();
      const rows = [
        ...lib.filter(x => x.name.toLowerCase().includes(q)).map(x => ({ icon: x.type === "doc" ? "📄" : "🖼️", t: x.name, s: x.type === "doc" ? "Document importé" : x.type === "image" ? "Image générée" : "Photo importée", cid: x.conv })),
        ...convs.filter(c => c.code && c.title.toLowerCase().includes(q)).map(c => ({ icon: "💻", t: c.title, s: "Projet", cid: c.id }))
      ];
      $("#libl").innerHTML = rows.length ? rows.map(r => '<div class="row"><span>' + r.icon + '</span><div class="g"><b>' + esc(r.t) + "</b><span>" + r.s +
        '</span></div>' + (r.cid && convs.some(c => c.id === r.cid) ? '<button class="btn alt" data-open="' + r.cid + '">Ouvrir</button>' : "") + "</div>").join("")
        : '<p class="hint">Rien à afficher.</p>';
    };
    draw(); $("#libq").addEventListener("input", draw);
  } else if (v === "projects") {
    const pr = convs.filter(c => c.code);
    p.innerHTML = '<h2>Projets — FERIDE CODE</h2><p class="hint">Crée un projet pour obtenir du code complet, avec le chemin de chaque fichier.</p><div class="row2"><button class="btn" data-newproj>Nouveau projet</button></div><div class="list">' +
      (pr.length ? pr.map(c => '<div class="row"><span>💻</span><div class="g"><b>' + esc(c.title) + "</b><span>" + new Date(c.updated).toLocaleDateString() + '</span></div><button class="btn alt" data-open="' + c.id + '">Ouvrir</button></div>').join("") : '<p class="hint">Aucun projet pour le moment.</p>') + "</div>";
  } else if (v === "comm") {
    const T = [["Écrire un e-mail", "Rédige un e-mail professionnel : "], ["Message WhatsApp", "Rédige un message court et poli : "], ["Traduire un texte", "Traduis ce texte : "], ["Résumer un texte", "Résume ce texte : "], ["Corriger un texte", "Corrige l’orthographe et le style : "], ["Lettre officielle", "Rédige une lettre officielle : "]];
    p.innerHTML = '<h2>Communication</h2><p class="hint">Choisis un modèle, puis complète ta demande.</p><div class="cards">' + T.map((t, i) => '<button class="card" data-tpl="' + i + '"><b>' + t[0] + "</b></button>").join("") + "</div>";
    p._T = T;
  } else if (v === "explore") {
    const T = [["Informatique", "Explique-moi les bases de l’informatique, étape par étape."], ["Réseaux", "Explique comment fonctionne un réseau local (IP, DNS, routeur)."], ["Linux", "Donne-moi les 20 commandes Linux essentielles avec des exemples."], ["Programmation", "Aide-moi à apprendre JavaScript en partant de zéro."], ["Android et APK", "Explique comment transformer un site PWA en application Android (APK)."], ["Intelligence artificielle", "Explique simplement comment fonctionne une IA comme toi."], ["Électronique", "Explique les bases de l’électronique : tension, courant, résistance."], ["Cybersécurité défensive", "Donne les bonnes pratiques pour protéger un ordinateur et un compte."]];
    p.innerHTML = '<h2>Explorer</h2><div class="cards">' + WELCOME.map((c, i) => '<button class="card" data-card="' + i + '"><b>' + c[0] + "</b><span>" + c[1] + "</span></button>").join("") + T.map((t, i) => '<button class="card" data-exp="' + i + '"><b>' + t[0] + "</b></button>").join("") + "</div>";
    p._T = T;
  } else if (v === "settings") {
    const langs = [["fr-FR", "Français"], ["en-US", "English"], ["ar-SA", "العربية"], ["es-ES", "Español"], ["pt-BR", "Português"], ["de-DE", "Deutsch"], ["it-IT", "Italiano"]];
    const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
    p.innerHTML = "<h2>Paramètres</h2>" +
      '<label class="field"><span>Langue (dictée et voix)</span><select id="sLang">' + langs.map(l => '<option value="' + l[0] + '"' + (S.lang === l[0] ? " selected" : "") + ">" + l[1] + "</option>").join("") + "</select></label>" +
      '<label class="field"><span>Voix</span><select id="sVoice"><option value="">Automatique</option>' + vs.filter(v => v.lang.startsWith(S.lang.slice(0, 2))).map(v => '<option value="' + esc(v.voiceURI) + '"' + (S.voice === v.voiceURI ? " selected" : "") + ">" + esc(v.name) + "</option>").join("") + "</select></label>" +
      '<label class="field"><span>Vitesse de la voix</span><input type="range" id="sRate" min="0.6" max="1.6" step="0.1" value="' + S.rate + '"></label>' +
      '<label class="field"><span>Volume</span><input type="range" id="sVol" min="0" max="1" step="0.1" value="' + S.volume + '"></label>' +
      '<label class="field"><span><input type="checkbox" id="sBarge"' + (S.barge ? " checked" : "") + '> Écouter pendant que FERIDE AI parle (pour pouvoir l’interrompre). À décocher si tu utilises le haut-parleur et que FERIDE AI s’interrompt toute seule.</span></label>' +
      '<div class="row2"><button class="btn alt" id="sTest">Tester la voix</button></div>' +
      '<h2>À propos</h2><p class="hint">FERIDE AI — interface v' + VERSION_UI + (S._ver ? " — serveur v" + esc(S._ver) : "") + "</p>";
    $("#sLang").onchange = e => { S.lang = e.target.value; S.voice = ""; saveSettings(); renderPage("settings"); };
    $("#sVoice").onchange = e => { S.voice = e.target.value; saveSettings(); };
    $("#sRate").oninput = e => { S.rate = +e.target.value; saveSettings(); };
    $("#sVol").oninput = e => { S.volume = +e.target.value; saveSettings(); };
    $("#sBarge").onchange = e => { S.barge = e.target.checked; saveSettings(); };
    $("#sTest").onclick = () => speak("Bonjour, je suis FERIDE AI.");
  } else if (v === "space") {
    p.innerHTML = "<h2>Mon espace</h2>" +
      '<div class="list"><div class="row"><div class="g"><b>' + convs.length + " discussion(s)</b><span>enregistrées sur cet appareil</span></div></div>" +
      '<div class="row"><div class="g"><b>' + lib.filter(x => x.type === "image").length + " image(s)</b><span>générées</span></div></div>" +
      '<div class="row"><div class="g"><b>' + lib.filter(x => x.type === "doc").length + " document(s)</b><span>importés</span></div></div></div>" +
      '<p class="hint">Tes données restent sur cet appareil. Les messages sont envoyés au serveur FERIDE AI uniquement pour obtenir une réponse.</p>' +
      '<div class="row2"><button class="btn alt" id="exp">Exporter mes discussions</button><button class="btn danger" id="wipe">Supprimer toutes mes données</button></div>';
    $("#exp").onclick = () => download("feride-ai-export.json", "data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(convs.map(c => ({ titre: c.title, date: new Date(c.updated).toISOString(), messages: c.msgs.map(m => ({ role: m.role, texte: m.content })) })), null, 2)));
    $("#wipe").onclick = async () => {
      if (!confirm("Supprimer toutes les discussions, images et documents de cet appareil ?")) return;
      convs = []; lib = []; cur = null; await idb.clear("convs"); await idb.clear("library");
      renderConvs(); toast("Données supprimées."); renderPage("space");
    };
  } else { p.innerHTML = ""; }
}

/* ---------- Événements ---------- */
const inp = $("#inp");
const VOICE_SVG = '<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/>', SEND_SVG = '<path d="M12 19V5M5 12l7-7 7 7"/>';
function updateMain() {
  const has = inp.value.trim().length > 0 || pending.length > 0, b = $("#voiceBtn"), m = has ? "send" : "voice";
  if (b.dataset.m === m) return;
  b.dataset.m = m; b.querySelector("svg").innerHTML = has ? SEND_SVG : VOICE_SVG;
  b.setAttribute("aria-label", has ? "Envoyer" : "Conversation vocale");
}
function autosize() { inp.style.height = "auto"; inp.style.height = Math.min(inp.scrollHeight, 120) + "px"; updateMain(); }
inp.addEventListener("input", autosize);
inp.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(inp.value); }
});
$("#attachBtn").onclick = () => $("#file").click();
$("#file").onchange = e => { addFiles(e.target.files); e.target.value = ""; };
$("#micBtn").onclick = toggleMic;
$("#voiceBtn").onclick = () => { if ($("#voiceBtn").dataset.m === "send") send(inp.value); else voiceStart(); };
$("#orb").onclick = voiceStop;

function side(open) { $("#side").classList.toggle("open", open); $("#scrim").classList.toggle("open", open); }
$("#menuBtn").onclick = () => side(true);
$("#scrim").onclick = () => side(false);

document.addEventListener("click", async e => {
  const t = e.target.closest("[data-v],[data-open],[data-ren],[data-del],[data-card],[data-rm],[data-act],[data-dl],[data-libdl],[data-copycode],[data-newproj],[data-tpl],[data-exp]");
  if (!t) return;
  const d = t.dataset;
  if (d.v) {
    side(false);
    if (d.v === "new") { newConv(false); show("chat"); renderThread(); renderConvs(); }
    else show(d.v);
  } else if (d.open) {
    const c = convs.find(x => x.id === d.open); if (!c) return;
    cur = c; side(false); show("chat"); renderThread(); renderConvs();
  } else if (d.ren) {
    const c = convs.find(x => x.id === d.ren); const n = c && prompt("Nouveau nom de la discussion :", c.title);
    if (n && n.trim()) { c.title = n.trim().slice(0, 60); await idb.put("convs", c); renderConvs(); }
  } else if (d.del) {
    const c = convs.find(x => x.id === d.del);
    if (c && confirm("Supprimer la discussion « " + c.title + " » ?")) {
      convs = convs.filter(x => x !== c); await idb.del("convs", c.id);
      if (cur === c) { cur = null; renderThread(); } renderConvs();
    }
  } else if (d.card !== undefined) {
    const w = WELCOME[+d.card][2];
    if (view !== "chat") show("chat");
    if (w === "@photo") $("#file").click();
    else if (w === "@code") { newConv(true); renderThread(); renderConvs(); inp.value = "Crée un projet : "; autosize(); inp.focus(); toast("Mode FERIDE CODE activé."); }
    else { inp.value = w; autosize(); inp.focus(); }
  } else if (d.rm !== undefined) {
    pending.splice(+d.rm, 1); renderChips();
  } else if (d.act) {
    const m = cur.msgs[+d.i]; if (!m) return;
    if (d.act === "copy") copyText(m.content); else speak(m.content);
  } else if (d.dl !== undefined) {
    const m = cur.msgs[+d.dl]; if (m && m.image) download("feride-image." + (m.image.includes("jpeg") ? "jpg" : "png"), m.image);
  } else if (d.libdl) {
    const x = lib.find(i => i.id === d.libdl); if (x) download("feride-image." + (x.data.includes("jpeg") ? "jpg" : "png"), x.data);
  } else if (t.hasAttribute("data-copycode")) {
    copyText(t.closest(".codeblk").querySelector("code").textContent);
  } else if (t.hasAttribute("data-newproj")) {
    const n = prompt("Nom du projet :"); if (n && n.trim()) { startWith("", true); cur.title = n.trim().slice(0, 42); inp.value = "Crée le projet « " + cur.title + " » : "; autosize(); }
  } else if (d.tpl !== undefined) {
    startWith($("#page")._T[+d.tpl][1]);
  } else if (d.exp !== undefined) {
    startWith($("#page")._T[+d.exp][1]);
  }
});

window.addEventListener("online", checkHealth);
window.addEventListener("offline", checkHealth);
if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => { voiceCache = null; if (view === "settings") renderPage("settings"); };

/* ---------- Démarrage ---------- */
(async function init() {
  newConv(false); renderThread();
  checkHealth(); setInterval(checkHealth, 60000);
  convs = (await idb.all("convs")); lib = (await idb.all("library")).sort((a, b) => b.date - a.date);
  renderConvs();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
</script>
</body>
</html>
