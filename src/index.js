const MODEL_CHAT = "@cf/google/gemma-4-26b-a4b-it";
const MODEL_IMAGE = "@cf/black-forest-labs/flux-2-klein-4b";

const ALLOWED = [
  "https://aaferide.github.io",
  "https://aaferide.aaferide-abdou-bb.workers.dev"
];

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
    "Access-Control-Allow-Origin": ALLOWED.includes(origin) ? origin : ALLOWED[0],
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...cors(origin)
    }
  });
}

function imageResponse(bytes, origin) {
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  return new Response(bytes, {
    headers: {
      "Content-Type": isJpeg ? "image/jpeg" : "image/png",
      "Cache-Control": "no-store",
      ...cors(origin)
    }
  });
}

// FLUX.2 klein exige un envoi multipart, même avec un simple texte.
async function runImage(env, form) {
  const formResponse = new Response(form);
  const result = await env.AI.run(MODEL_IMAGE, {
    multipart: {
      body: formResponse.body,
      contentType: formResponse.headers.get("content-type")
    }
  });

  if (result && result.image) {
    return Uint8Array.from(atob(result.image), (c) => c.charCodeAt(0));
  }
  if (result instanceof Uint8Array) return result;
  if (result instanceof ArrayBuffer) return new Uint8Array(result);
  throw new Error("Format d'image non reconnu.");
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors(origin) });
    }

    // Santé
    if (url.pathname === "/api/health" || url.pathname === "/api/hello") {
      return json({
        success: true,
        name: "FERIDE AI",
        status: "online",
        models: { chat: MODEL_CHAT, image: MODEL_IMAGE }
      }, 200, origin);
    }

    // Chat (texte, fichier texte, photo à analyser)
    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        if (!env.AI) {
          return json({ success: false, error: "Le service Workers AI n'est pas configuré." }, 503, origin);
        }

        const body = await request.json();
        const messages = [{ role: "system", content: SYSTEM }];

        for (const message of (body.messages || []).slice(-20)) {
          if (!["user", "assistant"].includes(message.role) || typeof message.content !== "string") continue;

          const text = message.content.slice(0, 12000);
          const images = Array.isArray(message.images)
            ? message.images
                .filter((u) => typeof u === "string" && u.startsWith("data:image/") && u.length < 3000000)
                .slice(0, 1)
            : [];

          if (message.role === "user" && images.length) {
            messages.push({
              role: "user",
              content: [
                { type: "text", text: text || "Décris cette image." },
                ...images.map((u) => ({ type: "image_url", image_url: { url: u } }))
              ]
            });
          } else {
            messages.push({ role: message.role, content: text });
          }
        }

        if (messages.length === 1) {
          return json({ success: false, error: "Aucun message reçu." }, 400, origin);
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
          return json({ success: false, error: "Le modèle n'a pas retourné de réponse." }, 502, origin);
        }

        return json({ success: true, answer }, 200, origin);
      } catch (error) {
        return json({ success: false, error: error.message }, 500, origin);
      }
    }

    // Création d'image à partir d'un texte
    if (url.pathname === "/api/image" && request.method === "POST") {
      try {
        if (!env.AI) {
          return json({ success: false, error: "Workers AI non configuré." }, 503, origin);
        }

        const body = await request.json();
        const prompt = String(body.prompt || "").trim();
        if (!prompt) {
          return json({ success: false, error: "Décrivez l'image à créer." }, 400, origin);
        }

        const form = new FormData();
        form.append("prompt", prompt.slice(0, 2000));

        const bytes = await runImage(env, form);
        return imageResponse(bytes, origin);
      } catch (error) {
        return json({ success: false, error: error.message }, 500, origin);
      }
    }

    // Modification d'une photo (ex. changer les vêtements)
    if (url.pathname === "/api/edit-image" && request.method === "POST") {
      try {
        if (!env.AI) {
          return json({ success: false, error: "Workers AI non configuré." }, 503, origin);
        }

        const incoming = await request.formData();
        const image = incoming.get("image");
        const instruction = String(incoming.get("prompt") || "").trim();

        if (!image || typeof image === "string") {
          return json({ success: false, error: "Aucune photo reçue." }, 400, origin);
        }
        if (!instruction) {
          return json({ success: false, error: "Dites ce que vous voulez modifier." }, 400, origin);
        }
        if (image.size > 4 * 1024 * 1024) {
          return json({ success: false, error: "Photo trop lourde." }, 413, origin);
        }

        const prompt =
          "Edit image 0. Keep the person's face, skin, hair, pose and the background exactly identical. " +
          "Only apply this change: " + instruction.slice(0, 1500);

        const form = new FormData();
        form.append("prompt", prompt);
        form.append("input_image_0", image, "photo.png");

        const bytes = await runImage(env, form);
        return imageResponse(bytes, origin);
      } catch (error) {
        return json({ success: false, error: error.message }, 500, origin);
      }
    }

    // Interface (public/index.html) servie via la liaison ASSETS
    if (request.method === "GET" && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return json({ success: false, error: "Route introuvable." }, 404, origin);
  }
};

