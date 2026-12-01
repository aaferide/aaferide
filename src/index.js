const MODEL_CHAT = "@cf/google/gemma-4-26b-a4b-it";
const MODEL_IMAGE = "@cf/black-forest-labs/flux-2-klein-4b";

const SYSTEM = `Tu es FERIDE AI, un assistant intelligent, professionnel,
rapide, naturel et honnête.

Tu réponds dans la langue de l'utilisateur.
Tu maîtrises l'informatique, la programmation, les sciences,
les réseaux, Linux, Windows, la cybersécurité et les technologies.
Tu aides aussi à rédiger, expliquer, traduire et organiser des documents.

Tu adaptes tes réponses à la demande.
Tu expliques étape par étape aux débutants.
Tu ne prétends jamais avoir effectué une action que tu n'as pas réellement faite.
Tu es naturel et conversationnel.`;

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": origin === "https://aaferide.github.io"
      ? origin
      : "https://aaferide.github.io",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

function response(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...cors(origin)
    }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors(origin) });
    }

    const url = new URL(request.url);

    if (url.pathname === "/api/hello") {
      return response({
        success: true,
        name: "FERIDE AI",
        status: "online",
        chat: "ready",
        image: "configured",
        models: {
          chat: MODEL_CHAT,
          image: MODEL_IMAGE
        }
      }, 200, origin);
    }

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        if (!env.AI) {
          return response({
            success: false,
            error: "Le service Workers AI n'est pas configuré."
          }, 503, origin);
        }

        const body = await request.json();

        const messages = [{
          role: "system",
          content: SYSTEM
        }];

        for (const message of (body.messages || []).slice(-20)) {
          if (
            ["user", "assistant"].includes(message.role) &&
            typeof message.content === "string"
          ) {
            messages.push({
              role: message.role,
              content: message.content.slice(0, 12000)
            });
          }
        }

        if (messages.length === 1) {
          return response({
            success: false,
            error: "Aucun message reçu."
          }, 400, origin);
        }

        const result = await env.AI.run(MODEL_CHAT, {
          messages,
          max_tokens: 1800,
          temperature: 0.6
        });

        let answer = "";

        if (typeof result === "string") {
          answer = result;
        } else {
          answer =
            result?.response ||
            result?.output_text ||
            result?.choices?.[0]?.message?.content ||
            "";
        }

        if (!answer) {
          return response({
            success: false,
            error: "Le modèle n'a pas retourné de réponse."
          }, 502, origin);
        }

        return response({
          success: true,
          answer
        }, 200, origin);

      } catch (error) {
        return response({
          success: false,
          error: error.message
        }, 500, origin);
      }
    }

    if (url.pathname === "/api/image" && request.method === "POST") {
      try {
        if (!env.AI) {
          return response({
            success: false,
            error: "Workers AI non configuré."
          }, 503, origin);
        }

        const body = await request.json();
        const prompt = String(body.prompt || "").trim();

        if (!prompt) {
          return response({
            success: false,
            error: "Décrivez l'image à créer."
          }, 400, origin);
        }

        const result = await env.AI.run(MODEL_IMAGE, {
          prompt
        });

        let imageData = result;

        if (result?.image) {
          imageData = Uint8Array.from(
            atob(result.image),
            c => c.charCodeAt(0)
          );
        }

        if (!(imageData instanceof Uint8Array)) {
          return response({
            success: false,
            error: "Format d'image non reconnu."
          }, 502, origin);
        }

        return new Response(imageData, {
          headers: {
            ...cors(origin),
            "Content-Type": "image/png"
          }
        });

      } catch (error) {
        return response({
          success: false,
          error: error.message
        }, 500, origin);
      }
    }

    return response({
      success: false,
      error: "Route introuvable."
    }, 404, origin);
  }
};

