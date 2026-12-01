
const MODEL_CHAT = "@cf/google/gemma-4-26b-a4b-it";
const MODEL_IMAGE = "@cf/black-forest-labs/flux-2-klein-4b";

const SYSTEM_PROMPT = `
Tu es FERIDE AI, un assistant intelligent, professionnel,
rapide, naturel et honnête.

Tu es un assistant généraliste comparable à ChatGPT.
Tu réponds dans la langue de l'utilisateur.
Tu adaptes la longueur de tes réponses à sa demande.

Tes domaines principaux :
- Informatique et programmation
- Windows, Linux, Debian, Ubuntu et Parrot OS
- Réseaux et cybersécurité éthique
- Intelligence artificielle
- Bases de données et cloud
- Électronique et maintenance informatique
- Télécommunications et multimédia
- Sciences, technologie et ingénierie

Tu aides aussi dans les autres domaines :
éducation, mathématiques, rédaction, traduction,
culture générale et résolution de problèmes.

Explique les choses étape par étape quand nécessaire.
Sois naturel, précis et professionnel.
Ne prétends jamais avoir effectué une action que tu n'as pas réalisée.
Ne fabrique pas de faits ou de résultats.
`;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: CORS
  });
}

function getAnswer(result) {
  if (typeof result === "string") return result;

  if (result?.response) return result.response;
  if (result?.output_text) return result.output_text;
  if (result?.text) return result.text;

  if (result?.choices?.[0]?.message?.content) {
    return result.choices[0].message.content;
  }

  if (result?.result?.response) {
    return result.result.response;
  }

  return "";
}

function toBase64(bytes) {
  let binary = "";
  const chunkSize = 8192;

  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(i, i + chunkSize)
    );
  }

  return btoa(binary);
}

async function handleChat(request, env) {
  if (!env.AI) {
    return json({
      success: false,
      error: "Le service Cloudflare AI n'est pas configuré."
    }, 503);
  }

  const body = await request.json();
  const incoming = Array.isArray(body.messages)
    ? body.messages
    : [];

  const messages = incoming
    .filter(m =>
      m &&
      ["user", "assistant"].includes(m.role) &&
      typeof m.content === "string" &&
      m.content.trim()
    )
    .slice(-10)
    .map(m => ({
      role: m.role,
      content: m.content.slice(0, 12000)
    }));

  if (!messages.length) {
    return json({
      success: false,
      error: "Veuillez écrire un message."
    }, 400);
  }

  const result = await env.AI.run(MODEL_CHAT, {
    messages: [
      {
        role: "system",
        content: SYSTEM_PROMPT
      },
      ...messages
    ],
    max_tokens: 2048,
    temperature: 0.7
  });

  const answer = getAnswer(result);

  if (!answer) {
    return json({
      success: false,
      error: "Le modèle n'a pas retourné de réponse."
    }, 502);
  }

  return json({
    success: true,
    reply: answer,
    assistant: answer,
    model: MODEL_CHAT
  });
}

async function handleImage(request, env) {
  if (!env.AI) {
    return json({
      success: false,
      error: "Le service Cloudflare AI n'est pas configuré."
    }, 503);
  }

  const body = await request.json();
  const prompt = String(body.prompt || "").trim();

  if (!prompt) {
    return json({
      success: false,
      error: "Décrivez l'image que vous souhaitez créer."
    }, 400);
  }

  const result = await env.AI.run(MODEL_IMAGE, {
    prompt: prompt.slice(0, 2000)
  });

  const imageData = result?.image || result;

  if (!imageData || typeof imageData === "string") {
    throw new Error("Le modèle d'image n'a pas retourné de fichier image exploitable.");
  }

  const bytes = imageData instanceof Uint8Array
    ? imageData
    : new Uint8Array(imageData);

  if (!bytes.length) {
    throw new Error("L'image générée est vide.");
  }

  return json({
    success: true,
    image: "data:image/png;base64," + toBase64(bytes),
    model: MODEL_IMAGE
  });
}

async function handleRequest(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }

  if (path === "/api/hello" && request.method === "GET") {
    return json({
      success: true,
      name: "FERIDE AI",
      status: "online",
      chat: "ready",
      image: "ready",
      models: {
        chat: MODEL_CHAT,
        image: MODEL_IMAGE
      }
    });
  }

  if (path === "/api/chat" && request.method === "POST") {
    return await handleChat(request, env);
  }

  if (path === "/api/image" && request.method === "POST") {
    return await handleImage(request, env);
  }

  if (path.startsWith("/api/")) {
    return json({
      success: false,
      error: "Route API introuvable : " + path
    }, 404);
  }

  // Laisse Cloudflare servir les fichiers du site,
  // si le dossier public est configuré comme ressource statique.
  if (env.ASSETS) {
    return env.ASSETS.fetch(request);
  }

  return json({
    success: true,
    name: "FERIDE AI",
    status: "online",
    message: "Serveur FERIDE AI opérationnel."
  });
}

export default {
  async fetch(request, env) {
    try {
      return await handleRequest(request, env);
    } catch (error) {
      return json({
        success: false,
        error: error?.message || "Erreur interne du serveur FERIDE AI."
      }, 500);
    }
  }
};
