
const MODEL_CHAT = "@cf/google/gemma-4-26b-a4b-it";
const MODEL_IMAGE = "@cf/black-forest-labs/flux-2-klein-4b";

const SYSTEM = `
Tu es FERIDE AI, un assistant intelligent, professionnel et rapide.
Tu réponds dans la langue utilisée par l'utilisateur.
Tu attends le message complet avant de répondre.
Tu donnes des réponses naturelles, claires et utiles.
Tu aides en informatique, programmation, réseaux,
cybersécurité éthique, sciences, technologie et autres domaines.
Tu ne prétends jamais avoir effectué une action que tu n'as pas faite.
Tu évites les répétitions et les messages d'attente inutiles.
`;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    }
  });
}

function error(message, status = 400) {
  return json({ success: false, error: message }, status);
}

function getMessages(body) {
  const history = Array.isArray(body.messages)
    ? body.messages
    : Array.isArray(body.history)
      ? body.history
      : [];

  const messages = history
    .filter(m =>
      m &&
      ["user", "assistant"].includes(m.role) &&
      typeof m.content === "string"
    )
    .slice(-10)
    .map(m => ({
      role: m.role,
      content: m.content.slice(0, 12000)
    }));

  if (typeof body.message === "string" && body.message.trim()) {
    messages.push({
      role: "user",
      content: body.message.trim().slice(0, 12000)
    });
  }

  return messages;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type"
        }
      });
    }

    if (url.pathname === "/api/hello" && request.method === "GET") {
      return json({
        success: true,
        name: "FERIDE AI",
        status: "online",
        chat: "ready",
        image: "ready"
      });
    }

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        if (!env.AI) {
          return error("La liaison Cloudflare AI est absente.", 500);
        }

        const body = await request.json();
        const messages = getMessages(body);

        if (!messages.length) {
          return error("Écris un message avant de continuer.");
        }

        const last = messages[messages.length - 1];

        if (body.image) {
          if (typeof body.image !== "string" ||
              !/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(body.image)) {
            return error("Format d'image non accepté.");
          }

          const encoded = body.image.split(",")[1];

          if (encoded.length > 8 * 1024 * 1024 * 4 / 3) {
            return error("Image trop volumineuse. Maximum 8 Mo.");
          }

          const binary = atob(encoded);
          const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));

          last.content = [
            { type: "text", text: last.content },
            { type: "image", image: Array.from(bytes) }
          ];
        }

        const result = await env.AI.run(MODEL_CHAT, {
          messages: [
            { role: "system", content: SYSTEM },
            ...messages
          ],
          max_tokens: 2048
        });

        const reply =
          result?.response ||
          result?.result?.response ||
          result?.text ||
          "";

        if (!reply) {
          return error("Le modèle n'a pas retourné de réponse.", 502);
        }

        return json({
          success: true,
          assistant: "FERIDE AI",
          reply,
          response: reply,
          status: "online"
        });

      } catch (e) {
        return error("Erreur de conversation : " + e.message, 500);
      }
    }

    if (url.pathname === "/api/image" && request.method === "POST") {
      try {
        if (!env.AI) {
          return error("La liaison Cloudflare AI est absente.", 500);
        }

        const body = await request.json();
        const prompt = String(body.prompt || "").trim();

        if (!prompt) {
          return error("Décris l'image à générer.");
        }

        const result = await env.AI.run(MODEL_IMAGE, {
          prompt: prompt.slice(0, 2000)
        });

        const bytes = result instanceof Uint8Array
          ? result
          : result?.image;

        if (!bytes) {
          return error("Aucune image retournée.", 502);
        }

        let binary = "";
        for (let i = 0; i < bytes.length; i += 8192) {
          binary += String.fromCharCode(...bytes.slice(i, i + 8192));
        }

        const image = "data:image/png;base64," + btoa(binary);

        return json({
          success: true,
          image,
          status: "ready"
        });

      } catch (e) {
        return error("Erreur de génération : " + e.message, 500);
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return error("Page introuvable.", 404);
  }
};
