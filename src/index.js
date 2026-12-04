// FERIDE AI - Worker Cloudflare (v4.2) : analyse d'images + studio de retouche photo IA
// v4.1 : protection de base (origine, tailles, limite de requêtes, erreurs sans détails internes).
// v4.2 : consignes d'identité du visage et de cadrage améliorées pour les retouches,
//        et prise en charge d'une 2e image de référence (gros plan du visage), optionnelle.
// Les autres fonctions (chat, code, icônes) sont inchangées.
const CHAT_MODEL = "@cf/google/gemma-4-26b-a4b-it"; // multimodal (texte + image)
const IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-9b"; // génération + édition (plus fidèle que le 4b)
const IMAGE_FALLBACK = "@cf/black-forest-labs/flux-2-klein-4b"; // secours automatique si le 9b échoue

// OPTION PREMIUM (payante, facturée par Cloudflare à chaque image) : meilleure fidélité du visage,
// photo d'entrée en haute définition. Pour l'activer, mets entre les guillemets :
//   black-forest-labs/flux-2-pro-preview
// Laisse "" pour rester sur les modèles ci-dessus. En cas d'erreur, le Worker retombe tout seul sur le klein.
const PREMIUM_MODEL = "";

const SYSTEM_PROMPT =
  "Tu es FERIDE AI, un assistant professionnel et polyvalent (informatique, réseaux, programmation, " +
  "cybersécurité défensive, bases de données, Android, serveurs, diagnostic, analyse d'erreurs et de logs). " +
  "Réponds dans la langue de l'utilisateur, de façon claire et structurée. " +
  "Quand une image est jointe, regarde-la réellement : décris son contenu précis, lis le texte visible " +
  "et réponds à la question posée. N'invente jamais ce que tu ne vois pas.";

// ---------------------------------------------------------------- MODE CODE (création de projets)
const CODE_SYSTEM =
  "Tu es FERIDE CODE, ingénieur logiciel senior. Tu crées des projets COMPLETS, fonctionnels et prêts à l'emploi. " +
  "Réponds ainsi : d'abord 1 à 3 phrases en français qui résument ce que tu vas créer, puis TOUS les fichiers, " +
  "chacun dans ce format exact, sans aucune balise markdown autour :\n" +
  "=== FILE: chemin/du/fichier.ext ===\n(contenu complet du fichier)\n=== END FILE ===\n" +
  "Règles : fichiers COMPLETS (jamais de morceaux, jamais de « ... » ni de « reste du code »), chemins relatifs, " +
  "code propre et commenté en français, aucune explication entre les fichiers. " +
  "Après le dernier fichier, écris 2 à 5 lignes en français pour expliquer comment l'utiliser. " +
  "Si on te demande de modifier un projet précédent, renvoie TOUS les fichiers modifiés en entier.";

const CODE_KINDS = {
  web: "Crée un site ou une application web : index.html, style.css, script.js (HTML/CSS/JS pur, sans dépendance externe, interface mobile responsive).",
  apk:
    "Crée UNIQUEMENT l'application web mobile (index.html, style.css, script.js ; HTML/CSS/JS pur, sans CDN, " +
    "chemins relatifs, interface mobile plein écran) qui sera intégrée dans une application Android (APK) via une WebView. " +
    "N'écris PAS de projet Android : il est ajouté automatiquement.",
  python: "Crée un programme Python complet (main.py, requirements.txt si nécessaire, README.md).",
  worker: "Crée un Cloudflare Worker complet (src/index.js, wrangler.jsonc, et public/index.html si une interface est utile).",
  free: "",
};

// Types de retouche proposés dans le studio photo
const PRESETS = {
  clothes: "Change ONLY the clothing worn by the person, as requested.",
  pose: "Change the body pose of the person (for example sitting, standing or walking), as requested.",
  objects: "Add or remove objects in the scene, as requested.",
  light: "Change the lighting and/or the background of the photo, as requested.",
  enhance: "Improve the quality, sharpness, clarity and detail of the photo without changing its content or composition.",
  montage: "Make a realistic photo composite by placing the person in the scene described, as requested.",
  scene:
    "Place the person into the scene described, as a natural, realistic photo. " +
    "Use a medium shot (chest up) so the face stays large and clear, with the person seated or standing at a natural spot in the scene. " +
    "Include every element the user mentions (table, food, drinks, scenery) in the foreground or the background. " +
    "Match the lighting, perspective, shadows and color grading so the person truly looks present in the place.",
  free: "Edit the photo exactly as requested.",
};

// Placé EN PREMIER dans chaque retouche pour garder la même personne
const KEEP_IDENTITY =
  "IDENTITY LOCK, highest priority: the person in image 0 must stay clearly recognizable as the exact same individual: " +
  "same face shape, eyes, eyebrows, nose, mouth, beard or no beard, hairline, skin tone and apparent age. " +
  "Do not beautify, slim, lighten or alter the face in any way. " +
  "Keep the person's current clothes unless the request explicitly asks to change them. " +
  "Keep every element that is not mentioned in the request unchanged. " +
  "Photorealistic, natural result, correct anatomy, no distortion.";

const FACE_REF =
  " Image 1 is a close-up of the same person's face: use it as the identity reference for the face.";

// ---------------------------------------------------------------- PROTECTION (v4.1)
// L'interface et l'API sont sur le même site : aucun accès depuis un autre site n'est nécessaire.
// On n'envoie donc plus d'en-têtes CORS ouverts à tous.
const CORS = {};

const MAX_BODY_CHAT = 5000000;   // taille maximale d'une requête de chat (caractères)
const MAX_BODY_IMAGE = 8000000;  // taille maximale d'une requête image
const MAX_DATAURL_CHARS = 4000000; // taille maximale d'une image envoyée
const MAX_TEXT_CHARS = 220000;   // taille maximale d'un message texte

// Limite de requêtes par adresse IP et par minute (protection de base, par instance du Worker).
const LIMITS = {
  chat: { max: 30, windowMs: 60000 },
  image: { max: 6, windowMs: 60000 },
};
const hits = new Map();

function rateLimited(request, kind) {
  const ip = request.headers.get("CF-Connecting-IP") || "inconnu";
  const key = kind + ":" + ip;
  const now = Date.now();
  const lim = LIMITS[kind];
  const list = (hits.get(key) || []).filter((t) => now - t < lim.windowMs);
  if (list.length >= lim.max) {
    hits.set(key, list);
    return true;
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) {
    for (const [k, v] of hits) {
      if (!v.length || now - v[v.length - 1] > 120000) hits.delete(k);
    }
  }
  return false;
}

// Accepte uniquement les appels venant de ta propre page.
function sameOrigin(request, url) {
  const o = request.headers.get("Origin");
  if (o) return o === url.origin;
  const ref = request.headers.get("Referer");
  return !!ref && ref.indexOf(url.origin + "/") === 0;
}

async function readJson(request, maxChars) {
  const len = parseInt(request.headers.get("Content-Length") || "0", 10);
  if (len > maxChars) return { error: "Requête trop volumineuse.", status: 413 };
  let text;
  try {
    text = await request.text();
  } catch (e) {
    return { error: "Requête illisible.", status: 400 };
  }
  if (text.length > maxChars) return { error: "Requête trop volumineuse.", status: 413 };
  try {
    return { body: JSON.parse(text) };
  } catch (e) {
    return { error: "Requête invalide.", status: 400 };
  }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS },
  });
}

function isImageDataUrl(s) {
  return (
    typeof s === "string" &&
    s.length <= MAX_DATAURL_CHARS &&
    /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(s)
  );
}

function dataUrlToBlob(dataUrl) {
  const [head, b64] = dataUrl.split(",");
  const mime = head.match(/data:(.*?);base64/)[1];
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function extractText(result) {
  if (!result) return "";
  if (typeof result === "string") return result;
  if (result.choices && result.choices[0]) {
    const m = result.choices[0].message || {};
    if (typeof m.content === "string") return m.content;
    if (Array.isArray(m.content)) return m.content.map((p) => p.text || "").join("");
  }
  if (typeof result.response === "string") return result.response;
  return "";
}

function clampDim(v) {
  let n = parseInt(v, 10);
  if (!n) n = 1024;
  n = Math.min(1024, Math.max(256, n));
  return Math.round(n / 16) * 16; // le modèle veut des multiples de 16
}

// ---------------------------------------------------------------- CHAT (analyse d'images)
async function handleChat(request, env) {
  const parsed = await readJson(request, MAX_BODY_CHAT);
  if (parsed.error) return json({ error: parsed.error }, parsed.status);
  const body = parsed.body;
  if (!body || !Array.isArray(body.messages)) {
    return json({ error: "Requête invalide : 'messages' manquant." }, 400);
  }

  let imagesReceived = 0;
  const codeMode = body.mode === "code";
  const systemText = codeMode ? CODE_SYSTEM + "\n" + (CODE_KINDS[body.kind] || "") : SYSTEM_PROMPT;
  const maxTokens = codeMode ? 8000 : body.voice ? 400 : 2048;
  const messages = [{ role: "system", content: systemText }];

  for (const m of body.messages.slice(codeMode ? -6 : -20)) {
    const role = m.role === "assistant" ? "assistant" : "user";
    const text = String(m.content || "");
    if (text.length > MAX_TEXT_CHARS) {
      return json({ error: "Message trop long : réduis le texte ou le fichier joint." }, 413);
    }
    const imgs = !codeMode && Array.isArray(m.images) ? m.images.filter(isImageDataUrl).slice(0, 4) : [];

    if (role === "user" && imgs.length > 0) {
      imagesReceived += imgs.length;
      messages.push({
        role,
        content: [
          { type: "text", text: text || "Décris cette image en détail." },
          ...imgs.map((url) => ({ type: "image_url", image_url: { url } })),
        ],
      });
    } else {
      messages.push({ role, content: text });
    }
  }

  try {
    if (body.stream) {
      const stream = await env.AI.run(CHAT_MODEL, {
        messages,
        max_tokens: maxTokens,
        stream: true,
        chat_template_kwargs: { enable_thinking: false },
      });
      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache",
          "x-images-received": String(imagesReceived),
          ...CORS,
        },
      });
    }

    const result = await env.AI.run(CHAT_MODEL, {
      messages,
      max_tokens: maxTokens,
      chat_template_kwargs: { enable_thinking: false }, // réponse directe, sans longue réflexion
    });
    const reply = extractText(result).trim();
    if (!reply) return json({ error: "Réponse vide du modèle.", images_received: imagesReceived }, 502);
    return json({ reply, images_received: imagesReceived, model: CHAT_MODEL });
  } catch (e) {
    // Journal technique : message d'erreur seulement, jamais le contenu des conversations.
    console.error("chat error:", e && e.message ? e.message : String(e));
    return json({ error: "Erreur du modèle IA (code E-CHAT). Réessaie dans un instant.", images_received: imagesReceived }, 500);
  }
}

// ---------------------------------------------------------------- STUDIO PHOTO (génération + retouche)
// Étape 1 : le LLM transforme la demande (en français) en instruction anglaise précise.
// Étape 2 : FLUX.2 applique la retouche sur la vraie photo envoyée.
async function buildPrompt(env, action, userText, hasImg, hasFace) {
  const task = hasImg
    ? PRESETS[action] || PRESETS.free
    : "Generate a brand new image from the description.";

  let edit = userText;
  try {
    const r = await env.AI.run(CHAT_MODEL, {
      max_tokens: 400,
      chat_template_kwargs: { enable_thinking: false },
      messages: [
        {
          role: "system",
          content:
            "You write prompts for the FLUX.2 image model. Convert the user's request (any language) into ONE concise " +
            "English instruction of at most 80 words, precise about what changes. " +
            "Mention EVERY element the user asks for (table, food, drinks, scenery, place). " +
            "Describe a natural medium shot (chest up) so the face stays large and clear. " +
            "Do not mention clothing unless the user asks for it. Do not describe the person's face or identity (it is handled separately). " +
            "Output only the instruction, without quotes and without explanation.",
        },
        { role: "user", content: "Task: " + task + "\nUser request: " + (userText || "(none, use sensible defaults)") },
      ],
    });
    const t = extractText(r).trim().replace(/^["'\s]+|["'\s]+$/g, "");
    if (t) edit = t;
  } catch (e) {
    /* on garde la demande brute */
  }
  if (!edit) edit = task;

  if (!hasImg) return edit + " Photorealistic, high quality, sharp details.";
  return KEEP_IDENTITY + (hasFace ? FACE_REF : "") + " " + edit;
}

async function runKlein(env, model, prompt, width, height, imageBlob, faceBlob) {
  const form = new FormData();
  form.append("prompt", prompt);
  form.append("width", String(width));
  form.append("height", String(height));
  if (imageBlob) form.append("input_image_0", imageBlob, "photo.jpg");
  if (imageBlob && faceBlob) form.append("input_image_1", faceBlob, "visage.jpg");
  const formResponse = new Response(form);
  const result = await env.AI.run(model, {
    multipart: {
      body: formResponse.body,
      contentType: formResponse.headers.get("content-type"),
    },
  });
  if (!result || !result.image) throw new Error("Aucune image générée.");
  return "data:image/png;base64," + result.image;
}

async function runPremium(env, prompt, imageHd) {
  const r = await env.AI.run(PREMIUM_MODEL, { prompt, input_images: [imageHd] });
  const img = r && (r.image || (r.result && r.result.image));
  if (!img || typeof img !== "string") throw new Error("Aucune image (premium).");
  if (img.startsWith("data:")) return img;
  if (/^https?:/i.test(img)) {
    const resp = await fetch(img);
    const buf = new Uint8Array(await resp.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return "data:" + (resp.headers.get("content-type") || "image/jpeg") + ";base64," + btoa(bin);
  }
  return "data:image/png;base64," + img;
}

async function handleImage(request, env) {
  const parsed = await readJson(request, MAX_BODY_IMAGE);
  if (parsed.error) return json({ error: parsed.error }, parsed.status);
  const body = parsed.body;
  if (!body) return json({ error: "Requête invalide." }, 400);

  const hasImg = isImageDataUrl(body.image);
  const hasFace = hasImg && isImageDataUrl(body.image_face);
  const userText = String(body.prompt || "").slice(0, 1000);
  const action = Object.prototype.hasOwnProperty.call(PRESETS, body.action) ? body.action : "free";

  if (!hasImg && action !== "free" && body.action !== "create") {
    return json({ error: "Ce type de retouche demande une photo : joins-en une avec le bouton +." }, 400);
  }
  if (!hasImg && !userText) return json({ error: "Décris l'image à créer." }, 400);

  try {
    const finalPrompt = await buildPrompt(env, action, userText, hasImg, hasFace);
    const width = clampDim(body.width);
    const height = clampDim(body.height);
    const blob = hasImg ? dataUrlToBlob(body.image) : null;
    const faceBlob = hasFace ? dataUrlToBlob(body.image_face) : null;

    let image = null;
    let modelUsed = "";

    // 1) Premium (si activé) : photo haute définition
    if (hasImg && PREMIUM_MODEL && isImageDataUrl(body.image_hd)) {
      try {
        image = await runPremium(env, finalPrompt, body.image_hd);
        modelUsed = PREMIUM_MODEL;
      } catch (e) {
        image = null; // on continue avec le modèle standard
      }
    }

    // 2) Klein 9b, puis klein 4b en secours
    if (!image) {
      try {
        image = await runKlein(env, IMAGE_MODEL, finalPrompt, width, height, blob, faceBlob);
        modelUsed = IMAGE_MODEL;
      } catch (e1) {
        image = await runKlein(env, IMAGE_FALLBACK, finalPrompt, width, height, blob, faceBlob);
        modelUsed = IMAGE_FALLBACK;
      }
    }

    return json({ image, edited: hasImg, prompt_used: finalPrompt, model: modelUsed });
  } catch (e) {
    console.error("image error:", e && e.message ? e.message : String(e));
    return json({ error: "Erreur de génération d'image (code E-IMG). Réessaie dans un instant." }, 500);
  }
}

// ---------------------------------------------------------------- ICÔNE DE L'APPLICATION (PNG généré, aucun fichier image à envoyer)
let CRC_TABLE = null;
function crc32(bytes) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let k = n;
      for (let j = 0; j < 8; j++) k = k & 1 ? 0xedb88320 ^ (k >>> 1) : k >>> 1;
      CRC_TABLE[n] = k >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes) {
  let a = 1, b = 0;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function pngChunk(type, data) {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function makeIconPng(size) {
  // fond bleu en dégradé + lettre F blanche (zone sûre centrale pour les icônes « maskable »)
  const raw = new Uint8Array((size * 4 + 1) * size);
  const inBox = (x, y, x0, x1, y0, y1) => x >= x0 * size && x < x1 * size && y >= y0 * size && y < y1 * size;
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    const t = y / size;
    const r = Math.round(79 + (47 - 79) * t);
    const g = Math.round(140 + (98 - 140) * t);
    const b = Math.round(255 + (214 - 255) * t);
    for (let x = 0; x < size; x++) {
      const white =
        inBox(x, y, 0.33, 0.45, 0.26, 0.74) || // tige
        inBox(x, y, 0.33, 0.68, 0.26, 0.38) || // barre du haut
        inBox(x, y, 0.33, 0.62, 0.46, 0.56);   // barre du milieu
      const o = row + 1 + x * 4;
      raw[o] = white ? 255 : r;
      raw[o + 1] = white ? 255 : g;
      raw[o + 2] = white ? 255 : b;
      raw[o + 3] = 255;
    }
  }
  // zlib « stocké » (sans compression) : simple et fiable
  const blocks = Math.ceil(raw.length / 65535);
  const z = new Uint8Array(2 + raw.length + blocks * 5 + 4);
  z[0] = 0x78; z[1] = 0x01;
  let pos = 2;
  for (let i = 0; i < blocks; i++) {
    const chunk = raw.subarray(i * 65535, Math.min(raw.length, (i + 1) * 65535));
    z[pos++] = i === blocks - 1 ? 1 : 0;
    z[pos++] = chunk.length & 255; z[pos++] = chunk.length >> 8;
    z[pos++] = ~chunk.length & 255; z[pos++] = (~chunk.length >> 8) & 255;
    z.set(chunk, pos); pos += chunk.length;
  }
  new DataView(z.buffer).setUint32(pos, adler32(raw));

  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, size); dv.setUint32(4, size);
  ihdr[8] = 8; ihdr[9] = 6; // 8 bits, RGBA
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", z),
    pngChunk("IEND", new Uint8Array(0)),
  ];
  const total = parts.reduce((n, a) => n + a.length, 0);
  const png = new Uint8Array(total);
  let off = 0;
  for (const a of parts) { png.set(a, off); off += a.length; }
  return png;
}

function iconResponse(size) {
  return new Response(makeIconPng(size), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400", ...CORS },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { status: 204 });

    if (url.pathname === "/api/health") {
      return json({ ok: true, name: "FERIDE AI", version: "4.2", chat_model: CHAT_MODEL, image_model: IMAGE_MODEL, vision: true, image_edit: true, premium: !!PREMIUM_MODEL, code: true });
    }

    if (url.pathname === "/api/chat" && request.method === "POST") {
      if (!sameOrigin(request, url)) return json({ error: "Accès refusé." }, 403);
      if (rateLimited(request, "chat")) return json({ error: "Trop de demandes. Attends une minute puis réessaie." }, 429);
      return handleChat(request, env);
    }
    if (url.pathname === "/api/image" && request.method === "POST") {
      if (!sameOrigin(request, url)) return json({ error: "Accès refusé." }, 403);
      if (rateLimited(request, "image")) return json({ error: "Trop de demandes. Attends une minute puis réessaie." }, 429);
      return handleImage(request, env);
    }

    if (url.pathname === "/icon-192.png") return iconResponse(192);
    if (url.pathname === "/icon-512.png") return iconResponse(512);

    if (url.pathname.startsWith("/api/")) return json({ error: "Route inconnue." }, 404);

    return env.ASSETS.fetch(request); // l'interface : public/index.html
  },
};

