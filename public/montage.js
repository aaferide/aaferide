/* FERIDE AI — Montage vidéo et mini-séries (module autonome) */
(() => {
"use strict";
const FADE = 0.8;
let shots = [], running = false, stopFlag = false, lastUrl = "";

const css = document.createElement("style");
css.textContent = `
#mtg{position:fixed;inset:0;background:#fff;color:#111;z-index:50;overflow:auto;padding:calc(env(safe-area-inset-top,0px) + 12px) 14px calc(env(safe-area-inset-bottom,0px) + 30px)}
#mtg[hidden]{display:none}
#mtg .w{max-width:640px;margin:0 auto}
#mtg label{display:block;margin:12px 0;font-size:14px;color:#6b7280}
#mtg label input,#mtg label select{margin-top:5px}
#mtg input[type=file]{display:block;width:100%}
#mtg .shot{display:flex;gap:8px;align-items:center;margin:8px 0}
#mtg .shot canvas{width:64px;height:64px;object-fit:cover;border-radius:10px;flex:none}
#mtg .shot input{flex:1;min-width:0}
#mtg .shot button{width:36px;height:36px;flex:none}
#mtg #mCanvas,#mtg video{display:block;max-width:100%;max-height:50vh;margin:12px auto;background:#000;border-radius:12px}
#mtg .row2 [disabled]{opacity:.4}`;
document.head.appendChild(css);

const box = document.createElement("div");
box.id = "mtg"; box.hidden = true;
box.innerHTML = `<div class="w">
<div class="row2"><button class="btn alt" id="mClose">Fermer</button></div>
<h2>Montage vidéo</h2>
<label>Titre de la série<input type="text" id="mSerie" placeholder="Facultatif"></label>
<label>Numéro d’épisode<input type="text" id="mEp" inputmode="numeric" placeholder="Facultatif"></label>
<label>Photos ou scènes<input type="file" id="mPics" accept="image/*" multiple></label>
<div id="mList"></div>
<label>Format<select id="mFmt"><option value="h">Horizontal 1920 × 1080</option><option value="v">Vertical 1080 × 1920</option></select></label>
<label>Durée par scène sans voix off<select id="mDur"><option>3</option><option selected>4</option><option>6</option><option>8</option></select></label>
<label>Musique<input type="file" id="mMusic" accept="audio/*"></label>
<label>Voix off (la durée des scènes s’adapte à elle)<input type="file" id="mVoice" accept="audio/*"></label>
<div class="row2"><button class="btn" id="mGo">Créer la vidéo</button><button class="btn danger" id="mStop" disabled>Arrêter</button></div>
<p class="hint" id="mInfo">La création prend autant de temps que la vidéo. Garde cet écran ouvert.</p>
<canvas id="mCanvas" hidden></canvas>
<div id="mOut"></div></div>`;
document.body.appendChild(box);
const q = s => box.querySelector(s);

const navBtn = document.createElement("button");
navBtn.innerHTML = "🎬&nbsp; Montage vidéo";
const nav = document.getElementById("nav");
nav.insertBefore(navBtn, nav.querySelector('[data-v="settings"]'));
navBtn.onclick = () => { document.getElementById("scrim").click(); box.hidden = false; };
q("#mClose").onclick = () => { stopFlag = true; box.hidden = true; };
q("#mStop").onclick = () => { stopFlag = true; };

async function loadPic(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}
q("#mPics").onchange = async e => {
  for (const f of Array.from(e.target.files)) {
    try { shots.push({ img: await loadPic(f), text: "" }); }
    catch { q("#mInfo").textContent = "Photo illisible : " + f.name; }
  }
  e.target.value = ""; list();
};
function list() {
  const l = q("#mList"); l.textContent = "";
  shots.forEach((s, i) => {
    const row = document.createElement("div"); row.className = "shot";
    const t = document.createElement("input");
    t.type = "text"; t.placeholder = "Texte de la scène " + (i + 1); t.value = s.text;
    t.oninput = () => s.text = t.value;
    const up = document.createElement("button"); up.textContent = "↑"; up.setAttribute("aria-label", "Monter");
    up.onclick = () => { if (i) { [shots[i - 1], shots[i]] = [shots[i], shots[i - 1]]; list(); } };
    const del = document.createElement("button"); del.textContent = "×"; del.setAttribute("aria-label", "Retirer");
    del.onclick = () => { shots.splice(i, 1); list(); };
    row.append(s.img, t, up, del); l.appendChild(row);
  });
}

function wrap(g, text, max) {
  const lines = []; let line = "";
  text.split(/\s+/).forEach(w => {
    const test = line ? line + " " + w : w;
    if (line && g.measureText(test).width > max) { lines.push(line); line = w; } else line = test;
  });
  if (line) lines.push(line);
  return lines;
}
function caption(g, text, W, H, y, size) {
  if (!text) return;
  g.font = "700 " + size + "px system-ui, sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  const lines = wrap(g, text, W * 0.86), lh = size * 1.3, top = y - (lines.length - 1) * lh / 2;
  g.fillStyle = "rgba(0,0,0,.55)";
  g.fillRect(0, top - lh * 0.75, W, lines.length * lh + lh * 0.5);
  g.fillStyle = "#fff";
  lines.forEach((l, i) => g.fillText(l, W / 2, top + i * lh, W * 0.92));
}
/* Une scène : fond assombri, photo entière, zoom et déplacement doux, texte */
function scene(g, s, i, p, W, H) {
  const im = s.img;
  const place = (base, zoom, dx) => {
    const k = base * zoom, w = im.width * k, h = im.height * k;
    g.drawImage(im, (W - w) / 2 + dx, (H - h) / 2, w, h);
  };
  g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
  place(Math.max(W / im.width, H / im.height), 1.05, 0);
  g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, 0, W, H);
  const z = i % 2 ? 1.12 - 0.1 * p : 1.02 + 0.1 * p;
  place(Math.min(W / im.width, H / im.height), z, (i % 4 < 2 ? 1 : -1) * (p - 0.5) * W * 0.03);
  caption(g, s.text, W, H, H * 0.84, 56);
}
function frame(g, t, dur, title, W, H) {
  const i = Math.min(shots.length - 1, Math.floor(t / dur)), local = t - i * dur;
  const p = Math.min(1, local / dur);
  g.globalAlpha = 1;
  if (i > 0 && local < FADE) {
    const a = local / FADE;
    scene(g, shots[i - 1], i - 1, 1, W, H);
    g.save();
    const kind = i % 3;
    if (kind === 1) g.translate(W * (1 - a), 0);                       // glissement
    else {
      g.globalAlpha = a;                                               // fondu
      if (kind === 2) { const z = 1.15 - 0.15 * a; g.translate(W / 2, H / 2); g.scale(z, z); g.translate(-W / 2, -H / 2); }
    }
    scene(g, shots[i], i, p, W, H);
    g.restore();
  } else scene(g, shots[i], i, p, W, H);
  if (title && t < 3) caption(g, title, W, H, H * 0.14, 72);
}

q("#mGo").onclick = async () => {
  if (running) return;
  if (!shots.length) { q("#mInfo").textContent = "Ajoute au moins une photo."; return; }
  const cv = q("#mCanvas");
  if (!window.MediaRecorder || !cv.captureStream) { q("#mInfo").textContent = "Ce navigateur ne permet pas l’export. Utilise Chrome à jour."; return; }
  running = true; stopFlag = false;
  q("#mGo").disabled = true; q("#mStop").disabled = false; q("#mOut").textContent = "";
  let ac = null, stream = null, lock = null, rec = null;
  const sources = [];
  try {
    ac = new AudioContext(); await ac.resume();
    const read = async id => { const f = q(id).files[0]; return f ? ac.decodeAudioData(await f.arrayBuffer()) : null; };
    const music = await read("#mMusic"), voice = await read("#mVoice");
    const vert = q("#mFmt").value === "v", W = vert ? 1080 : 1920, H = vert ? 1920 : 1080;
    cv.width = W; cv.height = H; cv.hidden = false;
    const g = cv.getContext("2d");
    const dur = voice ? Math.max(1.5, voice.duration / shots.length) : +q("#mDur").value;
    const total = dur * shots.length;
    const ep = q("#mEp").value.trim();
    const title = [q("#mSerie").value.trim(), ep && "Épisode " + ep].filter(Boolean).join(" — ");
    frame(g, 0, dur, title, W, H);
    stream = cv.captureStream(30);
    if (music || voice) {
      const dest = ac.createMediaStreamDestination();
      const add = (buf, vol, loop) => {
        const s = ac.createBufferSource(), gain = ac.createGain();
        s.buffer = buf; s.loop = loop; gain.gain.value = vol;
        s.connect(gain); gain.connect(dest); gain.connect(ac.destination); sources.push(s);
      };
      if (music) add(music, voice ? 0.2 : 0.9, true);
      if (voice) add(voice, 1, false);
      stream.addTrack(dest.stream.getAudioTracks()[0]);
    }
    const type = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"]
      .find(x => MediaRecorder.isTypeSupported(x));
    rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8000000 });
    const chunks = [];
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise((res, rej) => { rec.onstop = res; rec.onerror = () => rej(new Error("Enregistrement impossible sur ce téléphone.")); });
    try { lock = await navigator.wakeLock.request("screen"); } catch {}
    rec.start(1000);
    sources.forEach(s => s.start());
    const t0 = performance.now();
    await new Promise(res => {
      const tick = () => {
        const t = (performance.now() - t0) / 1000;
        if (stopFlag || t >= total || rec.state === "inactive") return res();
        frame(g, t, dur, title, W, H);
        q("#mInfo").textContent = "Création : " + Math.round(t / total * 100) + " %";
        requestAnimationFrame(tick);
      };
      tick();
    });
    if (rec.state !== "inactive") rec.stop();
    await done;
    if (stopFlag) q("#mInfo").textContent = "Création arrêtée.";
    else {
      const ext = type.includes("mp4") ? "mp4" : "webm";
      const blob = new Blob(chunks, { type: type.split(";")[0] });
      if (lastUrl) URL.revokeObjectURL(lastUrl);
      lastUrl = URL.createObjectURL(blob);
      const v = document.createElement("video"); v.src = lastUrl; v.controls = true; v.playsInline = true;
      const a = document.createElement("a"); a.className = "btn"; a.textContent = "Télécharger la vidéo";
      a.href = lastUrl; a.download = "feride-" + (ep ? "episode-" + ep.replace(/\W/g, "") : "montage") + "." + ext;
      q("#mOut").append(v, a);
      q("#mInfo").textContent = "Vidéo prête (" + ext.toUpperCase() + ").";
    }
  } catch (e) {
    q("#mInfo").textContent = "Échec : " + (e.message || "erreur inconnue");
  } finally {
    sources.forEach(s => { try { s.stop(); } catch {} });
    if (stream) stream.getTracks().forEach(t => t.stop());
    if (ac) ac.close();
    if (lock) lock.release().catch(() => {});
    cv.hidden = true; running = false;
    q("#mGo").disabled = false; q("#mStop").disabled = true;
  }
};
})();

