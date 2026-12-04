<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>FERIDE AI</title>
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#0f1115">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Feride AI">
<link rel="icon" type="image/png" href="/icon-192.png">
<link rel="apple-touch-icon" href="/icon-192.png">
<style>
  :root{--bg:#0f1115;--panel:#181b22;--line:#2a2f3a;--text:#e8eaf0;--muted:#9aa3b2;--accent:#4f8cff;--user:#243b6b}
  *{box-sizing:border-box}
  html,body{height:100%;margin:0}
  body{background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;display:flex;flex-direction:column;
       padding-top:env(safe-area-inset-top,0px)}
  header{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--line)}
  header .logo{width:34px;height:34px;border-radius:10px;background:var(--accent);display:grid;place-items:center;font-weight:700}
  header h1{font-size:17px;margin:0;flex:1}
  header button{background:none;border:1px solid var(--line);color:var(--muted);border-radius:10px;padding:6px 10px;font-size:13px}
  #chat{flex:1;overflow-y:auto;padding:14px 10px;display:flex;flex-direction:column;gap:14px}
  .welcome{margin:auto;text-align:center;color:var(--muted)}
  .welcome .brain{font-size:56px}
  .welcome h2{color:var(--text);margin:8px 0 4px;font-size:22px}
  .msg{max-width:88%;padding:10px 14px;border-radius:16px;line-height:1.5;font-size:15px;word-wrap:break-word;overflow-wrap:anywhere}
  .msg.user{align-self:stretch;max-width:100%;background:#1b2536;border-radius:12px;padding:10px 14px}
  .msg.ai{align-self:stretch;max-width:100%;background:none;border:none;border-radius:0;padding:4px 2px;font-size:16px;line-height:1.6}
  .msg.err{align-self:stretch;max-width:100%;background:#3a1d22;border:1px solid #6b2a33;color:#ffb4bd}
  .msg img{max-width:100%;border-radius:10px;display:block;margin-top:6px}
  .msg pre{background:#0b0d11;border:1px solid var(--line);border-radius:10px;padding:10px;overflow-x:auto;font-size:13px}
  .msg code{font-family:ui-monospace,Menlo,Consolas,monospace}
  .msg .h{display:block;font-weight:700;margin:8px 0 2px}
  .msg .li{padding-left:16px;text-indent:-12px}
  .msg .gap{height:6px}
  .small{color:var(--muted);font-size:12px;margin-top:6px}
  .tools{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}
  .tools button,.tools a{background:none;border:1px solid var(--line);color:var(--muted);border-radius:8px;padding:5px 9px;font-size:12px;text-decoration:none}
  .tools .main{border-color:var(--accent);color:var(--accent)}
  .typing{color:var(--muted);font-style:italic}
  #preview{display:none;gap:8px;padding:8px 16px 0;flex-wrap:wrap}
  .thumb{position:relative}
  .thumb img{height:64px;border-radius:10px;border:1px solid var(--line);display:block}
  .thumb .chip{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:8px 10px;font-size:12px}
  .thumb button{position:absolute;top:-6px;right:-6px;width:20px;height:20px;border-radius:50%;border:none;background:#000;color:#fff;font-size:12px;line-height:20px;padding:0}
  #studio{display:none;padding:8px 12px 0}
  #studio .title{font-size:12px;color:var(--accent);margin:0 4px 6px}
  #studio .chips{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}
  #studio .chips button{flex:none;background:var(--panel);border:1px solid var(--line);color:var(--text);border-radius:16px;padding:7px 12px;font-size:13px;white-space:nowrap}
  #studio .chips button.on{background:var(--accent);border-color:var(--accent);color:#fff}
  #scenes{display:none;gap:10px;overflow-x:auto;padding:8px 0 4px}
  .scene{flex:none;width:170px;border-radius:14px;padding:12px;color:#fff;display:flex;flex-direction:column;justify-content:space-between;min-height:110px}
  .scene b{font-size:14px;line-height:1.25}
  .scene .row{display:flex;gap:6px;margin-top:10px}
  .scene button{flex:1;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.35);color:#fff;border-radius:8px;padding:6px 4px;font-size:12px}
  #codebar{display:none;padding:8px 12px 0}
  #codebar .title{font-size:12px;color:#38d9a9;margin:0 4px 6px}
  #codebar .chips{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}
  #codebar .chips button{flex:none;background:var(--panel);border:1px solid var(--line);color:var(--text);border-radius:16px;padding:7px 12px;font-size:13px;white-space:nowrap}
  #codebar .chips button.on{background:#12b886;border-color:#12b886;color:#fff}
  .proj{margin-top:10px;border:1px solid var(--line);border-radius:12px;overflow:hidden}
  .proj .top{display:flex;align-items:center;gap:8px;justify-content:space-between;padding:10px 12px;background:#141922;flex-wrap:wrap}
  .proj .top b{font-size:14px}
  .proj .zip{background:#12b886;color:#fff;border:none;border-radius:10px;padding:8px 14px;font-size:14px;font-weight:600}
  .proj details{border-top:1px solid var(--line)}
  .proj summary{padding:10px 12px;font-size:13px;font-family:ui-monospace,Menlo,Consolas,monospace;cursor:pointer;display:flex;justify-content:space-between;gap:8px}
  .proj pre{margin:0;border:none;border-top:1px solid var(--line);border-radius:0;max-height:340px;overflow:auto}
  .proj .cp{background:none;border:1px solid var(--line);color:var(--muted);border-radius:8px;padding:2px 8px;font-size:12px;flex:none}
  footer{padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));position:relative}
  .bar{display:flex;align-items:flex-end;gap:8px;background:var(--panel);border:1px solid var(--line);border-radius:26px;padding:6px}
  .bar button{flex:none;width:40px;height:40px;border-radius:50%;border:none;background:transparent;color:var(--text);display:grid;place-items:center;cursor:pointer}
  .bar button svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .bar textarea{flex:1;background:transparent;border:none;outline:none;color:var(--text);font-size:16px;resize:none;max-height:140px;padding:9px 4px;font-family:inherit}
  #send{background:var(--accent)!important}
  #voice{background:#fff!important;color:#000!important}
  #mic.on{color:#fff;background:#e5484d!important}
  #menu{display:none;position:absolute;bottom:68px;left:14px;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px;min-width:240px;z-index:5}
  #menu button{display:flex;gap:10px;align-items:center;width:100%;background:none;border:none;color:var(--text);padding:12px;border-radius:10px;font-size:15px;text-align:left}
  #menu button:active{background:var(--line)}
  #menu svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}

  /* ----- Historique des images (Mes images) ----- */
  #gallery{display:none;position:fixed;inset:0;z-index:40;background:var(--bg);flex-direction:column;padding-top:env(safe-area-inset-top,0px)}
  #gallery .gh{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--line)}
  #gallery .gh b{flex:1;font-size:17px}
  #gallery .gh button{background:none;border:1px solid var(--line);color:var(--muted);border-radius:10px;padding:6px 12px;font-size:13px}
  #galGrid{flex:1;overflow-y:auto;padding:12px 12px calc(12px + env(safe-area-inset-bottom,0px));display:grid;grid-template-columns:repeat(2,1fr);gap:10px;align-content:start}
  .gitem{background:var(--panel);border:1px solid var(--line);border-radius:12px;overflow:hidden}
  .gitem img{width:100%;display:block}
  .gitem .gc{padding:8px;font-size:12px;color:var(--muted);overflow-wrap:anywhere}
  .gitem .gt{display:flex;gap:6px;padding:0 8px 8px;flex-wrap:wrap}
  .gitem .gt button{background:none;border:1px solid var(--line);color:var(--muted);border-radius:8px;padding:5px 8px;font-size:12px}
  .gitem .gt .main{border-color:var(--accent);color:var(--accent)}

  /* ----- Écran de conversation vocale ----- */
  #call{display:none;position:fixed;inset:0;z-index:50;background:#0a0c10;flex-direction:column;align-items:center;justify-content:center;gap:22px;
        padding:env(safe-area-inset-top,0px) 20px calc(24px + env(safe-area-inset-bottom,0px))}
  #call .name{font-size:18px;font-weight:600}
  #orb{width:150px;height:150px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#8ab4ff,#2f62d6 60%,#173a8a);cursor:pointer;
       box-shadow:0 0 40px rgba(79,140,255,.45);transition:transform .2s}
  #orb.listen{animation:pulse 1.6s ease-in-out infinite}
  #orb.think{animation:spin 1.2s linear infinite;border-radius:42%}
  #orb.speak{animation:talk .7s ease-in-out infinite;background:radial-gradient(circle at 35% 30%,#a9f0c4,#2fb36b 60%,#16693c);box-shadow:0 0 45px rgba(47,179,107,.5)}
  @keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}
  @keyframes spin{to{transform:rotate(360deg)}}
  @keyframes talk{0%,100%{transform:scale(1)}30%{transform:scale(1.15)}60%{transform:scale(.96)}}
  #callState{font-size:17px;color:var(--text)}
  #callText{min-height:64px;max-width:340px;text-align:center;color:var(--muted);font-size:15px;line-height:1.4}
  #callEnd{background:#e5484d;color:#fff;border:none;border-radius:30px;padding:14px 34px;font-size:16px;font-weight:600}
</style>
</head>
<body>
<header>
  <div class="logo">F</div>
  <h1>FERIDE AI</h1>
  <button id="newChat">Nouvelle conversation</button>
</header>

<div id="chat"></div>
<div id="preview"></div>

<div id="studio">
  <div class="title" id="studioTitle">Studio photo</div>
  <div class="chips" id="chips"></div>
  <div class="chips" id="tpls" style="display:none"></div>
  <div id="scenes"></div>
</div>

<div id="codebar">
  <div class="title" id="codeTitle">Création de code</div>
  <div class="chips" id="codeChips"></div>
</div>

<footer>
  <div id="menu">
    <button id="mPhoto"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/></svg>Joindre une photo</button>
    <button id="mCamera"><svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>Prendre une photo</button>
    <button id="mFile"><svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>Joindre un fichier texte / code</button>
    <button id="mImage"><svg viewBox="0 0 24 24"><circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4a4.6 4.6 0 0 0 4.6-4.6C22 6 17.5 2 12 2z"/></svg>Studio photo (créer / modifier)</button>
    <button id="mGallery"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>Mes images (historique)</button>
    <button id="mCode"><svg viewBox="0 0 24 24"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>Créer du code / un projet (APK)</button>
    <button id="mInstall" style="display:none"><svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>Installer l'application</button>
  </div>
  <div class="bar">
    <button id="plus" title="Ajouter"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>
    <textarea id="input" rows="1" placeholder="Écris ton message..."></textarea>
    <button id="mic" title="Dictée : parle, relis, puis envoie"><svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></svg></button>
    <button id="send" title="Envoyer"><svg viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button>
    <button id="voice" title="Conversation vocale"><svg viewBox="0 0 24 24"><path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/></svg></button>
  </div>
  <input type="file" id="filePhoto" accept="image/*" hidden>
  <input type="file" id="fileCamera" accept="image/*" capture="environment" hidden>
  <input type="file" id="fileDoc" accept=".txt,.md,.json,.csv,.log,.js,.ts,.py,.html,.css,.cs,.java,.c,.cpp,.sql,.xml,.yml,.yaml,.sh,.ps1,.bat" hidden>
</footer>

<!-- Historique des images -->
<div id="gallery">
  <div class="gh"><b>Mes images</b><button id="galClose">Fermer</button></div>
  <div id="galGrid"></div>
</div>

<!-- Écran de conversation vocale continue -->
<div id="call">
  <div class="name">FERIDE AI</div>
  <div id="orb" class="listen"></div>
  <div id="callState">Je t'écoute...</div>
  <div id="callText"></div>
  <button id="callEnd">Raccrocher</button>
</div>

<script>
(function(){
  var $ = function(id){return document.getElementById(id)};
  var chat=$("chat"), input=$("input"), preview=$("preview"), menu=$("menu");
  var history=[];            // {role, content, images?}
  var pendingImage=null;
  var pendingDoc=null;
  var studioOn=false;
  var preset="free";
  var busy=false;
  var premiumOn=false;
  // Installation comme une vraie application (écran d'accueil)
  var deferredInstall=null;
  window.addEventListener("beforeinstallprompt",function(e){ e.preventDefault(); deferredInstall=e; $("mInstall").style.display="flex"; });
  window.addEventListener("appinstalled",function(){ $("mInstall").style.display="none"; });
  $("mInstall").onclick=function(){ if(deferredInstall){ deferredInstall.prompt(); deferredInstall=null; $("mInstall").style.display="none"; } };
  if("serviceWorker" in navigator){ window.addEventListener("load",function(){ navigator.serviceWorker.register("/sw.js").catch(function(){}); }); }
  fetch("/api/health").then(function(r){return r.json()}).then(function(j){premiumOn=!!j.premium}).catch(function(){});

  var PRESETS=[
    {k:"free",    label:"Libre",          hint:"Décris la modification voulue sur ta photo..."},
    {k:"clothes", label:"Vêtements",      hint:"Ex : costume bleu marine avec chemise blanche"},
    {k:"pose",    label:"Position",       hint:"Ex : assis sur une chaise / debout / en train de marcher"},
    {k:"objects", label:"Objets",         hint:"Ex : ajoute une montre ; supprime le sac"},
    {k:"light",   label:"Lumière / fond", hint:"Ex : lumière de coucher de soleil, fond plage"},
    {k:"enhance", label:"Netteté",        hint:"Ex : améliore la netteté et la qualité (optionnel)"},
    {k:"montage", label:"Montage",        hint:"Ex : place-moi devant la tour Eiffel"},
    {k:"scene",   label:"Paysages",       hint:"Choisis un décor ci-dessous, ou décris-le"},
    {k:"create",  label:"Créer",          hint:"Décris l'image à créer (sans photo)"}
  ];

  // ---------- Texte -> HTML (titres, listes, gras, code) ----------
  function esc(s){return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}
  function inline(s){
    return esc(s).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/`([^`]+)`/g,"<code>$1</code>");
  }
  function md(t){
    var parts=t.split("```"), out="";
    for(var i=0;i<parts.length;i++){
      if(i%2===1){ out+="<pre><code>"+esc(parts[i].replace(/^[\w+-]*\n/,""))+"</code></pre>"; continue; }
      var lines=parts[i].split("\n");
      for(var j=0;j<lines.length;j++){
        var l=lines[j], m;
        if((m=l.match(/^\s*#{1,6}\s+(.*)$/))) out+='<span class="h">'+inline(m[1])+'</span>';
        else if((m=l.match(/^\s*[*\-•]\s+(.*)$/))) out+='<div class="li">• '+inline(m[1])+'</div>';
        else if(l.trim()==="") out+='<div class="gap"></div>';
        else out+='<div>'+inline(l)+'</div>';
      }
    }
    return out;
  }
  function welcome(){
    chat.innerHTML='<div class="welcome"><div class="brain">🧠</div><h2>Bonjour ! Je suis FERIDE AI.</h2><div>Pose une question, envoie une photo, ou appuie sur le bouton blanc pour parler.</div><div class="small">v3.1</div></div>';
  }
  function scroll(){chat.scrollTop=chat.scrollHeight}
  function clearWelcome(){var w=chat.querySelector(".welcome"); if(w) w.remove()}
  function addMsg(role, html){
    clearWelcome();
    var d=document.createElement("div");
    d.className="msg "+role;
    d.innerHTML=html;
    chat.appendChild(d);
    scroll();
    return d;
  }
  function addTools(el, text){
    var t=document.createElement("div"); t.className="tools";
    var c=document.createElement("button"); c.textContent="Copier";
    c.onclick=function(){navigator.clipboard&&navigator.clipboard.writeText(text); c.textContent="Copié"; setTimeout(function(){c.textContent="Copier"},1200)};
    var l=document.createElement("button"); l.textContent="Lire";
    l.onclick=function(){speakChunks(text)};
    t.appendChild(c); t.appendChild(l); el.appendChild(t);
  }

  // ---------- Images ----------
  function loadImage(src){
    return new Promise(function(resolve,reject){
      var img=new Image();
      img.onload=function(){resolve(img)};
      img.onerror=function(){reject(new Error("Image illisible"))};
      img.src=src;
    });
  }
  function drawScaled(img,maxSide,type,q){
    var w=img.naturalWidth,h=img.naturalHeight,s=Math.min(1,maxSide/Math.max(w,h));
    var cw=Math.round(w*s),ch=Math.round(h*s);
    var c=document.createElement("canvas"); c.width=cw; c.height=ch;
    c.getContext("2d").drawImage(img,0,0,cw,ch);
    return {data:c.toDataURL(type,q),w:cw,h:ch};
  }
  async function fileToDataURL(file){
    var url=URL.createObjectURL(file);
    try{ var img=await loadImage(url); return drawScaled(img,1024,"image/jpeg",0.85).data; }
    finally{ URL.revokeObjectURL(url); }
  }
  async function prepareForEdit(dataUrl){
    var img=await loadImage(dataUrl);
    var small=drawScaled(img,480,"image/jpeg",0.9);
    var ratio=img.naturalWidth/img.naturalHeight, ow, oh;
    if(ratio>=1){ow=1024; oh=1024/ratio}else{oh=1024; ow=1024*ratio}
    var hd=premiumOn?drawScaled(img,1024,"image/jpeg",0.92).data:null;
    return {data:small.data,hd:hd,width:Math.round(ow/16)*16,height:Math.round(oh/16)*16};
  }

  // ---------- Téléchargement PNG / JPEG ----------
  function saveLink(href,name){
    var a=document.createElement("a");
    a.href=href; a.download=name; document.body.appendChild(a); a.click(); a.remove();
  }
  function dataUrlToJpegUrl(dataUrl){
    return loadImage(dataUrl).then(function(img){
      var c=document.createElement("canvas");
      c.width=img.naturalWidth; c.height=img.naturalHeight;
      var x=c.getContext("2d");
      x.fillStyle="#ffffff"; x.fillRect(0,0,c.width,c.height);
      x.drawImage(img,0,0);
      return c.toDataURL("image/jpeg",0.95);
    });
  }

  // ---------- Historique des images (enregistré sur cet appareil) ----------
  var DB_NAME="feride-images", STORE="images", MAX_IMAGES=30;
  function openDb(){
    return new Promise(function(res,rej){
      try{
        var rq=indexedDB.open(DB_NAME,1);
        rq.onupgradeneeded=function(){ rq.result.createObjectStore(STORE,{keyPath:"id"}); };
        rq.onsuccess=function(){ res(rq.result); };
        rq.onerror=function(){ rej(rq.error); };
      }catch(e){ rej(e); }
    });
  }
  function listImages(){
    return openDb().then(function(db){
      return new Promise(function(res,rej){
        var rq=db.transaction(STORE,"readonly").objectStore(STORE).getAll();
        rq.onsuccess=function(){ res(rq.result||[]); };
        rq.onerror=function(){ rej(rq.error); };
      });
    }).catch(function(){ return []; });
  }
  function deleteImage(id){
    return openDb().then(function(db){
      return new Promise(function(res){
        var tx=db.transaction(STORE,"readwrite");
        tx.objectStore(STORE).delete(id);
        tx.oncomplete=function(){ res(); };
        tx.onerror=function(){ res(); };
      });
    }).catch(function(){});
  }
  function trimImages(){
    return listImages().then(function(items){
      items.sort(function(a,b){return b.date-a.date});
      return Promise.all(items.slice(MAX_IMAGES).map(function(o){return deleteImage(o.id)}));
    });
  }
  function saveImage(rec){
    return openDb().then(function(db){
      return new Promise(function(res){
        var tx=db.transaction(STORE,"readwrite");
        tx.objectStore(STORE).put(rec);
        tx.oncomplete=function(){ res(); };
        tx.onerror=function(){ res(); };
      });
    }).then(trimImages).catch(function(){});
  }
  function openGallery(){ $("gallery").style.display="flex"; renderGallery(); }
  function closeGallery(){ $("gallery").style.display="none"; }
  async function renderGallery(){
    var grid=$("galGrid");
    grid.innerHTML='<div class="small" style="grid-column:1/-1">Chargement...</div>';
    var items=await listImages();
    items.sort(function(a,b){return b.date-a.date});
    grid.innerHTML="";
    if(!items.length){
      grid.innerHTML='<div class="small" style="grid-column:1/-1">Aucune image pour le moment. Les images créées ou modifiées apparaîtront ici (enregistrées sur cet appareil).</div>';
      return;
    }
    items.forEach(function(it){
      var d=document.createElement("div"); d.className="gitem";
      var im=document.createElement("img"); im.src=it.image; d.appendChild(im);
      var c=document.createElement("div"); c.className="gc"; c.textContent=it.prompt||""; d.appendChild(c);
      var t=document.createElement("div"); t.className="gt";
      var bp=document.createElement("button"); bp.textContent="PNG";
      bp.onclick=function(){ saveLink(it.image,"feride-ai-"+it.id+".png"); };
      var bj=document.createElement("button"); bj.textContent="JPEG";
      bj.onclick=function(){
        dataUrlToJpegUrl(it.image).then(function(u){ saveLink(u,"feride-ai-"+it.id+".jpg"); })
          .catch(function(){ bj.textContent="Erreur"; });
      };
      var bm=document.createElement("button"); bm.textContent="Modifier"; bm.className="main";
      bm.onclick=function(){
        pendingImage=it.image; renderPreview(); closeGallery();
        if(!studioOn) setStudio(true);
        preset="free"; buildChips(); input.placeholder=PRESETS[0].hint; input.focus();
      };
      var bd=document.createElement("button"); bd.textContent="Supprimer";
      var armed=false;
      bd.onclick=function(){
        if(!armed){ armed=true; bd.textContent="Confirmer ?"; setTimeout(function(){ armed=false; bd.textContent="Supprimer"; },3000); return; }
        deleteImage(it.id).then(renderGallery);
      };
      t.appendChild(bp); t.appendChild(bj); t.appendChild(bm); t.appendChild(bd);
      d.appendChild(t);
      grid.appendChild(d);
    });
  }
  $("mGallery").onclick=openGallery;
  $("galClose").onclick=closeGallery;

  function renderPreview(){
    preview.innerHTML="";
    if(!pendingImage && !pendingDoc){preview.style.display="none"; return}
    preview.style.display="flex";
    if(pendingImage){
      var t=document.createElement("div"); t.className="thumb";
      t.innerHTML='<img src="'+pendingImage+'"><button>×</button>';
      t.querySelector("button").onclick=function(){pendingImage=null; renderPreview()};
      preview.appendChild(t);
    }
    if(pendingDoc){
      var d=document.createElement("div"); d.className="thumb";
      d.innerHTML='<div class="chip">Fichier : '+esc(pendingDoc.name)+'</div><button>×</button>';
      d.querySelector("button").onclick=function(){pendingDoc=null; renderPreview()};
      preview.appendChild(d);
    }
  }
  async function onPhoto(e){
    var f=e.target.files[0]; e.target.value="";
    if(!f) return;
    try{ pendingImage=await fileToDataURL(f); renderPreview(); }
    catch(err){ addMsg("err","Impossible de lire cette photo."); }
  }
  async function onDoc(e){
    var f=e.target.files[0]; e.target.value="";
    if(!f) return;
    if(f.size>200000){ addMsg("err","Fichier trop gros (200 Ko maximum)."); return; }
    pendingDoc={name:f.name, text:await f.text()};
    renderPreview();
  }
  $("filePhoto").addEventListener("change",onPhoto);
  $("fileCamera").addEventListener("change",onPhoto);
  $("fileDoc").addEventListener("change",onDoc);

  // ---------- Menu + et studio photo ----------
  $("plus").onclick=function(e){e.stopPropagation(); menu.style.display=menu.style.display==="block"?"none":"block"};
  document.addEventListener("click",function(){menu.style.display="none"});
  $("mPhoto").onclick=function(){$("filePhoto").click()};
  $("mCamera").onclick=function(){$("fileCamera").click()};
  $("mFile").onclick=function(){$("fileDoc").click()};
  $("mImage").onclick=function(){ setStudio(!studioOn) };
  $("mCode").onclick=function(){ setCode(!codeOn) };

  function buildChips(){
    var box=$("chips"); box.innerHTML="";
    PRESETS.forEach(function(p){
      var b=document.createElement("button");
      b.textContent=p.label;
      if(p.k===preset) b.className="on";
      b.onclick=function(){ preset=p.k; input.placeholder=p.hint; buildChips(); };
      box.appendChild(b);
    });
    var x=document.createElement("button"); x.textContent="Fermer le studio";
    x.onclick=function(){ setStudio(false) };
    box.appendChild(x);
    buildScenes();
    buildTpls();
  }

  // Modèles de départ pour le mode « Créer »
  var TPLS=[
    {n:"Photo réaliste", t:"Crée une photographie réaliste de : "},
    {n:"Portrait pro",   t:"Crée un portrait professionnel réaliste de : "},
    {n:"Paysage",        t:"Crée un paysage de : "},
    {n:"Affiche",        t:"Crée une affiche publicitaire pour : "},
    {n:"Logo",           t:"Crée un logo professionnel pour : "},
    {n:"Illustration",   t:"Crée une illustration de : "}
  ];
  function buildTpls(){
    var box=$("tpls");
    if(preset!=="create"){ box.style.display="none"; return }
    box.style.display="flex"; box.innerHTML="";
    TPLS.forEach(function(tp){
      var b=document.createElement("button"); b.textContent=tp.n;
      b.onclick=function(){ input.value=tp.t; autoGrow(); input.focus(); };
      box.appendChild(b);
    });
  }

  var SCENES=[
    {n:"Restaurant de luxe",       p:"assis à une table dans un restaurant de luxe cinq étoiles, avec un repas gastronomique et des boissons devant moi, lumière chaleureuse", pv:"Luxury five-star restaurant interior with an elegant table set with a gourmet meal and drinks, warm lighting", c:"#c9a227,#5f3dc4"},
    {n:"Hôtel de luxe",            p:"dans le hall d'un hôtel de luxe, décor élégant et lumineux",            pv:"Luxury hotel lobby, elegant bright decor",                                     c:"#868e96,#c9a227"},
    {n:"Bureau moderne",           p:"assis dans un bureau moderne et lumineux, derrière un bureau avec un ordinateur", pv:"Modern bright office with a desk and a computer",                  c:"#364fc7,#74c0fc"},
    {n:"Paris, Tour Eiffel",       p:"devant la tour Eiffel à Paris, belle lumière du matin",               c:"#3b5bdb,#9775fa"},
    {n:"Côte d'Azur",              p:"sur une plage de la Côte d'Azur en France, mer turquoise, grand soleil", c:"#0ca5c9,#38d9a9"},
    {n:"En mer, sur un bateau",    p:"sur le pont d'un bateau en pleine mer, eau bleue, ciel clair",          c:"#1864ab,#4dabf7"},
    {n:"Plage tropicale",          p:"sur une plage tropicale de sable blanc avec des palmiers",              c:"#f08c00,#22b8cf"},
    {n:"Alpes françaises",         p:"dans les Alpes françaises, montagnes enneigées, ciel bleu",             c:"#495057,#74c0fc"},
    {n:"Lavande en Provence",      p:"dans un champ de lavande en Provence au coucher du soleil",             c:"#7048e8,#f783ac"},
    {n:"Château de Versailles",    p:"devant le château de Versailles, jardins, journée ensoleillée",         c:"#c9a227,#868e96"},
    {n:"Mont-Saint-Michel",        p:"face au Mont-Saint-Michel au lever du soleil",                          c:"#e8590c,#5c7cfa"},
    {n:"Ville la nuit",            p:"dans une grande ville la nuit, lumières et reflets",                    c:"#212529,#7048e8"},
    {n:"Désert",                   p:"dans un désert aux dunes dorées au coucher du soleil",                  c:"#e67700,#fcc419"},
    {n:"Forêt",                    p:"dans une forêt verte avec des rayons de soleil",                        c:"#2b8a3e,#8ce99a"},
    {n:"Savane africaine",         p:"dans la savane africaine au coucher du soleil",                         c:"#d9480f,#ffd43b"}
  ];
  function buildScenes(){
    var box=$("scenes");
    if(preset!=="scene"){ box.style.display="none"; return }
    box.style.display="flex"; box.innerHTML="";
    SCENES.forEach(function(sc){
      var d=document.createElement("div"); d.className="scene";
      d.style.background="linear-gradient(135deg,"+sc.c+")";
      d.innerHTML='<b>'+esc(sc.n)+'</b><div class="row"><button>Ma photo ici</button><button>Aperçu</button></div>';
      var bs=d.querySelectorAll("button");
      bs[0].onclick=function(){ useScene(sc) };
      bs[1].onclick=function(){ previewScene(sc) };
      box.appendChild(d);
    });
  }
  function useScene(sc){
    if(!studioOn) setStudio(true);
    preset="scene";
    input.value="Place-moi "+sc.p;
    autoGrow(); buildChips();
    $("studioTitle").textContent=pendingImage?"Décor choisi : appuie sur envoyer":"Décor choisi : joins ta photo avec +, puis envoie";
    input.focus();
  }
  async function previewScene(sc){
    if(busy) return;
    addMsg("user",esc("Aperçu : "+sc.n));
    busy=true;
    var wait=addMsg("ai",'<span class="typing">Création de l\'aperçu... (10 à 30 secondes)</span>');
    try{
      var pvText=sc.pv?("Beautiful realistic photo. "+sc.pv):("Beautiful realistic landscape photo "+sc.p);
      var r=await fetch("/api/image",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({prompt:pvText,action:"create",width:1024,height:768})});
      var j=await r.json();
      if(!r.ok||!j.image) throw new Error(j.error||"Erreur image");
      wait.innerHTML="Aperçu : "+esc(sc.n)+'<img src="'+j.image+'">';
      var t=document.createElement("div"); t.className="tools";
      var use=document.createElement("button"); use.textContent="Mettre ma photo ici"; use.className="main";
      use.onclick=function(){ useScene(sc) };
      var dl=document.createElement("a"); dl.textContent="Télécharger"; dl.href=j.image; dl.download="decor-"+Date.now()+".png";
      t.appendChild(use); t.appendChild(dl); wait.appendChild(t); scroll();
    }catch(err){
      wait.className="msg err"; wait.textContent=err.message||"Erreur réseau.";
    }finally{ busy=false; }
  }

  function setStudio(on){
    studioOn=on; if(on && codeOn) setCode(false);
    $("studio").style.display=on?"block":"none";
    if(on){
      preset=pendingImage?"free":"create";
      var p=PRESETS.filter(function(q){return q.k===preset})[0];
      input.placeholder=p.hint;
      $("studioTitle").textContent="Studio photo : joins ta photo avec +, choisis le type, puis décris le changement";
      buildChips();
    }else{
      input.placeholder="Écris ton message...";
    }
  }

  // ---------- Détection d'une demande de retouche ----------
  var PLACES="plage|mer|oc[eé]an|for[eê]t|piscine|jardin|parc|ville|rue|bateau|avion|voiture|bureau|palais|ch[aâ]teau|stade|[eé]glise|mosqu[eé]e|march[eé]|restaurant|caf[eé]|h[oô]tel|soir[eé]e|mariage|montagne|neige|d[eé]sert|savane|safari|lavande|alpes|paris|france|dubai|dubaï|tour eiffel|paysage|d[eé]cor|campagne|lac|rivi[eè]re|cascade|[iî]le|salon|chambre|studio";
  var LOOKS="v[eê]tement|habit|costume|robe|chemise|veste|pantalon|t-?shirt|cravate|boubou|tenue|couleur|rouge|bleu|vert|noir|blanc|jaune|rose|violet|orange|gris";
  function wantsEdit(t){
    t=(t||"").toLowerCase();
    if(!t) return false;
    // questions / analyses -> reste une conversation normale
    if(/(d[eé]cri|analys|que vois|qu'est-ce|qu.est ce|explique|traduis|lis |lire |c'est quoi|dis-moi ce|qui est|combien|pourquoi|corrige)/.test(t)) return false;
    // "comme si je suis..." / verbes de transformation / lieu / habits
    return new RegExp("(comme si|fais|fait |faire|modifi|chang|mets|met |mettre|remplace|ajout|supprim|enl[eè]v|retire|retouch|transform|am[eé]liore|rends|rend |place|montage|cr[eé]e|g[eé]n[eè]re|nettet|assis|debout|marche|lumi[eè]re|fond|arri[eè]re|"+PLACES+"|"+LOOKS+")").test(t);
  }
  function guessPreset(t){
    t=(t||"").toLowerCase();
    if(/(nettet|qualit|flou|haute d[eé]f|am[eé]liore)/.test(t)) return "enhance";
    if(new RegExp("("+PLACES+"|comme si|place-moi|montage|devant)").test(t)) return "scene";
    if(new RegExp("("+LOOKS+"|habit)").test(t)) return "clothes";
    if(/(assis|debout|march|position|pose|courir)/.test(t)) return "pose";
    if(/(lumi|fond|arri[eè]re|[eé]clairage|coucher)/.test(t)) return "light";
    if(/(ajout|supprim|enl[eè]v|retire|objet|lunettes|montre|sac)/.test(t)) return "objects";
    return "free";
  }

  // =====================================================================
  //  MODE CODE : création de projets, ZIP, APK
  // =====================================================================
  var codeOn=false, codeKind="web", codeHistory=[];
  var KINDS=[
    {k:"web",    label:"Site web",        hint:"Ex : un site de boutique avec panier et page contact"},
    {k:"apk",    label:"App Android (APK)",hint:"Ex : une application de calcul de factures pour mon téléphone"},
    {k:"python", label:"Programme Python",hint:"Ex : un script qui renomme des fichiers par date"},
    {k:"worker", label:"API / Worker",    hint:"Ex : une API Cloudflare qui enregistre des messages"},
    {k:"free",   label:"Libre",           hint:"Décris ce que tu veux créer, dans n'importe quel langage"}
  ];
  function buildCodeChips(){
    var box=$("codeChips"); box.innerHTML="";
    KINDS.forEach(function(kd){
      var b=document.createElement("button"); b.textContent=kd.label;
      if(kd.k===codeKind) b.className="on";
      b.onclick=function(){ codeKind=kd.k; input.placeholder=kd.hint; buildCodeChips(); };
      box.appendChild(b);
    });
    var x=document.createElement("button"); x.textContent="Fermer";
    x.onclick=function(){ setCode(false) };
    box.appendChild(x);
  }
  function setCode(on){
    codeOn=on;
    $("codebar").style.display=on?"block":"none";
    if(on){
      if(studioOn) setStudio(false);
      var kd=KINDS.filter(function(q){return q.k===codeKind})[0];
      input.placeholder=kd.hint;
      $("codeTitle").textContent="Création de code : choisis le type, puis décris ton projet";
      buildCodeChips();
    }else if(!studioOn){
      input.placeholder="Écris ton message...";
    }
  }

  // --- extraction des fichiers dans la réponse du modèle
  function parseFiles(full){
    var parts=full.split(/^=== FILE: /m), files=[], intro=(parts[0]||"").trim(), outro="", truncated=false;
    for(var i=1;i<parts.length;i++){
      var m=parts[i].match(/^(.+?) ===\r?\n([\s\S]*)$/);
      if(!m) continue;
      // nom de fichier nettoyé : pas de "..", pas de chemin absolu
      var name=m[1].trim().replace(/\\/g,"/").split("/").filter(function(p){return p&&p!==".."&&p!=="."}).join("/");
      if(!name) continue;
      var body=m[2], endIdx=body.lastIndexOf("=== END FILE ===");
      if(endIdx>=0){
        if(i===parts.length-1) outro=body.slice(endIdx+16).trim();
        body=body.slice(0,endIdx);
      }else{
        truncated=true;
      }
      body=body.replace(/^```[\w+-]*\r?\n/,"").replace(/\r?\n```\s*$/,"").replace(/\s+$/,"")+"\n";
      files.push({name:name,content:body});
    }
    return {intro:intro,files:files,outro:outro,truncated:truncated};
  }

  // ZIP-BEGIN
  var crcTable=null;
  function crc32(buf){
    if(!crcTable){
      crcTable=new Uint32Array(256);
      for(var n=0;n<256;n++){ var k=n; for(var j=0;j<8;j++) k=(k&1)?(0xEDB88320^(k>>>1)):(k>>>1); crcTable[n]=k>>>0; }
    }
    var crc=0xFFFFFFFF;
    for(var i=0;i<buf.length;i++) crc=crcTable[(crc^buf[i])&255]^(crc>>>8);
    return (crc^0xFFFFFFFF)>>>0;
  }
  function makeZip(files){
    var enc=new TextEncoder(), chunks=[], central=[], offset=0;
    files.forEach(function(f){
      var nameB=enc.encode(f.name), data=enc.encode(f.content), crc=crc32(data);
      var lh=new Uint8Array(30+nameB.length), dv=new DataView(lh.buffer);
      dv.setUint32(0,0x04034b50,true); dv.setUint16(4,20,true); dv.setUint16(6,0x0800,true);
      dv.setUint16(8,0,true); dv.setUint16(10,0,true); dv.setUint16(12,0x21,true);
      dv.setUint32(14,crc,true); dv.setUint32(18,data.length,true); dv.setUint32(22,data.length,true);
      dv.setUint16(26,nameB.length,true); dv.setUint16(28,0,true); lh.set(nameB,30);
      chunks.push(lh,data);
      var ch=new Uint8Array(46+nameB.length), cv=new DataView(ch.buffer);
      cv.setUint32(0,0x02014b50,true); cv.setUint16(4,20,true); cv.setUint16(6,20,true); cv.setUint16(8,0x0800,true);
      cv.setUint16(10,0,true); cv.setUint16(12,0,true); cv.setUint16(14,0x21,true);
      cv.setUint32(16,crc,true); cv.setUint32(20,data.length,true); cv.setUint32(24,data.length,true);
      cv.setUint16(28,nameB.length,true); cv.setUint16(30,0,true); cv.setUint16(32,0,true);
      cv.setUint16(34,0,true); cv.setUint16(36,0,true); cv.setUint32(38,0,true); cv.setUint32(42,offset,true);
      ch.set(nameB,46); central.push(ch);
      offset+=lh.length+data.length;
    });
    var cdSize=0; central.forEach(function(x){cdSize+=x.length});
    var end=new Uint8Array(22), ev=new DataView(end.buffer);
    ev.setUint32(0,0x06054b50,true); ev.setUint16(4,0,true); ev.setUint16(6,0,true);
    ev.setUint16(8,files.length,true); ev.setUint16(10,files.length,true);
    ev.setUint32(12,cdSize,true); ev.setUint32(16,offset,true); ev.setUint16(20,0,true);
    return new Blob(chunks.concat(central,[end]),{type:"application/zip"});
  }
  // ZIP-END

  // --- gabarit Android (WebView) + workflow GitHub qui construit l'APK
  function androidTemplate(){
    return [
      {name:"settings.gradle",content:
"pluginManagement {\n  repositories { google(); mavenCentral(); gradlePluginPortal() }\n}\n" +
"dependencyResolutionManagement {\n  repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)\n  repositories { google(); mavenCentral() }\n}\n" +
"rootProject.name = \"FerideApp\"\ninclude ':app'\n"},
      {name:"build.gradle",content:"plugins {\n  id 'com.android.application' version '8.5.2' apply false\n}\n"},
      {name:"gradle.properties",content:"org.gradle.jvmargs=-Xmx2048m\nandroid.useAndroidX=true\n"},
      {name:"app/build.gradle",content:
"plugins {\n  id 'com.android.application'\n}\n\nandroid {\n  namespace 'com.feride.app'\n  compileSdk 34\n\n" +
"  defaultConfig {\n    applicationId \"com.feride.app\"\n    minSdk 24\n    targetSdk 34\n    versionCode 1\n    versionName \"1.0\"\n  }\n\n" +
"  buildTypes {\n    release {\n      minifyEnabled false\n    }\n  }\n\n" +
"  compileOptions {\n    sourceCompatibility JavaVersion.VERSION_17\n    targetCompatibility JavaVersion.VERSION_17\n  }\n}\n"},
      {name:"app/src/main/AndroidManifest.xml",content:
"<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<manifest xmlns:android=\"http://schemas.android.com/apk/res/android\">\n\n" +
"  <uses-permission android:name=\"android.permission.INTERNET\" />\n\n" +
"  <application\n    android:label=\"@string/app_name\"\n    android:theme=\"@android:style/Theme.Material.Light.NoActionBar\">\n\n" +
"    <activity\n      android:name=\".MainActivity\"\n      android:exported=\"true\"\n      android:configChanges=\"orientation|screenSize|keyboardHidden\">\n" +
"      <intent-filter>\n        <action android:name=\"android.intent.action.MAIN\" />\n        <category android:name=\"android.intent.category.LAUNCHER\" />\n      </intent-filter>\n    </activity>\n\n  </application>\n</manifest>\n"},
      {name:"app/src/main/res/values/strings.xml",content:
"<resources>\n  <string name=\"app_name\">Feride App</string>\n</resources>\n"},
      {name:"app/src/main/java/com/feride/app/MainActivity.java",content:
"package com.feride.app;\n\nimport android.app.Activity;\nimport android.os.Bundle;\nimport android.webkit.WebChromeClient;\nimport android.webkit.WebSettings;\nimport android.webkit.WebView;\nimport android.webkit.WebViewClient;\n\n" +
"// Affiche l'application web du dossier assets (index.html) dans une WebView plein écran.\npublic class MainActivity extends Activity {\n\n  private WebView web;\n\n" +
"  @Override\n  protected void onCreate(Bundle savedInstanceState) {\n    super.onCreate(savedInstanceState);\n    web = new WebView(this);\n    setContentView(web);\n\n" +
"    WebSettings s = web.getSettings();\n    s.setJavaScriptEnabled(true);\n    s.setDomStorageEnabled(true);\n\n" +
"    web.setWebViewClient(new WebViewClient());\n    web.setWebChromeClient(new WebChromeClient());\n    web.loadUrl(\"file:///android_asset/index.html\");\n  }\n\n" +
"  @Override\n  public void onBackPressed() {\n    if (web.canGoBack()) {\n      web.goBack();\n    } else {\n      super.onBackPressed();\n    }\n  }\n}\n"},
      {name:".github/workflows/build-apk.yml",content:
"name: Build APK\n\non:\n  push:\n    branches: [ main, master ]\n  workflow_dispatch:\n\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n" +
"      - uses: actions/checkout@v4\n\n" +
"      - uses: actions/setup-java@v4\n        with:\n          distribution: temurin\n          java-version: '17'\n\n" +
"      - uses: gradle/actions/setup-gradle@v4\n        with:\n          gradle-version: '8.7'\n\n" +
"      - name: Build debug APK\n        run: gradle assembleDebug --no-daemon\n\n" +
"      - uses: actions/upload-artifact@v4\n        with:\n          name: app-debug-apk\n          path: app/build/outputs/apk/debug/app-debug.apk\n"},
      {name:"LISEZ-MOI.txt",content:
"PROJET ANDROID (APK) - créé par FERIDE AI\n\n" +
"1. Crée un dépôt GitHub et ajoute TOUS les fichiers de ce dossier, avec les mêmes chemins\n   (sur GitHub : Add file > Create new file, tape le chemin complet avec des /, colle le contenu).\n" +
"2. Fais un commit sur la branche main.\n" +
"3. Ouvre l'onglet Actions : la tâche « Build APK » démarre toute seule (3 à 8 minutes).\n" +
"4. Quand elle est verte, ouvre-la et télécharge « app-debug-apk » en bas de la page, puis installe app-debug.apk sur ton téléphone.\n\n" +
"Ton application web se trouve dans app/src/main/assets/ (index.html). Modifie-la, fais un commit, et l'APK se reconstruit.\n"}
    ];
  }

  function downloadBlob(blob,filename){
    var url=URL.createObjectURL(blob), a=document.createElement("a");
    a.href=url; a.download=filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){URL.revokeObjectURL(url)},4000);
  }

  function projectFiles(files,kind){
    if(kind!=="apk") return files;
    var web=files.map(function(f){ return {name:"app/src/main/assets/"+f.name.replace(/^\/+/,""),content:f.content}; });
    return androidTemplate().concat(web);
  }

  function renderProject(wait,res,kind){
    var html=res.intro?md(res.intro):"";
    wait.innerHTML=html;
    var all=projectFiles(res.files,kind);
    var box=document.createElement("div"); box.className="proj";
    var top=document.createElement("div"); top.className="top";
    var lab=document.createElement("b");
    lab.textContent=all.length+" fichier(s)"+(kind==="apk"?" (projet Android complet + GitHub Actions)":"");
    var zip=document.createElement("button"); zip.className="zip"; zip.textContent="Télécharger le ZIP";
    zip.onclick=function(){ downloadBlob(makeZip(all),"feride-projet-"+Date.now()+".zip"); };
    top.appendChild(lab); top.appendChild(zip); box.appendChild(top);
    all.forEach(function(f){
      var d=document.createElement("details");
      var sm=document.createElement("summary");
      var nm=document.createElement("span"); nm.textContent=f.name;
      var cp=document.createElement("button"); cp.className="cp"; cp.textContent="Copier";
      cp.onclick=function(e){ e.preventDefault(); e.stopPropagation();
        navigator.clipboard&&navigator.clipboard.writeText(f.content); cp.textContent="Copié"; setTimeout(function(){cp.textContent="Copier"},1200); };
      sm.appendChild(nm); sm.appendChild(cp); d.appendChild(sm);
      var pre=document.createElement("pre"), code=document.createElement("code"); code.textContent=f.content; pre.appendChild(code); d.appendChild(pre);
      box.appendChild(d);
    });
    wait.appendChild(box);
    var extra="";
    if(res.truncated) extra+='<div style="color:#ffb4bd;font-size:13px;margin-top:8px">Le dernier fichier a été coupé (réponse trop longue). Demande : « continue et renvoie le dernier fichier en entier ».</div>';
    if(kind==="apk" && !res.files.some(function(f){return /(^|\/)index\.html$/i.test(f.name)}))
      extra+='<div style="color:#ffb4bd;font-size:13px;margin-top:8px">Il manque index.html dans l\'application web : demande-le avant de construire l\'APK.</div>';
    if(res.outro) extra+='<div style="margin-top:8px">'+md(res.outro)+'</div>';
    if(kind==="apk") extra+='<div class="small">Les étapes pour obtenir l\'APK sont dans LISEZ-MOI.txt (dans le ZIP).</div>';
    var holder=document.createElement("div"); holder.innerHTML=extra; wait.appendChild(holder);
    scroll();
  }

  async function runCode(text){
    var kdl=KINDS.filter(function(q){return q.k===codeKind})[0].label;
    addMsg("user",esc(text)+'<div class="small">Création de code : '+esc(kdl)+'</div>');
    busy=true; input.value=""; autoGrow();
    var wait=addMsg("ai",'<span class="typing">Création du projet...</span>');
    var kind=codeKind;
    try{
      codeHistory.push({role:"user",content:text});
      var payload=codeHistory.slice(-4).map(function(m){return {role:m.role,content:m.content}});
      var data=await streamChat(payload,false,function(full){
        var n=(full.match(/^=== FILE: /gm)||[]).length;
        wait.innerHTML='<span class="typing">Création du projet... '+n+' fichier(s), '+full.length+' caractères</span>';
        scroll();
      },{mode:"code",kind:kind});
      codeHistory.push({role:"assistant",content:data.reply});
      var res=parseFiles(data.reply);
      if(res.files.length===0){
        wait.innerHTML=md(data.reply); addTools(wait,data.reply);
      }else{
        renderProject(wait,res,kind);
      }
    }catch(err){
      codeHistory.pop();
      wait.className="msg err"; wait.textContent=err.message||"Erreur réseau.";
    }finally{
      busy=false;
    }
  }

  // ---------- Réponse en flux (le texte arrive au fur et à mesure) ----------
  async function streamChat(payload,voice,onDelta,extra){
    var res=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify(Object.assign({messages:payload,voice:!!voice,stream:true},extra||{}))});
    if(!res.ok){ var ej=await res.json().catch(function(){return {}}); throw new Error(ej.error||"Erreur serveur"); }
    var imgs=parseInt(res.headers.get("x-images-received")||"0",10);
    var ct=res.headers.get("content-type")||"";
    if(ct.indexOf("text/event-stream")<0){
      var d=await res.json();
      onDelta(d.reply||"");
      return {reply:d.reply||"",images_received:d.images_received};
    }
    var reader=res.body.getReader(), dec=new TextDecoder(), buf="", full="";
    while(true){
      var r=await reader.read();
      if(r.done) break;
      buf+=dec.decode(r.value,{stream:true});
      var lines=buf.split("\n"); buf=lines.pop();
      for(var i=0;i<lines.length;i++){
        var line=lines[i].trim();
        if(line.indexOf("data:")!==0) continue;
        var s=line.slice(5).trim();
        if(!s||s==="[DONE]") continue;
        try{
          var o=JSON.parse(s), piece="";
          if(o.choices&&o.choices[0]){
            var c=o.choices[0];
            piece=(c.delta&&c.delta.content)||c.text||"";
          }else if(typeof o.response==="string"){ piece=o.response; }
          if(typeof piece==="string"&&piece){ full+=piece; onDelta(full); }
        }catch(e){}
      }
    }
    if(!full.trim()) throw new Error("Réponse vide du modèle.");
    return {reply:full,images_received:imgs};
  }

  // ---------- Envoi (texte) ----------
  async function send(text){
    if(busy) return;
    stopDictation();
    text=(text||"").trim();
    if(!text && !pendingImage && !pendingDoc) return;

    var img=pendingImage, doc=pendingDoc;

    if(codeOn){
      if(!text && !doc){ addMsg("err","Décris le projet à créer."); return; }
      var ctext=text;
      if(doc){ ctext=(text?text+"\n\n":"")+"Fichier « "+doc.name+" » :\n"+doc.text; }
      pendingImage=null; pendingDoc=null; renderPreview();
      return runCode(ctext);
    }

    if(studioOn){
      var needsPhoto = preset!=="create" && preset!=="free";
      if(needsPhoto && !img){ addMsg("err","Ce type de retouche demande une photo : joins-en une avec le bouton +."); return; }
      if(!img && !text){ addMsg("err","Décris l'image à créer."); return; }
      pendingImage=null; renderPreview();
      return runStudio(text,img);
    }

    // Photo + demande de modification (même sans ouvrir le studio) -> vraie retouche IA
    if(img && !doc && wantsEdit(text)){
      preset=guessPreset(text);
      pendingImage=null; renderPreview();
      return runStudio(text,img);
    }

    pendingImage=null; pendingDoc=null; renderPreview();

    var fullText=text;
    if(doc) fullText=(text?text+"\n\n":"")+"Contenu du fichier « "+doc.name+" » :\n```\n"+doc.text+"\n```";
    if(!fullText && img) fullText="Décris et analyse cette image en détail.";

    var shown=esc(text||(img?"Analyse cette image":"(fichier)"));
    if(doc) shown+='<br>Fichier : '+esc(doc.name);
    if(img) shown+='<img src="'+img+'">';
    addMsg("user",shown);

    busy=true; input.value=""; autoGrow();
    var wait=addMsg("ai",'<span class="typing">FERIDE AI réfléchit...</span>');

    try{
      history.push({role:"user",content:fullText,images:img?[img]:[]});
      var payload=history.map(function(m,i){
        var o={role:m.role,content:m.content};
        if(i===history.length-1 && m.images && m.images.length) o.images=m.images;
        return o;
      });
      var data=await streamChat(payload,false,function(full){ wait.innerHTML=md(full); scroll(); });

      var note="";
      if(img && data.images_received===0) note='<div style="color:#ffb4bd;font-size:12px;margin-bottom:6px">L\'image n\'est pas arrivée au serveur.</div>';
      wait.innerHTML=note+md(data.reply);
      addTools(wait,data.reply);
      if(img){
        var tb=wait.querySelector(".tools");
        var rb=document.createElement("button"); rb.textContent="Retoucher cette photo"; rb.className="main";
        rb.onclick=function(){ preset=guessPreset(text); runStudio(text,img); };
        if(tb) tb.appendChild(rb);
      }
      history[history.length-1].images=[];
      history.push({role:"assistant",content:data.reply});
      scroll();
    }catch(err){
      wait.className="msg err";
      wait.textContent=err.message||"Erreur réseau.";
    }finally{
      busy=false;
    }
  }

  async function runStudio(text,img){
    var label=PRESETS.filter(function(p){return p.k===preset})[0].label;
    var shown=esc(text||label)+'<div class="small">Studio photo : '+esc(label)+'</div>';
    if(img) shown+='<img src="'+img+'">';
    addMsg("user",shown);

    busy=true; input.value=""; autoGrow();
    var wait=addMsg("ai",'<span class="typing">FERIDE AI retouche l\'image... (10 à 30 secondes)</span>');

    try{
      var body={prompt:text,action:preset==="create"?"create":preset};
      if(img){
        var p=await prepareForEdit(img);
        body.image=p.data; body.width=p.width; body.height=p.height;
        if(p.hd) body.image_hd=p.hd;
      }else{
        body.width=1024; body.height=1024;
      }
      var r=await fetch("/api/image",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      var j=await r.json();
      if(!r.ok||!j.image) throw new Error(j.error||"Erreur image");

      wait.innerHTML=(j.edited?"Voici ta photo modifiée :":"Voici l'image créée :")+
        '<img src="'+j.image+'">'+
        '<div class="small">Instruction envoyée au modèle : '+esc(j.prompt_used||"")+'</div>';
      var t=document.createElement("div"); t.className="tools";
      var dl=document.createElement("a"); dl.textContent="Télécharger PNG"; dl.href=j.image; dl.download="feride-ai-"+Date.now()+".png"; dl.className="main";
      var dj=document.createElement("button"); dj.textContent="Télécharger JPEG";
      dj.onclick=function(){
        dataUrlToJpegUrl(j.image).then(function(u){ saveLink(u,"feride-ai-"+Date.now()+".jpg"); })
          .catch(function(){ dj.textContent="Erreur JPEG"; });
      };
      var again=document.createElement("button"); again.textContent="Modifier encore";
      again.onclick=function(){
        pendingImage=j.image; renderPreview();
        if(!studioOn) setStudio(true);
        preset="free"; buildChips(); input.placeholder=PRESETS[0].hint; input.focus();
      };
      t.appendChild(dl); t.appendChild(dj); t.appendChild(again); wait.appendChild(t);
      scroll();
      saveImage({id:Date.now(),date:Date.now(),prompt:text||label,image:j.image,edited:!!j.edited});
      history.push({role:"user",content:"[Studio photo] "+(text||label)});
      history.push({role:"assistant",content:"[image générée]"});
    }catch(err){
      wait.className="msg err";
      wait.textContent=err.message||"Erreur réseau.";
    }finally{
      busy=false;
    }
  }

  $("send").onclick=function(){send(input.value)};
  input.addEventListener("keydown",function(e){ if(e.key==="Enter"&&!e.shiftKey&&window.innerWidth>700){e.preventDefault();send(input.value)} });
  function autoGrow(){input.style.height="auto"; input.style.height=Math.min(input.scrollHeight,140)+"px"}
  input.addEventListener("input",autoGrow);

  $("newChat").onclick=function(){
    endCall(); stopDictation(); setCode(false); codeHistory=[];
    history=[];pendingImage=null;pendingDoc=null;renderPreview();setStudio(false);stopSpeak();welcome();
  };

  // =====================================================================
  //  VOIX
  // =====================================================================
  var SR=window.SpeechRecognition||window.webkitSpeechRecognition;

  // ----- Synthèse vocale (lecture phrase par phrase, voix française choisie) -----
  var frVoice=null, speakToken=0;
  function pickVoice(){
    if(!window.speechSynthesis) return;
    var vs=speechSynthesis.getVoices().filter(function(v){return /^fr/i.test(v.lang)});
    frVoice=vs.filter(function(v){return /google|natural|online|neural/i.test(v.name)})[0]||vs[0]||null;
  }
  if(window.speechSynthesis){ pickVoice(); speechSynthesis.onvoiceschanged=pickVoice; }

  function cleanForSpeech(t){
    return t.replace(/```[\s\S]*?```/g," (voir le code à l'écran). ")
            .replace(/[*#`_>|]/g,"")
            .replace(/https?:\/\/\S+/g," lien ")
            .replace(/\s+/g," ").trim();
  }
  function splitSentences(t){
    var raw=cleanForSpeech(t).match(/[^.!?…]+[.!?…]*/g)||[];
    var out=[], cur="";
    raw.forEach(function(s){
      cur+=s;
      if(cur.length>=40){ out.push(cur.trim()); cur=""; }
    });
    if(cur.trim()) out.push(cur.trim());
    return out;
  }
  function stopSpeak(){
    speakToken++;
    if(window.speechSynthesis) speechSynthesis.cancel();
  }
  function speakChunks(text,done){
    if(!window.speechSynthesis){ if(done) done(); return }
    stopSpeak();
    var token=speakToken, parts=splitSentences(text), i=0;
    function next(){
      if(token!==speakToken) return;
      if(i>=parts.length){ if(done) done(); return }
      var u=new SpeechSynthesisUtterance(parts[i++]);
      u.lang="fr-FR"; if(frVoice) u.voice=frVoice; u.rate=1.05;
      u.onend=next; u.onerror=next;
      speechSynthesis.speak(u);
    }
    next();
  }

  // ----- Dictée (micro) : tu parles, le texte s'écrit, tu relis puis tu envoies -----
  var dRec=null, dictating=false, dBase="";
  function startDictation(){
    if(!SR){ addMsg("err","La dictée n'est pas disponible sur ce navigateur (utilise Chrome)."); return }
    stopSpeak();
    dictating=true; $("mic").classList.add("on");
    dBase=input.value.trim()?input.value.trim()+" ":"";
    runDict();
  }
  function runDict(){
    var r=new SR(); dRec=r;
    r.lang="fr-FR"; r.continuous=true; r.interimResults=true;
    r.onresult=function(e){
      var t="";
      for(var i=0;i<e.results.length;i++) t+=e.results[i][0].transcript+" ";
      input.value=dBase+t.trim(); autoGrow();
    };
    r.onerror=function(e){
      if(e.error==="not-allowed"||e.error==="service-not-allowed"){
        stopDictation(); addMsg("err","Micro refusé : autorise le micro pour ce site dans les réglages du navigateur.");
      }
    };
    r.onend=function(){
      if(dictating && dRec===r){
        dBase=input.value.trim()?input.value.trim()+" ":"";
        setTimeout(function(){ if(dictating) runDict() },200);
      }
    };
    try{ r.start() }catch(e){}
  }
  function stopDictation(){
    dictatin
