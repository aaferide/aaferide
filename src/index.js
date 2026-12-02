<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>FERIDE AI</title>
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
  <div id="scenes"></div>
</div>

<footer>
  <div id="menu">
    <button id="mPhoto"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/></svg>Joindre une photo</button>
    <button id="mCamera"><svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>Prendre une photo</button>
    <button id="mFile"><svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>Joindre un fichier texte / code</button>
    <button id="mImage"><svg viewBox="0 0 24 24"><circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4a4.6 4.6 0 0 0 4.6-4.6C22 6 17.5 2 12 2z"/></svg>Studio photo (créer / modifier)</button>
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
    chat.innerHTML='<div class="welcome"><div class="brain">🧠</div><h2>Bonjour ! Je suis FERIDE AI.</h2><div>Pose une question, envoie une photo, ou appuie sur le bouton blanc pour parler.</div><div class="small">v3.0</div></div>';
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
    return {data:small.data,width:Math.round(ow/16)*16,height:Math.round(oh/16)*16};
  }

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
  }

  var SCENES=[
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
      var r=await fetch("/api/image",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({prompt:"Beautiful realistic landscape photo "+sc.p,action:"create",width:1024,height:768})});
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
    studioOn=on;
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
  function wantsEdit(t){
    t=(t||"").toLowerCase();
    if(!t) return false;
    if(/(d[eé]cri|analys|que vois|qu'est-ce|qu.est ce|explique|traduis|lis |lire |c'est quoi|dis-moi ce)/.test(t)) return false;
    return /(paysage|france|montagne|oc[eé]an|tour eiffel|modifi|chang|mets|met |mettre|remplace|ajout|supprim|enl[eè]v|retire|retouch|transform|am[eé]liore|rends|rend |place[- ]moi|habille|costume|robe|chemise|veste|pantalon|cravate|boubou|tenue|v[eê]tement|fond|arri[eè]re|lumi[eè]re|nettet|assis|debout|marche|montage|cr[eé]e|g[eé]n[eè]re)/.test(t);
  }
  function guessPreset(t){
    t=(t||"").toLowerCase();
    if(/(nettet|qualit|flou|haute d[eé]f|am[eé]liore)/.test(t)) return "enhance";
    if(/(v[eê]tement|habit|costume|robe|chemise|veste|pantalon|t-?shirt|cravate|boubou|tenue)/.test(t)) return "clothes";
    if(/(assis|debout|march|position|pose|courir)/.test(t)) return "pose";
    if(/(paysage|france|paris|oc[eé]an|montagne|d[eé]sert|neige|for[eê]t|tour eiffel|dubai|dubaï|safari|lavande|alpes|riviera|c[oô]te d.azur|en mer|plage|d[eé]cor)/.test(t)) return "scene";
    if(/(lumi|fond|arri[eè]re|[eé]clairage|coucher)/.test(t)) return "light";
    if(/(place[- ]moi|montage|devant)/.test(t)) return "montage";
    if(/(ajout|supprim|enl[eè]v|retire|objet|lunettes|montre|sac)/.test(t)) return "objects";
    return "free";
  }

  // ---------- Réponse en flux (le texte arrive au fur et à mesure) ----------
  async function streamChat(payload,voice,onDelta){
    var res=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({messages:payload,voice:!!voice,stream:true})});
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
      var dl=document.createElement("a"); dl.textContent="Télécharger"; dl.href=j.image; dl.download="feride-ai-"+Date.now()+".png"; dl.className="main";
      var again=document.createElement("button"); again.textContent="Modifier encore";
      again.onclick=function(){
        pendingImage=j.image; renderPreview();
        if(!studioOn) setStudio(true);
        preset="free"; buildChips(); input.placeholder=PRESETS[0].hint; input.focus();
      };
      t.appendChild(dl); t.appendChild(again); wait.appendChild(t);
      scroll();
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
    endCall(); stopDictation();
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
    dictating=false; $("mic").classList.remove("on");
    try{ dRec&&dRec.stop() }catch(e){}
  }
  $("mic").onclick=function(){ if(dictating) stopDictation(); else startDictation(); };

  // ----- Conversation vocale continue (bouton blanc) -----
  var voiceOn=false, vRec=null, vState="listen", wl=null;
  function setState(s){
    vState=s;
    $("orb").className=s;
    $("callState").textContent=
      s==="listen"?"Je t'écoute... prends ton temps (touche la bulle pour envoyer)":
      s==="think"?"Je réfléchis...":
      "Je parle... (touche la bulle pour me couper)";
  }
  async function lockScreen(){ try{ wl=await navigator.wakeLock.request("screen") }catch(e){} }
  function unlockScreen(){ try{ wl&&wl.release() }catch(e){} wl=null }

  function startCall(){
    if(!SR){ addMsg("err","La conversation vocale demande Chrome (reconnaissance vocale indisponible ici)."); return }
    stopDictation(); setStudio(false);
    voiceOn=true;
    $("call").style.display="flex";
    $("callText").textContent="";
    lockScreen();
    vListen();
  }
  function endCall(){
    voiceOn=false;
    try{ vRec&&vRec.abort() }catch(e){}
    vRec=null;
    stopSpeak(); unlockScreen();
    $("call").style.display="none";
  }

  // Écoute patiente : on attend SILENCE_MS de silence complet avant d'envoyer
  var SILENCE_MS=3000, vSendNow=null;
  function vListen(){
    if(!voiceOn) return;
    setState("listen"); $("callText").textContent="";
    var acc="", sess="", sent=false, timer=null, r=null;
    function fullText(){ return (acc+" "+sess).trim(); }
    function fire(){
      if(sent) return;
      var txt=fullText();
      if(!txt) return;
      sent=true; clearTimeout(timer); vSendNow=null;
      try{ r&&r.abort() }catch(e){}
      voiceTurn(txt);
    }
    vSendNow=fire;
    function startSession(){
      if(!voiceOn || sent) return;
      r=new SR(); vRec=r; sess="";
      r.lang="fr-FR"; r.interimResults=true; r.continuous=true;
      r.onresult=function(e){
        var t="";
        for(var i=0;i<e.results.length;i++) t+=e.results[i][0].transcript+" ";
        sess=t.trim();
        $("callText").textContent=fullText();
        clearTimeout(timer);
        if(fullText()) timer=setTimeout(fire,SILENCE_MS);
      };
      r.onerror=function(e){
        if(e.error==="not-allowed"||e.error==="service-not-allowed"){
          endCall(); addMsg("err","Micro refusé : autorise le micro pour ce site dans les réglages du navigateur.");
        }
      };
      r.onend=function(){
        if(voiceOn && !sent && vRec===r){
          acc=fullText(); sess="";
          setTimeout(startSession,150);
        }
      };
      try{ r.start() }catch(e){}
    }
    startSession();
  }

  // ----- Lecture en flux : on parle dès que la première phrase est prête -----
  var sq={token:0,items:[],speaking:false,finished:false,done:null,idx:0};
  function sqStart(done){
    stopSpeak();
    sq={token:speakToken,items:[],speaking:false,finished:false,done:done,idx:0};
  }
  function sqPush(raw){
    var c=cleanForSpeech(raw);
    if(c) sq.items.push(c);
  }
  function sqFeed(full,final){
    var rest=full.slice(sq.idx), re=/[^.!?…\n]*[.!?…\n]+\s*/g, m;
    while((m=re.exec(rest))&&m[0].length>0){
      sqPush(m[0]); sq.idx+=m[0].length;
    }
    if(final){
      var tail=full.slice(sq.idx);
      if(tail.trim()) sqPush(tail);
      sq.idx=full.length;
    }
    sqPump();
  }
  function sqPump(){
    if(sq.token!==speakToken || sq.speaking) return;
    var item=sq.items.shift();
    if(!item){
      if(sq.finished && sq.done){ var d=sq.done; sq.done=null; d(); }
      return;
    }
    sq.speaking=true;
    var tk=sq.token;
    var u=new SpeechSynthesisUtterance(item);
    u.lang="fr-FR"; if(frVoice) u.voice=frVoice; u.rate=1.05;
    function after(){ if(tk!==speakToken) return; sq.speaking=false; sqPump(); }
    u.onend=after; u.onerror=after;
    speechSynthesis.speak(u);
  }

  async function voiceTurn(text){
    setState("think");
    addMsg("user",esc(text));
    history.push({role:"user",content:text,images:[]});
    var payload=history.map(function(m){return {role:m.role,content:m.content}});
    payload[payload.length-1].content=text+
      "\n\n(Mode conversation vocale : réponds en français parlé et naturel, en 2 à 4 phrases courtes, sans titres, sans listes, sans symboles.)";
    var wait=addMsg("ai",'<span class="typing">...</span>');
    sqStart(function(){ if(voiceOn) vListen(); });
    var started=false;
    try{
      var data=await streamChat(payload,true,function(full){
        wait.innerHTML=md(full); scroll();
        if(!voiceOn || sq.token!==speakToken) return;
        if(!started){ started=true; setState("speak"); }
        $("callText").textContent=cleanForSpeech(full).slice(-160);
        sqFeed(full,false);
      });
      addTools(wait,data.reply);
      history.push({role:"assistant",content:data.reply});
      if(!voiceOn || sq.token!==speakToken) return;
      if(!started){ setState("speak"); }
      sqFeed(data.reply,true);
      sq.finished=true;
      sqPump();
    }catch(err){
      stopSpeak();
      wait.className="msg err"; wait.textContent=err.message||"Erreur réseau.";
      history.pop();
      if(voiceOn){ $("callText").textContent="Erreur : "+(err.message||"réseau"); setTimeout(vListen,1500); }
    }
  }

  // Toucher la bulle pendant que l'IA parle = la couper et reprendre l'écoute
  $("orb").onclick=function(){
    if(!voiceOn) return;
    if(vState==="speak"){ stopSpeak(); vListen(); }
    else if(vState==="listen" && vSendNow){ vSendNow(); }
  };
  $("callEnd").onclick=endCall;
  $("voice").onclick=startCall;

  welcome();
})();
</script>
</body>
</html>

