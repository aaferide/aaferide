// FERIDE AI - Worker Cloudflare (v4) : analyse d'images + studio de retouche photo IA
const CHAT_MODEL = "@cf/google/gemma-4-26b-a4b-it"; // multimodal (texte + image)
const IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b"; // génération + édition (jusqu'à 4 images en entrée)

const SYSTEM_PROMPT =
  "Tu es FERIDE AI, un assistant professionnel et polyvalent (informatique, réseaux, programmation, " +
  "cybersécurité défensive, bases de données, Android, serveurs, diagnostic, analyse d'erreurs et de logs). " +
  "Réponds dans la langue de l'utilisateur, de façon claire et structurée. " +
  "Quand une image est jointe, regarde-la réellement : décris son contenu précis, lis le texte visible " +
  "et réponds à la question posée. N'invente jamais ce que tu ne vois pas.";

// Types de retouche proposés dans le studio photo
const PRESETS = {
  clothes: "Change ONLY the clothing worn by the person, as requested.",
  pose: "Change the body pose of the person (for example sitting, standing or walking), as requested.",
  objects: "Add or remove objects in the scene, as requested.",
  light: "Change the lighting and/or the background of the photo, as requested.",
  enhance: "Improve the quality, sharpness, clarity and detail of the photo without changing its content or composition.",
  montage: "Make a realistic photo composite by placing the person in the scene described, as requested.",
  scene:
    "Place the person into the scenery described, as a realistic travel photo: match the lighting, perspective, " +
    "shadows, color grading and scale so the person looks truly present in the place.",
  free: "Edit the photo exactly as requested.",
};

// Ajouté à chaque retouche pour garder la même personne
const KEEP_IDENTITY =
  "Keep the same person exactly: identical face, facial features, skin tone, hair, age and body proportions. " +
  "Keep every element that is not mentioned in the request unchanged. " +
  "Photorealistic, natural result, correct anatomy, no distortion.";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS },
  });
}

function isImageDataUrl(s) {
  return typeof s === "string" && /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(s);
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
  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.messages)) {
    return json({ error: "Requête invalide : 'messages' manquant." }, 400);
  }

  let imagesReceived = 0;
  const messages = [{ role: "system", content: SYSTEM_PROMPT }];

  for (const m of body.messages.slice(-20)) {
    const role = m.role === "assistant" ? "assistant" : "user";
    const text = String(m.content || "");
    const imgs = Array.isArray(m.images) ? m.images.filter(isImageDataUrl).slice(0, 4) : [];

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
        max_tokens: body.voice ? 400 : 2048,
        stream: true,
        chat_template_kwargs: { enable_thinking: false },
      });
      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache",
          "x-images-received": String(imagesReceived),
          "Access-Control-Expose-Headers": "x-images-received",
          ...CORS,
        },
      });
    }

    const result = await env.AI.run(CHAT_MODEL, {
      messages,
      max_tokens: body.voice ? 400 : 2048,
      chat_template_kwargs: { enable_thinking: false }, // réponse directe, sans longue réflexion
    });
    const reply = extractText(result).trim();
    if (!reply) return json({ error: "Réponse vide du modèle.", images_received: imagesReceived }, 502);
    return json({ reply, images_received: imagesReceived, model: CHAT_MODEL });
  } catch (e) {
    return json({ error: "Erreur modèle : " + (e && e.message ? e.message : String(e)), images_received: imagesReceived }, 500);
  }
}

// ---------------------------------------------------------------- STUDIO PHOTO (génération + retouche)
// Étape 1 : le LLM transforme la demande (en français) en instruction anglaise précise.
// Étape 2 : FLUX.2 applique la retouche sur la vraie photo envoyée.
async function buildPrompt(env, action, userText, hasImg) {
  const task = hasImg
    ? PRESETS[action] || PRESETS.free
    : "Generate a brand new image from the description.";

  let edit = userText;
  try {
    const r = await env.AI.run(CHAT_MODEL, {
      max_tokens: 300,
      chat_template_kwargs: { enable_thinking: false },
      messages: [
        {
          role: "system",
          content:
            "You write prompts for the FLUX.2 image model. Convert the user's request (any language) into ONE concise " +
            "English instruction of at most 60 words, precise about what changes. Output only the instruction, " +
            "without quotes and without explanation.",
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

  return hasImg ? edit + " " + KEEP_IDENTITY : edit + " Photorealistic, high quality, sharp details.";
}

async function handleImage(request, env) {
  const body = await request.json().catch(() => null);
  if (!body) return json({ error: "Requête invalide." }, 400);

  const hasImg = isImageDataUrl(body.image);
  const userText = String(body.prompt || "").slice(0, 1000);
  const action = Object.prototype.hasOwnProperty.call(PRESETS, body.action) ? body.action : "free";

  if (!hasImg && action !== "free" && body.action !== "create") {
    return json({ error: "Ce type de retouche demande une photo : joins-en une avec le bouton +." }, 400);
  }
  if (!hasImg && !userText) return json({ error: "Décris l'image à créer." }, 400);

  try {
    const finalPrompt = await buildPrompt(env, action, userText, hasImg);

    const form = new FormData();
    form.append("prompt", finalPrompt);
    form.append("width", String(clampDim(body.width)));
    form.append("height", String(clampDim(body.height)));
    if (hasImg) form.append("input_image_0", dataUrlToBlob(body.image), "photo.jpg");

    const formResponse = new Response(form);
    const result = await env.AI.run(IMAGE_MODEL, {
      multipart: {
        body: formResponse.body,
        contentType: formResponse.headers.get("content-type"),
      },
    });

    if (!result || !result.image) return json({ error: "Aucune image générée.", prompt_used: finalPrompt }, 502);
    return json({
      image: "data:image/png;base64," + result.image,
      edited: hasImg,
      prompt_used: finalPrompt,
      model: IMAGE_MODEL,
    });
  } catch (e) {
    return json({ error: "Erreur image : " + (e && e.message ? e.message : String(e)) }, 500);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    if (url.pathname === "/api/health") {
      return json({ ok: true, name: "FERIDE AI", chat_model: CHAT_MODEL, image_model: IMAGE_MODEL, vision: true, image_edit: true });
    }
    if (url.pathname === "/api/chat" && request.method === "POST") return handleChat(request, env);
    if (url.pathname === "/api/image" && request.method === "POST") return handleImage(request, env);

    if (url.pathname.startsWith("/api/")) return json({ error: "Route inconnue." }, 404);

    return env.ASSETS.fetch(request); // l'interface : public/index.html
  },
};

