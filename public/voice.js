/* FERIDE AI — public/voice-v75.js (correctif vocal pour index.html v7.6)
   - le micro enregistre AVANT que la parole soit détectée (début de phrase conservé)
   - le bruit ambiant est mesuré sans prendre votre voix pour du bruit
   - les pauses courtes coupent moins vos phrases
   - après un échec, le chemin vocal rapide est réessayé au tour suivant */
"use strict";

VT.endListen = 800;   // silence (ms) qui termine la phrase. Plus bas = plus rapide, mais coupe plus

startRec = async function () {
  if (V.starting || V.mic) return;
  V.starting = true;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
    });
  } catch {
    V.starting = false;
    toast("Autorise le microphone dans les réglages du navigateur.");
    voiceStop();
    return;
  }
  V.starting = false;
  if (!V.on) { stream.getTracks().forEach(t => t.stop()); return; }

  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  try { await ctx.resume(); } catch {}
  const an = ctx.createAnalyser();
  an.fftSize = 1024;
  ctx.createMediaStreamSource(stream).connect(an);
  const buf = new Uint8Array(an.fftSize);
  const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]
    .find(t => MediaRecorder.isTypeSupported(t)) || "";
  const m = { stream, ctx, rec: null, raf: 0, dead: false };
  V.mic = m;

  let chunks = [], recStart = 0, speaking = false, speechStart = 0, lastVoice = 0;
  let interrupted = false, bargeT = 0, lastPhase = V.phase, minRms = 1, noise = 0.012, calibrated = false;
  const t0 = performance.now();

  // Démarre un nouvel enregistrement ; l'ancien, s'il n'est pas envoyé, est jeté
  const fresh = () => {
    const old = m.rec;
    if (old && old.state !== "inactive") { old.onstop = null; try { old.stop(); } catch {} }
    const mine = [];
    const o = { audioBitsPerSecond: 32000 };
    if (type) o.mimeType = type;
    const r = new MediaRecorder(stream, o);
    r.ondataavailable = e => { if (e.data && e.data.size) mine.push(e.data); };
    r.start(200);
    m.rec = r; chunks = mine; recStart = performance.now();
  };

  const endUtt = send => {
    const wasInt = interrupted, r = m.rec, mine = chunks;
    m.rec = null;
    if (!r || r.state === "inactive") { fresh(); return; }
    r.onstop = async () => {
      const blob = new Blob(mine, { type: r.mimeType || type || "audio/webm" });
      if (!send || m.dead || !V.on || blob.size < VT.minBlob) return;
      if (V.merge && V.phase === "listen" && !wasInt && !V.carry) {
        let aud;
        try { aud = { audio: await blobToB64(blob), mimeType: blob.type.split(";")[0] }; } catch { return; }
        if (await handleVoice("", aud) !== "failed") return;
        setPhase("listen");
      }
      await legacyTurn(blob, wasInt);
      V.merge = true; V.nullU = 0;   // on réessaiera le chemin rapide
    };
    try { r.stop(); } catch {}
    fresh();                          // le micro reste prêt pour la suite
  };

  const tick = () => {
    if (m.dead || V.mic !== m) return;
    an.getByteTimeDomainData(buf);
    let s = 0;
    for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; s += v * v; }
    const rms = Math.sqrt(s / buf.length), now = performance.now();

    // Bruit de fond = niveau le plus bas entendu au début
    if (!calibrated) {
      if (rms > 0) minRms = Math.min(minRms, rms);
      if (now - t0 > 400) { noise = Math.min(0.03, Math.max(0.008, minRms * 1.5)); calibrated = true; }
    }
    const inSpeak = V.phase === "speak";
    let talking = inSpeak ? rms > Math.max(noise * 3.2, 0.06) : rms > Math.max(noise * 2.4, 0.022);
    if (inSpeak && !S.barge) talking = false;

    // Après la réponse, on jette l'audio qui contient la voix de FERIDE AI
    if (lastPhase === "speak" && V.phase !== "speak" && !speaking) fresh();

    if (inSpeak && S.barge && rms > Math.max(noise * 4, 0.085)) {
      if (!bargeT) bargeT = now;
      else if (now - bargeT > VT.bargeMs) { bargeT = 0; abortChat(); stopSpeaking(); setPhase("listen"); }
    } else bargeT = 0;
    lastPhase = V.phase;

    if (talking) {
      lastVoice = now;
      if (!speaking) { speaking = true; speechStart = now; interrupted = V.phase !== "listen"; }
    } else if (speaking && now - lastVoice > (V.phase === "listen" ? VT.endListen : VT.endOther)) {
      speaking = false;
      endUtt(lastVoice - speechStart > VT.minSpeech);
    }
    if (speaking && now - speechStart > 45000) { speaking = false; endUtt(true); }

    // Silence prolongé : on repart d'un enregistrement neuf pour garder l'envoi léger
    if (!speaking && now - recStart > (V.phase === "speak" ? 1500 : 4000)) fresh();

    m.raf = requestAnimationFrame(tick);
  };

  fresh();
  m.raf = requestAnimationFrame(tick);
};
