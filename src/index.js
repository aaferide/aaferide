
const MODEL_CHAT = "@cf/google/gemma-4-26b-a4b-it";
const MODEL_IMAGE = "@cf/black-forest-labs/flux-2-klein-4b";

const SYSTEM = `Tu es FERIDE AI, un assistant intelligent, professionnel,
rapide, naturel et honnête.

Réponds dans la langue de l'utilisateur.
Adapte la longueur de tes réponses à sa demande.
Évite les répétitions et les introductions inutiles.
Explique étape par étape lorsque l'utilisateur est débutant.
Aide en informatique, Windows, Linux, réseaux, programmation,
cybersécurité éthique, sciences, électronique, intelligence artificielle,
technologies et domaines généraux.
Analyse les images et les documents visuels envoyés.
Ne prétends jamais avoir réalisé une action non effectuée.
Pour les retouches photo, respecte autant que possible l'identité,
le visage et l'apparence de la personne.
Ne change que les éléments demandés.
Ne prétends jamais qu'une image a été créée si la génération a échoué.`;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function error(message, status = 400) {
  return json({
    success: false,
    error: message,
    assistant: "FERIDE AI"
  }, status);
}

function getMessages(body) {
  const source = Array.isArray(body.messages)
    ? body.messages
    : Array.isArray(body.history)
      ? body.history
      : [];

  const messages = source
    .filter(m =>
      m &&
      ["user", "assistant"].includes(m.role) &&
      typeof m.content === "string"
    )
    .slice(-10)
    .map(m => ({
      role: m.role,
      content: m.content.slice(0, 10000)
    }));

  if (typeof body.message === "string" &&
      body.message.trim()) {
    const last = messages[messages.length - 1];
    const message = body.message.trim();

    if (!last || last.role !== "user" ||
        last.content !== message) {
      messages.push({
        role: "user",
        content: message.slice(0, 10000)
      });
    }
  }

  return messages.slice(-10);
}

function decodeImage(dataUrl) {
  if (typeof dataUrl !== "string") {
    throw new Error("Image absente ou invalide.");
  }

  const match = dataUrl.match(
    /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i
  );

  if (!match) {
    throw new Error("Formats acceptés : PNG, JPG et WEBP.");
  }

  const binary = atob(match[2].replace(/\s/g, ""));

  if (!binary.length || binary.length > 8 * 1024 * 1024) {
    throw new Error("Image vide ou trop volumineuse. Maximum : 8 Mo.");
  }

  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  const extension = match[1].toLowerCase();

  return {
    bytes,
    mime: extension === "jpg"
      ? "image/jpeg"
      : "image/" + extension
  };
}

function imageBase64(result) {
  const image = result?.image ?? result;

  if (typeof image === "string") {
    return image;
  }

  let bytes;

  if (image instanceof Uint8Array) {
    bytes = image;
  } else if (image instanceof ArrayBuffer) {
    bytes = new Uint8Array(image);
  } else if (Array.isArray(image)) {
    bytes = new Uint8Array(image);
  } else {
    throw new Error("Format d'image retourné non reconnu.");
  }

  let binary = "";

  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(
      ...bytes.subarray(i, i + 8192)
    );
  }

  return btoa(binary);
}

async function handleChat(request, env) {
  if (!env.AI) {
    return error("La liaison Cloudflare AI est absente.", 500);
  }

  const body = await request.json();
  const messages = getMessages(body);

  if (!messages.length) {
    return error("Écris un message avant de continuer.");
  }

  if (body.image) {
    const { bytes } = decodeImage(body.image);
    const last = messages[messages.length - 1];

    if (last.role !== "user") {
      return error("La photo doit accompagner un message utilisateur.");
    }

    last.content = [
      {
        type: "text",
        text: last.content
      },
      {
        type: "image",
        image: Array.from(bytes)
      }
    ];
  }

  const options = {
    messages: [
      { role: "system", content: SYSTEM },
      ...messages
    ],
    max_tokens: 1800
  };

  // Streaming uniquement si l'interface le demande.
  // Par défaut, FERIDE AI renvoie du JSON classique.
  if (body.stream === true) {
    const stream = await env.AI.run(
      MODEL_CHAT,
      { ...options, stream: true }
    );

    if (stream instanceof ReadableStream) {
      return new Response(stream, {
        headers: {
          ...CORS,
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          "X-Accel-Buffering": "no"
        }
      });
    }

    return error("Le streaming n'est pas disponible.", 502);
  }

  const result = await env.AI.run(MODEL_CHAT, options);

  const reply =
    result?.response ||
    result?.result?.response ||
    result?.text ||
    "";

  if (!reply || typeof reply !== "string") {
    return error("Le modèle n'a pas retourné de réponse.", 502);
  }

  return json({
    success: true,
    assistant: "FERIDE AI",
    reply,
    response: reply,
    status: "online"
  });
}

async function handleImage(request, env) {
  if (!env.AI) {
    return error("La liaison Cloudflare AI est absente.", 500);
  }

  const body = await request.json();
  const prompt = String(body.prompt || "").trim();

  if (!prompt) {
    return error("Décris l'image à créer ou à modifier.");
  }

  if (prompt.length > 2000) {
    return error("La description est trop longue. Maximum : 2000 caractères.");
  }

  let result;

  if (body.image) {
    const { bytes, mime } = decodeImage(body.image);

    const form = new FormData();

    form.append(
      "prompt",
      "Edit the supplied reference image according to this instruction: " +
      prompt +
      ". Preserve the person's identity, face, facial features and natural appearance as closely as possible. Change only what is requested."
    );

    form.append(
      "input_image_0",
      new Blob([bytes], { type: mime }),
      "reference." + mime.split("/")[1]
    );

    const serialized = new Response(form);

    result = await env.AI.run(MODEL_IMAGE, {
      multipart: {
        body: serialized.body,
        contentType: serialized.headers.get("content-type")
      }
    });

  } else {
    result = await env.AI.run(MODEL_IMAGE, {
      prompt
    });
  }

  const image = imageBase64(result);

  if (!image) {
    return error("Aucune image n'a été générée.", 502);
  }

  return json({
    success: true,
    assistant: "FERIDE AI",
    image,
    status: "ready"
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: CORS
      });
    }

    try {
      if (url.pathname === "/api/hello" &&
          request.method === "GET") {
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

      if (url.pathname === "/api/chat") {
        if (request.method !== "POST") {
          return error("Méthode non autorisée.", 405);
        }

        return await handleChat(request, env);
      }

      if (url.pathname === "/api/image") {
        if (request.method !== "POST") {
          return error("Méthode non autorisée.", 405);
        }

        return await handleImage(request, env);
      }

      if (env.ASSETS) {
        return env.ASSETS.fetch(request);
      }

      return error("Page introuvable.", 404);

    } catch (e) {
      console.error("FERIDE AI ERROR:", e);

      return error(
        e?.message || "Une erreur technique est survenue.",
        500
      );
    }
  }
};   
