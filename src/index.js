   <!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#ffffff">
<title>FERIDE AI</title>
<style>
:root{--bg:#fff;--panel:#f7f7f8;--text:#202123;--muted:#777;--line:#e5e5e5;--accent:#0f7b6c;--user:#edf5f3}
[data-theme="dark"]{--bg:#212121;--panel:#303030;--text:#f5f5f5;--muted:#aaa;--line:#444;--accent:#20a58e;--user:#343b39}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font-family:Arial,sans-serif;height:100dvh;overflow:hidden}
button,textarea{font:inherit}button{cursor:pointer;color:inherit}
.app{height:100dvh;display:flex;flex-direction:column}
header{height:64px;flex-shrink:0;display:flex;align-items:center;justify-content:space-between;padding:0 15px;border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:10px;font-weight:bold}.logo{width:39px;height:39px;background:var(--accent);color:white;border-radius:13px;display:grid;place-items:center;font-size:20px}
.brand small{display:block;font-size:11px;font-weight:normal;color:var(--accent);margin-top:3px}
.top-actions{display:flex;gap:8px}.top-button,.action{border:1px solid var(--line);background:var(--panel);border-radius:50%;width:40px;height:40px;font-size:17px}
main{flex:1;overflow-y:auto;padding:24px 15px 20px;scroll-behavior:smooth}
.welcome{text-align:center;max-width:620px;margin:9vh auto 32px}.welcome-logo{width:66px;height:66px;margin:0 auto 17px;background:var(--accent);color:white;border-radius:22px;display:grid;place-items:center;font-size:29px;font-weight:bold}
.welcome h1{font-size:27px;margin:0 0 9px}.welcome p{color:var(--muted);font-size:14px}
.suggestions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:25px}
.suggestion{padding:13px;border:1px solid var(--line);background:var(--panel);color:var(--text);border-radius:15px;text-align:left;font-size:13px}
#messages{max-width:800px;margin:auto}.message{display:flex;gap:11px;margin:22px 0;align-items:flex-start}
.avatar{width:32px;height:32px;flex-shrink:0;border-radius:11px;background:var(--accent);color:white;display:grid;place-items:center;font-weight:bold;font-size:12px}
.message.user .avatar{background:#64748b}.bubble{max-width:calc(100% - 43px);line-height:1.65;font-size:15px;overflow-wrap:anywhere;white-space:pre-wrap}
.message.user .bubble{background:var(--user);padding:11px 14px;border-radius:15px}
.bubble img{max-width:100%;max-height:400px;border-radius:12px;display:block;margin-top:10px}
.message-tools{display:flex;gap:8px;margin-top:7px}.mini-button{border:0;background:transparent;color:var(--muted);font-size:12px;padding:5px}
.composer-area{padding:10px 13px max(12px,env(safe-area-inset-bottom));background:var(--bg);flex-shrink:0}
.composer{max-width:800px;margin:auto;border:1px solid var(--line);border-radius:22px;padding:9px;background:var(--panel)}
#prompt{width:100%;min-height:46px;max-height:140px;resize:none;border:0;outline:none;background:transparent;color:var(--text);padding:8px;font-size:15px}
.actions{display:flex;align-items:center;gap:6px}.action{border:0;background:transparent;width:39px;height:39px;font-size:19px}.action:hover{background:var(--bg)}.action svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;display:block;margin:auto}.send{margin-left:auto;background:var(--accent);color:white;font-size:20px}
.hint{text-align:center;color:var(--muted);font-size:10px;margin:7px 0 0}
#file{display:none}.preview{display:none;padding:7px;color:var(--muted);font-size:12px}.preview img{width:55px;height:55px;object-fit:cover;border-radius:9px}
#notice{max-width:800px;margin:0 auto 8px;color:var(--muted);font-size:12px;text-align:center;min-height:15px}
@media(max-width:500px){.welcome{margin-top:7vh}.welcome h1{font-size:24px}.suggestions{grid-template-columns:1fr 1fr}}
</style>
</head>
<body>
<div class="app">
<header>
  <div class="brand"><div class="logo">F</div><div>FERIDE AI<small id="status">Vérification de la connexion…</small></div></div>
  <div class="top-actions">
    <button class="top-button" id="newChat" title="Nouvelle discussion">＋</button>
    <button class="top-button" id="theme" title="Changer le thème">☾</button>
  </div>
</header>
<main id="main">
  <section class="welcome" id="welcome">
    <div class="welcome-logo">F</div>
    <h1>Comment puis-je vous aider ?</h1>
    <p>Posez une question, envoyez une photo ou demandez une création d’image.</p>
    <div class="suggestions">
      <button class="suggestion" data-prompt="Aide-moi à apprendre l’informatique étape par étape.">💻 Apprendre l’informatique</button>
      <button class="suggestion" data-prompt="Explique-moi comment fonctionne l’intelligence artificielle.">✨ Comprendre l’IA</button>
      <button class="suggestion" data-prompt="Aide-moi à résoudre un problème sur mon téléphone.">📱 Problème de téléphone</button>
      <button class="suggestion" data-prompt="Donne-moi un exercice de programmation pour débutant.">⌨️ Exercice de programmation</button>
    </div>
  </section>
  <div id="messages"></div>
</main>
<div class="composer-area">
  <div id="notice"></div>
  <div class="composer">
    <div class="preview" id="preview"></div>
    <textarea id="prompt" rows="1" placeholder="Écrivez votre message à FERIDE AI…"></textarea>
    <div class="actions">
      <button class="action" id="attach" title="Joindre une photo">＋</button>
      <button class="action" id="generate" title="Créer une image" aria-label="Créer une image"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/><path d="M16 3v6M13 6h6"/></svg></button>
      <button class="action" id="voice" title="Dicter un message" aria-label="Dicter un message"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg></button>
      <button class="action" id="speak" title="Désactiver la lecture vocale" aria-label="Désactiver la lecture vocale"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg></button>
      <button class="action send" id="send" title="Envoyer">↑</button>
    </div>
    <input id="file" type="file" accept="image/png,image/jpeg,image/webp">
  </div>
  <p class="hint">FERIDE AI peut faire des erreurs. Vérifiez les informations importantes.</p>
</div>
</div>
<script>
(() => {
  "use strict";
  const API = "";
  const $ = id => document.getElementById(id);
  const promptBox = $("prompt"), messagesBox = $("messages"), welcome = $("welcome");
  let history = [], selectedImage = null, busy = false, speechEnabled = true;

  try {
    const savedTheme = localStorage.getItem("feride-theme");
    if (savedTheme === "dark") document.documentElement.dataset.theme = "dark";
    const saved = JSON.parse(localStorage.getItem("feride-history") || "[]");
    if (Array.isArray(saved)) {
      history = saved.filter(m => m && ["user","assistant"].includes(m.role) && typeof m.content === "string").slice(-20);
      history.forEach(m => addMessage(m.role, m.content, false));
      if (history.length) welcome.hidden = true;
    }
  } catch (_) {}

  function setNotice(text) { $("notice").textContent = text || ""; }
  function saveHistory() {
    try { localStorage.setItem("feride-history", JSON.stringify(history.slice(-20))); } catch (_) {}
  }
  function scrollBottom() { $("main").scrollTop = $("main").scrollHeight; }
  function addMessage(role, text, save = true, imageUrl = null) {
    welcome.hidden = true;
    const row = document.createElement("div");
    row.className = "message " + role;
    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = role === "user" ? "VO" : "F";
    const body = document.createElement("div");
    body.className = "bubble";
    const content = document.createElement("div");
    content.textContent = text;
    body.appendChild(content);
    if (imageUrl) {
      const img = document.createElement("img");
      img.src = imageUrl; img.alt = "Image jointe ou générée";
      body.appendChild(img);
    }
    if (role === "assistant") {
      const tools = document.createElement("div");
      tools.className = "message-tools";
      const copy = document.createElement("button");
      copy.className = "mini-button"; copy.textContent = "Copier";
      copy.onclick = async () => { try { await navigator.clipboard.writeText(text); setNotice("Réponse copiée."); } catch (_) { setNotice("Copie non disponible sur ce navigateur."); } };
      const read = document.createElement("button");
      read.className = "mini-button"; read.textContent = "Lire";
      read.onclick = () => speak(text);
      tools.append(copy, read); body.appendChild(tools);
    }
    row.append(avatar, body); messagesBox.appendChild(row);
    if (save) {
      history.push({role, content:text});
      history = history.slice(-20); saveHistory();
    }
    scrollBottom();
    return row;
  }
  function speak(text) {
    if (!("speechSynthesis" in window)) { setNotice("La lecture vocale n’est pas disponible."); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "fr-FR";
    window.speechSynthesis.speak(utterance);
  }
  function fileToDataURL(file) {
    return new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
  $("attach").onclick = () => $("file").click();
  $("file").onchange = async e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { setNotice("Format accepté : PNG, JPG ou WEBP."); return; }
    if (file.size > 8 * 1024 * 1024) { setNotice("La photo doit faire moins de 8 Mo."); return; }
    try {
      selectedImage = await fileToDataURL(file);
      $("preview").style.display = "block";
      $("preview").innerHTML = "";
      const img = document.createElement("img"); img.src = selectedImage;
      const label = document.createElement("span"); label.textContent = " Photo prête à envoyer";
      $("preview").append(img,label);
      setNotice("");
    } catch (_) { setNotice("Impossible de lire cette photo."); }
  };
  async function sendMessage() {
    const text = promptBox.value.trim();
    if (busy || (!text && !selectedImage)) return;
    if (!text && selectedImage) { setNotice("Ajoutez une question pour accompagner la photo."); return; }
    busy = true; $("send").disabled = true; setNotice("FERIDE AI réfléchit…");
    const image = selectedImage;
    addMessage("user", text, true, image);
    promptBox.value = ""; selectedImage = null; $("file").value = ""; $("preview").style.display = "none"; $("preview").textContent = "";
    try {
      const payload = {messages: history.slice(-10), message: text};
      if (image) payload.image = image;
      const response = await fetch(API + "/api/chat", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const data = await response.json();
      if (!response.ok || data.success !== true) throw new Error(data.error || "Erreur du serveur.");
      const reply = data.reply || data.response;
      if (typeof reply !== "string" || !reply) throw new Error("Le serveur n’a pas renvoyé de réponse.");
      addMessage("assistant", reply);
      setNotice("");
      if (speechEnabled) speak(reply);
    } catch (err) {
      addMessage("assistant", "Je n’ai pas pu répondre : " + (err.message || "erreur de connexion") + "\nRéessayez dans quelques instants.");
      setNotice("Vérifiez la connexion ou le service Cloudflare.");
    } finally { busy = false; $("send").disabled = false; promptBox.focus(); }
  }
  $("send").onclick = sendMessage;
  promptBox.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } });
  promptBox.addEventListener("input", () => { promptBox.style.height = "auto"; promptBox.style.height = Math.min(promptBox.scrollHeight,140) + "px"; });
  document.querySelectorAll("[data-prompt]").forEach(b => b.onclick = () => { promptBox.value = b.dataset.prompt; sendMessage(); });
  $("newChat").onclick = () => {
    history = []; messagesBox.innerHTML = ""; welcome.hidden = false;
    try { localStorage.removeItem("feride-history"); } catch (_) {}
    setNotice("Nouvelle discussion.");
  };
  $("theme").onclick = () => {
    const dark = document.documentElement.dataset.theme !== "dark";
    if (dark) document.documentElement.dataset.theme = "dark"; else delete document.documentElement.dataset.theme;
    try { localStorage.setItem("feride-theme", dark ? "dark" : "light"); } catch (_) {}
  };
  $("speak").onclick = () => { speechEnabled = !speechEnabled; $("speak").innerHTML = speechEnabled ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 5 6m0-6-5 6"/></svg>'; $("speak").title = speechEnabled ? "Désactiver la lecture vocale" : "Activer la lecture vocale"; if (!speechEnabled && window.speechSynthesis) window.speechSynthesis.cancel(); setNotice(speechEnabled ? "Lecture vocale activée." : "Lecture vocale désactivée."); };
  $("voice").onclick = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { setNotice("La dictée vocale n’est pas prise en charge par ce navigateur. Utilisez le microphone du clavier."); return; }
    const recognition = new SpeechRecognition(); recognition.lang = "fr-FR"; recognition.interimResults = false;
    recognition.onresult = e => { promptBox.value = e.results[0][0].transcript; promptBox.focus(); };
    recognition.onerror = () => setNotice("La dictée vocale n’a pas fonctionné.");
    recognition.start(); setNotice("Je vous écoute… Parlez maintenant.");
  };
  $("generate").onclick = async () => {
    const description = promptBox.value.trim();
    if (busy) return;
    if (!description) { setNotice("Décrivez l’image que vous souhaitez créer."); promptBox.focus(); return; }
    busy = true; $("generate").disabled = true; setNotice("Génération de l’image en cours… Cela peut prendre un moment.");
    const reference = selectedImage;
    addMessage("user", "Créer une image : " + description, true, reference);
    promptBox.value = ""; selectedImage = null; $("file").value = ""; $("preview").style.display = "none";
    try {
      const response = await fetch(API + "/api/image", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:description,...(reference ? {image:reference} : {})})});
      const data = await response.json();
      if (!response.ok || data.success !== true || !data.image) throw new Error(data.error || "La génération a échoué.");
      const src = data.image.startsWith("data:") ? data.image : "data:image/png;base64," + data.image;
      addMessage("assistant", "Voici l’image générée par FERIDE AI.", true, src);
      setNotice("");
    } catch (err) { addMessage("assistant", "Je n’ai pas pu générer l’image : " + (err.message || "erreur technique")); setNotice("La génération d’image a échoué."); }
    finally { busy = false; $("generate").disabled = false; }
  };
  fetch(API + "/api/hello").then(r => r.json()).then(data => {
    $("status").textContent = data.success ? "En ligne" : "Service indisponible";
  }).catch(() => { $("status").textContent = "Connexion à vérifier"; });
})();
</script>
</body>
</html>
