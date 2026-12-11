/* =====================================================================
   FERIDE AI — Module vocal v7.5
   Fichier : public/voice-v75.js
   À charger dans public/index.html, juste avant </body>, APRÈS le script principal :
       <script src="voice-v75.js"></script>
   Ne remplace rien : il surcharge seulement la partie conversation vocale de v7.4.
   Nouveautés :
   1. Interruption (barge-in) plus rapide : ~180 ms (seuil anti-écho conservé)
   2. Fin de parole adaptative : 500 à 800 ms selon tes pauses
   3. Coupure réseau : pause, reprise automatique, contexte conservé
   4. Écran maintenu allumé + reprise du micro au retour sur l'appli
   5. Mesures réelles (Paramètres) : début de réponse et interruption
   6. Mémoire vocale : 12 derniers échanges
   ===================================================================== */
(function () {
  "use strict";
  if (typeof V === "undefined" || typeof VT === "undefined") return;

  VT.bargeMs = 180;
  VT.endListen = 650;
  V.lat = { start: [], barge: [] };
  V.tEnd = 0;
  const keep = (a, v) => { a.push(Math.round(v)); if (a.length > 10) a.shift(); };
  const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0;
  const waitOnline = ms => new Promise(res => {
    if (navigator.onLine) return res(true);
    const on = () => { clearTimeout(t); res(true); };
    const t = setTimeout(() => { window.removeEventListener("online", on); res(false); }, ms);
    window.addEventListener("online", on, { once: true });
  });

  /* ---- mesure : fin de parole -> début de la voix de FERIDE ---- */
  const _setPhase = setPhase;
  setPhase = function (p) {
    if (p === "speak" && V.tEnd) { keep(V.lat.start, performance.now() - V.tEnd); V.tEnd = 0; }
    _setPhase(p);
  };

  /* ---- mémoire vocale : 12 derniers échanges ---- */
  const _apiStream = apiStream;
  apiStream = function (body, onChunk, onUser) {
    if (body && body.voice && cur) {
      let h = cur.msgs.filter(m => !m.error && m.content);
      if (!body.audio && h.length && h[h.length - 1].role === "user") h = h.slice(0, -1);
      body.history = h.slice(-12).map(m => ({ role: m.role, content: m.content }));
    }
    return _apiStream(body, onChunk, onUser);
  };

  /* ---- coupure réseau : pause puis reprise, sans perdre le contexte ---- */
  const _handleVoice = handleVoice;
  handleVoice = async function (text, aud) {
    const r = await _handleVoice(text, aud);
    if (!V.on || aud) return r;
    const last = cur.msgs[cur.msgs.length - 1];
    if (last && last.error && last.role === "assistant" && !navigator.onLine) {
      cur.msgs.pop();
      const u = cur.msgs[cur.msgs.length - 1];
      if (u && u.role === "user" && u.content === text) cur.msgs.pop();
      renderThread(); setPhase("pause");
      toast("Connexion perdue. Je reprends dès qu’elle revient.");
      if (await waitOnline(30000) && V.on) { toast("Connexion rétablie."); return _handleVoice(text, aud); }
      if (V.on) setPhase("listen");
    }
    return r;
  };
  window.addEventListener("offline", () => { if (V.on) toast("Connexion perdue : la conversation est conservée."); });
  window.addEventListener("online", () => { if (V.on && V.phase === "pause") setPhase("listen"); });

  /* ---- écoute : détection de la parole, fin adaptative, interruption rapide ---- */
  startRec = async function () {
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

    let rec = null, chunks = [], speaking = false, speechStart = 0, lastVoice = 0, noise = 0.012,
        interrupted = false, bargeT = 0, t0 = performance.now(), gapAt = 0, maxGap = 0, ema = 350;

    const startUtt = () => {
      if (rec) return;
      chunks = [];
      const o = type ? { mimeType: type, audioBitsPerSecond: 32000 } : { audioBitsPerSecond: 32000 };
      try { rec = new MediaRecorder(stream, o); } catch { rec = new MediaRecorder(stream); }
      m.rec = rec;
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.start(200);
    };
    const endUtt = ok => {
      const wasInt = interrupted, r = rec, endAt = lastVoice;
      rec = null; m.rec = null;
      if (maxGap > 0) { ema = ema * 0.7 + maxGap * 0.3; VT.endListen = Math.max(500, Math.min(800, Math.round(ema * 1.25 + 250))); }
      maxGap = 0; gapAt = 0;
      if (!r || r.state === "inactive") return;
      r.onstop = async () => {
        const blob = new Blob(chunks, { type: r.mimeType || type || "audio/webm" }); chunks = [];
        if (!ok || m.dead || !V.on || blob.size < VT.minBlob) return;
        V.tEnd = endAt;
        if (V.merge && V.phase === "listen" && !wasInt && !V.carry) {
          let aud;
          try { aud = { audio: await blobToB64(blob), mimeType: (blob.type || "audio/webm").split(";")[0] }; } catch { return; }
          const res = await handleVoice("", aud);
          if (res !== "failed") return;
          if (!navigator.onLine) {                       // réseau coupé : on attend puis on réessaie une fois
            setPhase("pause");
            if (await waitOnline(30000) && V.on) { setPhase("think"); const r2 = await handleVoice("", aud); if (r2 !== "failed") return; }
            else { if (V.on) setPhase("listen"); return; }
          }
          V.merge = false; setPhase("listen");
        }
        await legacyTurn(blob, wasInt);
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
      if (inSpeak && !S.barge) talking = false;

      if (inSpeak && S.barge) {
        if (rms > Math.max(noise * 4, 0.085)) {
          if (!bargeT) bargeT = now;
          else if (now - bargeT > VT.bargeMs) {
            const t1 = performance.now(); abortChat(); stopSpeaking(); setPhase("listen");
            keep(V.lat.barge, now - bargeT + (performance.now() - t1)); bargeT = 0;
          }
        } else bargeT = 0;
      } else bargeT = 0;

      if (talking) {
        lastVoice = now;
        if (!speaking) { speaking = true; speechStart = now; interrupted = V.phase !== "listen"; startUtt(); }
        else if (gapAt) { const g = now - gapAt; if (g > 120 && g < 1200) maxGap = Math.max(maxGap, g); gapAt = 0; }
      } else if (speaking) {
        if (!gapAt) gapAt = lastVoice;
        if (now - lastVoice > (V.phase === "listen" ? VT.endListen : VT.endOther)) {
          speaking = false; gapAt = 0;
          endUtt(lastVoice - speechStart > VT.minSpeech);
        }
      }
      if (speaking && now - speechStart > 45000) { speaking = false; endUtt(true); }
      if (!speaking && !talking && V.phase === "listen" && !rec) noise = noise * 0.995 + Math.min(rms, 0.04) * 0.005;
      m.raf = requestAnimationFrame(tick);
    };
    m.raf = requestAnimationFrame(tick);
  };

  /* ---- écran allumé + reprise du micro ---- */
  let wl = null;
  const lock = async () => {
    try { if (navigator.wakeLock && !wl) { wl = await navigator.wakeLock.request("screen"); wl.addEventListener("release", () => { wl = null; }); } } catch {}
  };
  const _voiceStart = voiceStart, _voiceStop = voiceStop;
  voiceStart = function () { _voiceStart(); if (V.on) lock(); };
  voiceStop = function () { _voiceStop(); try { if (wl) wl.release(); } catch {} wl = null; };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !V.on) return;
    lock();
    const m = V.mic;
    if (m && (m.stream.getTracks().some(t => t.readyState === "ended") || m.ctx.state === "closed")) { stopMic(); }
    else if (m && m.ctx.state === "suspended") { try { m.ctx.resume(); } catch {} }
    if (!V.mic) ensureRec();
  });

  /* ---- mesures réelles dans Paramètres ---- */
  const _renderPage = renderPage;
  renderPage = function (v) {
    _renderPage(v);
    if (v !== "settings") return;
    const d = document.createElement("div");
    const a = avg(V.lat.start), b = avg(V.lat.barge);
    d.innerHTML = "<h2>Mesures vocales (v7.5)</h2><p class=\"hint\">Début de réponse : " +
      (a ? a + " ms (objectif < 1200 ms)" : "pas encore mesuré") + "<br>Interruption : " +
      (b ? b + " ms (objectif < 200 ms)" : "pas encore mesurée") + "<br>Fin de parole : " + VT.endListen +
      " ms (adaptative)<br>Ces valeurs dépendent de ton réseau et du modèle.</p>";
    $("#page").appendChild(d);
  };
})();
