
const CHAT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";

const SYSTEM = `
Tu es FERIDE AI, un assistant professionnel, intelligent et polyvalent.

RÈGLES DE RÉPONSE :
- Réponds dans la langue de l'utilisateur.
- Sois direct, naturel et précis.
- Pour une question simple, donne une réponse courte.
- Ne répète pas inutilement les mêmes informations.
- Ne continue jamais une réponse après avoir terminé.
- Donne des explications détaillées uniquement si elles sont demandées.
- Pour le code, fournis des solutions complètes et utilisables.
- Pour les photos, analyse précisément la demande.
- Ne prétends jamais avoir effectué une modification si elle n'a pas été réalisée.
`;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS,
    },
  });
}

function dataUrlToBlob(url) {
  const match = /^data:([^;]+);base64,(.*)$/.exec(url || "");

  if (!match) return null;

  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return new Blob([bytes], { type: match[1] });
}

function extractText(result) {
  if (!result) return "";

  if (typeof result === "string") return result;

  if (typeof result.response === "string") {
    return result.response;
  }

  if (result.choices?.[0]?.message) {
    const content = result.choices[0].message.content;

    if (typeof content === "string") return content;

    if (Array.isArray(content)) {
      return content.map((part) => part.text || "").join("");
    }
  }

  if (typeof result.result?.response === "string") {
    return result.result.response;
  }

  return "";
}

function getImages(body) {
  const images = Array.isArray(body.images)
    ? body.images
    : [];

  if (typeof body.image === "string") {
    images.unshift(body.image);
  }

  return [...new Set(images)].filter(
    (image) => typeof image === "string" &&
      image.startsWith("data:image/")
  ).slice(0, 4);
}

/* =========================
   CHAT INTELLIGENT
========================= */

async function handleChat(request, env) {
  const body = await request.json();

  const images = getImages(body);

  let history = Array.isArray(body.messages)
    ? body.messages
    : [];

  history = history
    .filter((message) =>
      message &&
      ["user", "assistant"].includes(message.role) &&
      typeof message.content === "string"
    )
    .slice(-20)
    .map((message) => ({
      role: message.role,
      content: message.content,
    }));

  if (!history.length && body.message) {
    history.push({
      role: "user",
      content: String(body.message),
    });
  }

  if (!history.length) {
    return json({
      success: false,
      error: "Message vide.",
    }, 400);
  }

  // Analyse des photos avec Gemma 4
  if (images.length) {
    const last = history[history.length - 1];

    if (last.role === "user") {
      last.content = [
        ...images.map((image) => ({
          type: "image_url",
          image_url: { url: image },
        })),
        {
          type: "text",
          text: last.content || "Analyse cette image.",
        },
      ];
    }
  }

  const messages = [
    {
      role: "system",
      content: SYSTEM,
    },
    ...history,
  ];

  const result = await env.AI.run(CHAT_MODEL, {
    messages,
    max_tokens: 1000,
    temperature: 0.6,
  });

  const reply = extractText(result);

  if (!reply) {
    return json({
      success: false,
      error: "Le modèle n'a pas fourni de réponse.",
    }, 502);
  }

  return json({
    success: true,
    assistant: "FERIDE AI",
    reply,
  });
}

/* =========================
   GENERATION ET MODIFICATION
   DES PHOTOS
========================= */

async function handleImage(request, env) {
  const body = await request.json();

  const prompt = String(body.prompt || "").trim();

  if (!prompt) {
    return json({
      success: false,
      error: "Décris la modification souhaitée.",
    }, 400);
  }

  // Accepte image ET images
  const images = getImages(body);

  const form = new FormData();

  let finalPrompt = prompt;

  if (images.length) {
    finalPrompt =
      "EDIT THE PROVIDED REFERENCE IMAGE. " +
      "Make the exact changes requested by the user: " +
      prompt +
      ". Preserve the original person's identity, face, " +
      "facial features, age, and natural appearance unless " +
      "the user explicitly requests otherwise. " +
      "Do not create an unrelated portrait. " +
      "Keep all elements that the user did not ask to change.";
  }

  form.append("prompt", finalPrompt);
  form.append("width", "1024");
  form.append("height", "1024");

  // Envoi réel des photos au modèle
  for (let i = 0; i < images.length; i++) {
    const blob = dataUrlToBlob(images[i]);

    if (!blob) {
      return json({
        success: false,
        error: "Impossible de lire la photo originale.",
      }, 400);
    }

    form.append(
      "input_image_" + i,
      blob,
      "reference-" + i + ".jpg"
    );
  }

  const formResponse = new Response(form);

  const result = await env.AI.run(IMAGE_MODEL, {
    multipart: {
      body: formResponse.body,
      contentType: formResponse.headers.get("content-type"),
    },
  });

  const base64 =
    result?.image ||
    result?.result?.image;

  if (!base64 || typeof base64 !== "string") {
    return json({
      success: false,
      error: "Le modèle n'a pas retourné d'image.",
    }, 502);
  }

  const mime = base64.startsWith("/9j/")
    ? "image/jpeg"
    : "image/png";

  return json({
    success: true,
    type: images.length ? "edited" : "generated",
    image: "data:" + mime + ";base64," + base64,
    message: images.length
      ? "Modification terminée."
      : "Image créée.",
  });
}

/* =========================
   SERVEUR FERIDE AI
========================= */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: CORS,
      });
    }

    if (url.pathname.startsWith("/api/")) {
      try {
        if (url.pathname === "/api/health") {
          return json({
            success: true,
            assistant: "FERIDE AI",
            status: "online",
            chat: "ready",
            image: "ready",
          });
        }

        if (
          url.pathname === "/api/chat" &&
          request.method === "POST"
        ) {
          return await handleChat(request, env);
        }

        if (
          url.pathname === "/api/image" &&
          request.method === "POST"
        ) {
          return await handleImage(request, env);
        }

        return json({
          success: false,
          error: "Route API introuvable.",
        }, 404);

      } catch (error) {
        return json({
          success: false,
          error: String(error?.message || error),
        }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
