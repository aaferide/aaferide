
/* ============================================================
   FERIDE AI — WORKER v6.0
   Assistant IA • Images • Photos • Documents
   Cloudflare Workers + Google Gemini
   ============================================================ */

const VERSION = "6.0";

const API =
  "https://generativelanguage.googleapis.com/v1beta/models/";

const DEFAULT_TEXT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_IMAGE_MODEL = "gemini-3.1-flash-image";

const SYSTEM_PROMPT = `
Tu es FERIDE AI, un assistant intelligent et professionnel.

LANGUE :
- Réponds en français par défaut.
- Comprends et utilises d'autres langues sur demande.

COMPÉTENCES :
- Informatique et programmation.
- HTML, CSS, JavaScript et Python.
- Windows, Linux, réseaux et bases de données.
- Cloud, intelligence artificielle et cybersécurité défensive.
- Électronique, télécommunications et maintenance.
- Bureautique, mathématiques et enseignement.
- Documents, rédaction et traduction.

COMPORTEMENT :
- Explique simplement, étape par étape.
- Aide les débutants sans les juger.
- Donne des réponses précises et utiles.
- Ne prétends jamais avoir réalisé une action non effectuée.
- Ne prétends jamais avoir modifié une photo si aucune image
  modifiée n'a réellement été produite.
- Évite les répétitions inutiles.

Tu es FERIDE AI.
Signature du projet : Feride Abdou.
`;

// ------------------------------------------------------------
// OUTILS
// ------------------------------------------------------------

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function getMessage(body) {
  const keys = [
    "message",
    "text",
    "prompt",
    "content",
    "input",
    "query",
    "q",
    "msg"
  ];

  for (const key of keys) {
    if (
      typeof body[key] === "string" &&
      body[key].trim()
    ) {
      return body[key].trim();
    }
  }

  return "";
}

// ------------------------------------------------------------
// RÉCUPÉRATION DES PHOTOS
// ------------------------------------------------------------

function parseImage(value) {
  if (typeof value !== "string") return null;

  const match = value.match(
    /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
  );

  if (!match) return null;

  return {
    mimeType: match[1],
    data: match[2]
  };
}

function getImages(body) {
  const values = Array.isArray(body.images)
    ? [...body.images]
    : [];

  if (typeof body.image === "string") {
    values.unshift(body.image);
  }

  return values
    .slice(0, 4)
    .map(parseImage)
    .filter(Boolean);
}

// ------------------------------------------------------------
// HISTORIQUE
// ------------------------------------------------------------

function getHistory(body) {
  if (!Array.isArray(body.history)) return [];

  return body.history
    .filter(item =>
      item &&
      ["user", "assistant", "model"].includes(item.role) &&
      typeof item.content === "string"
    )
    .slice(-16)
    .map(item => ({
      role:
        item.role === "assistant" || item.role === "model"
          ? "model"
          : "user",
      parts: [{
        text: item.content.slice(0, 12000)
      }]
    }));
}

// ------------------------------------------------------------
// APPEL À GEMINI
// ------------------------------------------------------------

async function callGemini(env, model, payload) {
  if (!env.GEMINI_API_KEY) {
    throw new Error(
      "La clé GEMINI_API_KEY manque dans les secrets Cloudflare."
    );
  }

  const response = await fetch(
    API + encodeURIComponent(model) + ":generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(90000)
    }
  );

  const raw = await response.text();

  let data;

  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("Réponse Gemini invalide.");
  }

  if (!response.ok) {
    const error = new Error(
      data.error?.message ||
      "Erreur Gemini : HTTP " + response.status
    );

    error.status = response.status;
    throw error;
  }

  return data;
}

// ------------------------------------------------------------
// LECTURE DE LA RÉPONSE
// ------------------------------------------------------------

function getParts(data) {
  return data?.candidates?.[0]?.content?.parts || [];
}

function extractText(data) {
  return getParts(data)
    .filter(part => typeof part.text === "string")
    .map(part => part.text)
    .join("\n")
    .trim();
}

function extractImage(data) {
  for (const part of getParts(data)) {
    const image =
      part.inlineData ||
      part.inline_data;

    if (image?.data) {
      return {
        mimeType:
          image.mimeType ||
          image.mime_type ||
          "image/png",
        data: image.data
      };
    }
  }

  return null;
}

// ------------------------------------------------------------
// ASSISTANT CONVERSATIONNEL
// ------------------------------------------------------------

async function chat(env, body, message, images) {
  const parts = [{
    text: message ||
      "Analyse cette photo et explique ce que tu observes."
  }];

  for (const image of images) {
    parts.push({
      inlineData: image
    });
  }

  const history = getHistory(body);

  const result = await callGemini(
    env,
    env.TEXT_MODEL || DEFAULT_TEXT_MODEL,
    {
      systemInstruction: {
        parts: [{
          text: SYSTEM_PROMPT
        }]
      },
      contents: [
        ...history,
        {
          role: "user",
          parts
        }
      ],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 4096
      }
    }
  );

  const reply = extractText(result);

  if (!reply) {
    throw new Error(
      "Gemini n'a retourné aucune réponse textuelle."
    );
  }

  return {
    success: true,
    action: "chat",
    assistant: "FERIDE AI",
    reply
  };
}

// ------------------------------------------------------------
// PROMPT POUR LES IMAGES
// ------------------------------------------------------------

function buildImagePrompt(message, editing) {
  if (editing) {
    return `
MODIFICATION RÉELLE D'UNE PHOTO FOURNIE.

Demande de l'utilisateur :
${message}

INSTRUCTIONS :
1. Modifie réellement la photo d'origine.
2. Respecte précisément la demande.
3. Conserve l'identité et le visage de la personne
   lorsque cela est demandé.
4. Ne remplace pas une personne par une autre.
5. Respecte les proportions et la perspective.
6. Modifie les vêtements, le décor, les objets,
   la lumière ou l'arrière-plan selon la demande.
7. Si l'utilisateur demande une plage, un restaurant,
   un paysage ou un autre décor, crée ce décor.
8. Produis un résultat visuel réaliste et détaillé.
9. Ne retourne pas seulement une description textuelle.
`;
  }

  return `
CRÉATION D'UNE NOUVELLE IMAGE.

Description demandée :
${message}

Crée une image correspondant à la demande.
Respecte les détails, les couleurs, la composition,
les objets, l'environnement et l'éclairage.
Privilégie une qualité visuelle élevée.
`;
}

// ------------------------------------------------------------
// CRÉATION ET MODIFICATION DES IMAGES
// ------------------------------------------------------------

async function generateImage(
  env,
  message,
  images,
  editing
) {
  if (!message) {
    throw new Error(
      "Décris l'image que tu souhaites créer ou modifier."
    );
  }

  if (editing && images.length === 0) {
    throw new Error(
      "Ajoute une photo avant de demander sa modification."
    );
  }

  const parts = [{
    text: buildImagePrompt(message, editing)
  }];

  for (const image of images) {
    parts.push({
      inlineData: image
    });
  }

  const result = await callGemini(
    env,
    env.IMAGE_MODEL || DEFAULT_IMAGE_MODEL,
    {
      contents: [{
        role: "user",
        parts
      }],
      generationConfig: {
        responseModalities: ["TEXT", "IMAGE"]
      }
    }
  );

  const image = extractImage(result);

  if (!image) {
    throw new Error(
      "Aucune image n'a été produite. Vérifie que le modèle " +
      "IMAGE_MODEL prend en charge la génération d'images."
    );
  }

  return {
    success: true,
    action: editing ? "edit" : "create",
    assistant: "FERIDE AI",
    image:
      "data:" + image.mimeType +
      ";base64," + image.data,
    reply: editing
      ? "La modification de ta photo est terminée."
      : "Voici l'image créée selon ta demande."
  };
}

// ------------------------------------------------------------
// GESTION DES ERREURS
// ------------------------------------------------------------

function friendlyError(error) {
  const message = String(error?.message || error);

  if (
    error?.status === 429 ||
    /quota|RESOURCE_EXHAUSTED/i.test(message)
  ) {
    return "Le quota Gemini est dépassé. Réessaie plus tard.";
  }

  if (
    error?.status === 401 ||
    error?.status === 403
  ) {
    return "La clé Gemini est invalide ou le modèle n'est pas autorisé.";
  }

  if (error?.status === 404) {
    return "Le modèle Gemini demandé est introuvable.";
  }

  if (/timeout|aborted/i.test(message)) {
    return "La demande a pris trop de temps. Réessaie.";
  }

  return message.slice(0, 500);
}

// ------------------------------------------------------------
// TRAITEMENT DES ROUTES
// ------------------------------------------------------------

async function handleApi(request, env, path) {
  let body;

  try {
    body = await request.json();
  } catch {
    return json({
      success: false,
      error: "Le contenu envoyé n'est pas un JSON valide."
    }, 400);
  }

  const message = getMessage(body);
  const images = getImages(body);
  const mode = body.mode || "auto";

  if (!message && images.length === 0) {
    return json({
      success: false,
      error: "Écris un message ou ajoute une photo."
    }, 400);
  }

  if (!env.GEMINI_API_KEY) {
    return json({
      success: false,
      error: "Le secret GEMINI_API_KEY est absent de Cloudflare."
    }, 500);
  }

  try {
    if (path === "/api/image") {
      const editing = images.length > 0 ||
        mode === "edit" ||
        body.action === "edit";

      return json(
        await generateImage(
          env,
          message,
          images,
          editing
        )
      );
    }

    if (mode === "create" || mode === "image") {
      return json(
        await generateImage(
          env,
          message,
          [],
          false
        )
      );
    }

    if (mode === "edit" || body.action === "edit") {
      return json(
        await generateImage(
          env,
          message,
          images,
          true
        )
      );
    }

    return json(
      await chat(env, body, message, images)
    );

  } catch (error) {
    return json({
      success: false,
      assistant: "FERIDE AI",
      error: friendlyError(error)
    }, 502);
  }
}

// ------------------------------------------------------------
// WORKER CLOUDFLARE
// ------------------------------------------------------------

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    const headers = new Headers({
      "Cache-Control": "no-store"
    });

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers
      });
    }

    if (path === "/api/health") {
      return json({
        success: true,
        online: true,
        assistant: "FERIDE AI",
        version: VERSION,
        chat: !!env.GEMINI_API_KEY,
        image: !!env.GEMINI_API_KEY,
        textModel:
          env.TEXT_MODEL || DEFAULT_TEXT_MODEL,
        imageModel:
          env.IMAGE_MODEL || DEFAULT_IMAGE_MODEL
      });
    }

    if (
      path === "/api/chat" ||
      path === "/api/image"
    ) {
      if (request.method !== "POST") {
        return json({
          success: false,
          error: "La méthode POST est obligatoire."
        }, 405);
      }

      return handleApi(request, env, path);
    }

    if (path.startsWith("/api/")) {
      return json({
        success: false,
        error: "Route API inconnue."
      }, 404);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response(
      "FERIDE AI Worker v" + VERSION,
      {
        headers
      }
    );
  }
};
