/* =====================================================================
   FERIDE AI — Module conversation vocale v1.0
   Fichier : public/voice.js   (NOUVEAU fichier, rien à supprimer)
   Rôle : écoute -> réflexion -> réponse parlée -> écoute, en boucle,
          avec gestion des silences, interruption à la voix, correction
          sans tout recommencer, réponse en streaming phrase par phrase.
   ===================================================================== */
(function () {
  'use strict';

  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var synth = window.speechSynthesis;

  var CFG = {
    lang: 'fr-FR',
    apiUrl: '/api/chat',
    silenceShortMs: 900,    // fin de phrase "normale"
    silenceLongMs: 1900,    // l'utilisateur hésite / phrase inachevée
    maxHistory: 20,         // nombre de messages gardés en mémoire
    stopWords: ['stop', 'arrête', 'arrete', 'arrêtez', 'arretez', 'tais-toi', 'tais toi', 'silence', 'ça suffit', 'ca suffit'],
    hesitation: ['euh', 'heu', 'hum', 'et', 'mais', 'donc', 'alors', 'ou', 'que', 'qui', 'de', 'du', 'des', 'le', 'la', 'les', 'un', 'une', 'à', 'a', 'au', 'en', 'pour', 'avec', 'parce', 'comme', 'si', 'quand', 'dans', 'sur', 'mon', 'ma', 'mes', 'ce', 'cette']
  };

  var S = {
    active: false,
    state: 'idle',          // idle | listening | thinking | speaking | paused
    rec: null,
    recRunning: false,
    buffer: '',             // ce que l'utilisateur est en train de dire
    finals: '',
    silenceTimer: null,
    history: [],
    ctrl: null,             // AbortController de la requête en cours
    spokenText: '',         // tout ce que l'IA est en train de dire (anti-écho)
    queued: 0,              // phrases en attente de lecture
    streamDone: true,
    fullReply: '',
    lastUser: '',
    voice: null,
    wake: null,
    opts: {}
  };

  /* ---------- utilitaires ---------- */
  function setState(s) {
    if (S.state === s) return;
    S.state = s;
    try { S.opts.onState && S.opts.onState(s); } catch (e) {}
    window.dispatchEvent(new CustomEvent('feride-voice-state', { detail: s }));
  }
  function err(msg) {
    try { S.opts.onError && S.opts.onError(msg); } catch (e) {}
    window.dispatchEvent(new CustomEvent('feride-voice-error', { detail: msg }));
  }
  function norm(t) {
    return (t || '').toLowerCase().replace(/[’']/g, ' ').replace(/[^a-zàâäçéèêëîïôöùûüÿœ0-9\s-]/gi, ' ').replace(/\s+/g, ' ').trim();
  }
  function words(t) { var n = norm(t); return n ? n.split(' ') : []; }
  function hasStopWord(t) {
    var n = ' ' + norm(t) + ' ';
    return CFG.stopWords.some(function (w) { return n.indexOf(' ' + norm(w) + ' ') !== -1; });
  }
  function isEcho(heard) {
    // vrai si tout ce qui est entendu fait partie de ce que l'IA est en train de dire
    var hw = words(heard);
    if (!hw.length) return true;
    var spoken = ' ' + norm(S.spokenText) + ' ';
    return hw.every(function (w) { return spoken.indexOf(' ' + w + ' ') !== -1; });
  }
  function cleanForSpeech(t) {
    return t
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`([^`]*)`/g, '$1')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/^\s*#{1,6}\s*/gm, '')
      .replace(/^\s*[-*•]\s+/gm, '')
      .replace(/^\s*\d+[.)]\s+/gm, '')
      .replace(/[*_~>|]/g, '')
      .replace(/https?:\/\/\S+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function trimHistory() {
    if (S.history.length > CFG.maxHistory) S.history = S.history.slice(-CFG.maxHistory);
  }

  /* ---------- voix de synthèse ---------- */
  function pickVoice() {
    var vs = synth ? synth.getVoices() : [];
    var lang = CFG.lang.toLowerCase();
    var short = lang.slice(0, 2);
    S.voice =
      vs.filter(function (v) { return v.lang && v.lang.toLowerCase() === lang && /google|natural|online/i.test(v.name); })[0] ||
      vs.filter(function (v) { return v.lang && v.lang.toLowerCase() === lang; })[0] ||
      vs.filter(function (v) { return v.lang && v.lang.toLowerCase().indexOf(short) === 0; })[0] || null;
  }
  if (synth) {
    pickVoice();
    if (synth.onvoiceschanged !== undefined) synth.onvoiceschanged = pickVoice;
  }

  /* ---------- lecture à voix haute (phrase par phrase) ---------- */
  function speakChunk(text) {
    var clean = cleanForSpeech(text);
    if (!clean || !synth) return;
    var u = new SpeechSynthesisUtterance(clean);
    u.lang = CFG.lang;
    if (S.voice) u.voice = S.voice;
    u.rate = 1.05;
    u.pitch = 1;
    S.spokenText += ' ' + clean;
    S.queued++;
    u.onstart = function () { if (S.active && S.state !== 'paused') setState('speaking'); };
    u.onend = u.onerror = function () { S.queued = Math.max(0, S.queued - 1); checkSpeechDone(); };
    synth.speak(u);
  }
  function checkSpeechDone() {
    if (!S.active) return;
    if (S.streamDone && S.queued === 0 && !synth.speaking) {
      S.spokenText = '';
      if (S.state !== 'paused') setState('listening');
      startRec();
    }
  }
  function stopSpeaking() {
    try { synth && synth.cancel(); } catch (e) {}
    S.queued = 0;
  }

  /* ---------- reconnaissance vocale ---------- */
  function buildRec() {
    var r = new SR();
    r.lang = CFG.lang;
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 1;

    r.onstart = function () { S.recRunning = true; };
    r.onend = function () {
      S.recRunning = false;
      // Android coupe la reconnaissance toute seule : on relance
      if (S.active && S.state !== 'paused') setTimeout(startRec, 150);
    };
    r.onerror = function (e) {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        err("Autorise le microphone pour parler avec FERIDE AI.");
        stop();
      }
      // 'no-speech' / 'aborted' : normal, onend relancera
    };
    r.onresult = onResult;
    return r;
  }
  function startRec() {
    if (!S.active || S.recRunning || S.state === 'paused') return;
    try { S.rec.start(); } catch (e) { /* déjà démarré */ }
  }

  function onResult(ev) {
    var interim = '', finalPart = '';
    for (var i = ev.resultIndex; i < ev.results.length; i++) {
      var t = ev.results[i][0].transcript;
      if (ev.results[i].isFinal) finalPart += t + ' '; else interim += t;
    }
    var heard = (finalPart + interim).trim();
    if (!heard) return;

    /* 1) L'IA parle : détecter une vraie interruption (et pas son propre écho) */
    if (S.state === 'speaking') {
      if (hasStopWord(heard)) { interrupt(true); return; }
      if (words(heard).length >= 2 && !isEcho(heard)) {
        interrupt(false);
        S.finals = '';
        S.buffer = '';
        // on continue ci-dessous : ce que l'utilisateur dit devient sa nouvelle phrase
      } else { return; }
    }

    /* 2) L'IA réfléchit : l'utilisateur complète / corrige -> on fusionne */
    if (S.state === 'thinking') {
      if (hasStopWord(heard)) { interrupt(true); return; }
      if (S.ctrl) { try { S.ctrl.abort(); } catch (e) {} }
      removeLastUserTurn();
      S.finals = S.lastUser ? S.lastUser + ' ' : '';
      S.buffer = '';
      setState('listening');
    }

    /* 3) Écoute normale */
    if (S.state === 'idle') return;
    if (finalPart) S.finals += finalPart;
    S.buffer = (S.finals + interim).trim();
    scheduleSubmit();
  }

  function scheduleSubmit() {
    clearTimeout(S.silenceTimer);
    var w = words(S.buffer);
    var last = w[w.length - 1] || '';
    var hesitating = w.length < 3 || CFG.hesitation.indexOf(last) !== -1;
    var delay = hesitating ? CFG.silenceLongMs : CFG.silenceShortMs;
    S.silenceTimer = setTimeout(function () {
      var text = S.buffer.trim();
      if (text) submit(text);
    }, delay);
  }

  /* ---------- interruption ---------- */
  function interrupt(silent) {
    clearTimeout(S.silenceTimer);
    if (S.ctrl) { try { S.ctrl.abort(); } catch (e) {} }
    stopSpeaking();
    S.streamDone = true;
    // on garde dans l'historique ce que l'IA avait déjà dit
    if (S.fullReply.trim()) {
      S.history.push({ role: 'assistant', content: S.fullReply.trim() });
      try { S.opts.onTurn && S.opts.onTurn('assistant', S.fullReply.trim()); } catch (e) {}
    }
    S.fullReply = '';
    S.spokenText = '';
    S.finals = '';
    S.buffer = '';
    setState('listening');
    if (silent) startRec();
  }
  function removeLastUserTurn() {
    for (var i = S.history.length - 1; i >= 0; i--) {
      if (S.history[i].role === 'user') { S.history.splice(i, 1); break; }
    }
  }

  /* ---------- envoi au Worker (streaming) ---------- */
  function extractDelta(j) {
    if (typeof j === 'string') return j;
    if (!j || typeof j !== 'object') return '';
    var v =
      j.text != null ? j.text :
      j.delta != null ? j.delta :
      j.response != null ? j.response :
      j.content != null ? j.content :
      (j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content) ||
      (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts &&
        j.candidates[0].content.parts.map(function (p) { return p.text || ''; }).join('')) || '';
    if (v && typeof v === 'object') return extractDelta(v);
    return typeof v === 'string' ? v : '';
  }

  function submit(text) {
    clearTimeout(S.silenceTimer);
    S.finals = '';
    S.buffer = '';
    S.lastUser = text;
    S.history.push({ role: 'user', content: text });
    trimHistory();
    try { S.opts.onTurn && S.opts.onTurn('user', text); } catch (e) {}
    setState('thinking');

    S.fullReply = '';
    S.spokenText = '';
    S.queued = 0;
    S.streamDone = false;

    var ctrl = new AbortController();
    S.ctrl = ctrl;

    var messages = S.history.slice();
    var body = S.opts.buildBody ? S.opts.buildBody(messages) : { messages: messages, mode: 'voice' };

    fetch(CFG.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal
    }).then(function (res) {
      if (!res.ok || !res.body) throw new Error('HTTP ' + res.status);
      var reader = res.body.getReader();
      var dec = new TextDecoder();
      var pending = '';     // texte pas encore lu à voix haute
      var lineBuf = '';
      var mode = null;      // 'plain' | 'sse'

      function flush(final) {
        // coupe sur la fin de phrase pour parler au plus tôt
        var re = /[^.!?…\n]+[.!?…]+["»)]?\s|[^\n]+\n/g;
        var m, last = 0;
        while ((m = re.exec(pending)) !== null) {
          speakChunk(m[0]);
          last = re.lastIndex;
        }
        pending = pending.slice(last);
        // phrase très longue sans ponctuation : on la lit quand même
        if (!final && pending.length > 220) {
          var cut = pending.lastIndexOf(',', 220);
          if (cut < 60) cut = 220;
          speakChunk(pending.slice(0, cut + 1));
          pending = pending.slice(cut + 1);
        }
        if (final && pending.trim()) { speakChunk(pending); pending = ''; }
      }
      function push(delta) {
        if (!delta) return;
        S.fullReply += delta;
        pending += delta;
        flush(false);
      }

      function pump() {
        return reader.read().then(function (r) {
          if (r.done) {
            if (mode === 'sse' && lineBuf.trim()) handleLine(lineBuf);
            flush(true);
            S.streamDone = true;
            if (S.fullReply.trim()) {
              S.history.push({ role: 'assistant', content: S.fullReply.trim() });
              trimHistory();
              try { S.opts.onTurn && S.opts.onTurn('assistant', S.fullReply.trim()); } catch (e) {}
              S.fullReply = '';
            }
            checkSpeechDone();
            return;
          }
          var chunk = dec.decode(r.value, { stream: true });
          if (mode === null) mode = (/^\s*(data:|event:|\{)/.test(chunk)) ? 'sse' : 'plain';
          if (mode === 'plain') {
            push(chunk);
          } else {
            lineBuf += chunk;
            var lines = lineBuf.split('\n');
            lineBuf = lines.pop();
            lines.forEach(handleLine);
          }
          return pump();
        });
      }
      function handleLine(line) {
        line = line.trim();
        if (!line || line.indexOf('event:') === 0 || line === 'data: [DONE]' || line === '[DONE]') return;
        if (line.indexOf('data:') === 0) line = line.slice(5).trim();
        if (line === '[DONE]') return;
        try { push(extractDelta(JSON.parse(line))); } catch (e) { push(line); }
      }
      return pump();
    }).catch(function (e) {
      if (e && e.name === 'AbortError') return;   // interruption volontaire
      S.streamDone = true;
      err("Je n'ai pas pu répondre. Réessaie dans un instant.");
      setState('listening');
      startRec();
    });
  }

  /* ---------- API publique ---------- */
  function start(opts) {
    if (S.active) return;
    if (!SR || !synth) {
      err("Ton navigateur ne gère pas la voix. Utilise Chrome sur Android.");
      return;
    }
    S.opts = opts || {};
    if (S.opts.lang) CFG.lang = S.opts.lang;
    if (S.opts.apiUrl) CFG.apiUrl = S.opts.apiUrl;
    if (Array.isArray(S.opts.history)) {
      S.history = S.opts.history.map(function (m) { return { role: m.role, content: m.content }; });
      trimHistory();
    }
    pickVoice();

    // Demande le micro avec annulation d'écho / réduction de bruit
    var gum = navigator.mediaDevices && navigator.mediaDevices.getUserMedia
      ? navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      : Promise.resolve(null);
    gum.then(function (stream) {
      if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
      S.active = true;
      S.rec = buildRec();
      S.finals = ''; S.buffer = '';
      setState('listening');
      startRec();
      try {
        if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { S.wake = l; }).catch(function () {});
      } catch (e) {}
    }).catch(function () {
      err("Autorise le microphone pour parler avec FERIDE AI.");
    });
  }

  function stop() {
    S.active = false;
    clearTimeout(S.silenceTimer);
    if (S.ctrl) { try { S.ctrl.abort(); } catch (e) {} }
    stopSpeaking();
    try { S.rec && S.rec.abort(); } catch (e) {}
    S.recRunning = false;
    try { S.wake && S.wake.release(); } catch (e) {}
    S.wake = null;
    S.finals = ''; S.buffer = ''; S.fullReply = ''; S.spokenText = '';
    setState('idle');
  }

  function pause() {
    if (!S.active) return;
    clearTimeout(S.silenceTimer);
    stopSpeaking();
    try { S.rec && S.rec.abort(); } catch (e) {}
    setState('paused');
  }
  function resume() {
    if (!S.active || S.state !== 'paused') return;
    setState('listening');
    startRec();
  }

  window.FerideVoice = {
    start: start,
    stop: stop,
    pause: pause,
    resume: resume,
    isActive: function () { return S.active; },
    getState: function () { return S.state; },
    getHistory: function () { return S.history.slice(); },
    config: CFG
  };
})();

