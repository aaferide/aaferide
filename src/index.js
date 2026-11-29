
const MODEL_CHAT = "@cf/google/gemma-4-26b-a4b-it";
const MODEL_IMAGE = "@cf/black-forest-labs/flux-2-klein-4b";

const SYSTEM = `Tu es FERIDE AI, assistant intelligent, professionnel, rapide et honnête.
Réponds dans la langue de l'utilisateur. Adapte la longueur à la question.
Aide en informatique, programmation, réseaux, cybersécurité éthique,
sciences, technologie et domaines généraux.
Ne prétends jamais avoir fait une action non réalisée.
Pour les images, décris précisément ce que tu observes.
Pour les demandes de retouche, respecte l'identité et l'apparence de la personne
autant que possible et ne change que les éléments demandés.`;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS,
      "Content-Type": "application/json; charset=utf-8"
    }
  });
}

function error(message, status = 400) {
  return json({ success: false, error: message }, status);
}

function getMessages(body) {
  const source = Array.isArray(body.messages)
    ? body.messages
    : Array.isArray(body.history) ? body.history : [];

  const messages = source
    .filter(m => m && ["user", "assistant"].includes(m.role)
      && typeof m.content === "string")
    .slice(-10)
    .map(m => ({
      role: m.role,
      content: m.content.slice(0, 10000)
    }));

  if (typeof body.message === "string" && body.message.trim()) {
    const last = messages[messages.length - 1];
    if (!last || last.role !== "user" ||
        last.content !== body.message.trim()) {
      messages.push({
        role: "user",
        content: body.message.trim().slice(0, 10000)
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
    throw new Error("Format accepté : PNG, JPG ou WEBP.");
  }

  const binary = atob(match[2].replace(/\s/g, ""));

  if (binary.length > 8 * 1024 * 1024) {
    throw new Error("Image trop volumineuse (maximum 8 Mo).");
  }

  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return {
    bytes,
    mime: "image/" + match[1].toLowerCase().replace("jpg", "jpeg")
  };
}

function imageBase64(result) {
  const image = result?.image ?? result;

  if (typeof image === "string") return image;

  let bytes;

  if (image instanceof Uint8Array) {
    bytes = image;
  } else if (image instanceof ArrayBuffer) {
    bytes = new Uint8Array(image);
  } else if (Array.isArray(image)) {
    bytes = new Uint8Array(image);
  } else {
    throw new Error("Le modèle n'a pas retourné une image reconnue.");
  }

  let binary = "";

  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(
      ...bytes.subarray(i, i + 8192)
    );
  }

  return btoa(binary);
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

    if (url.pathname === "/api/hello" &&
        request.method === "GET") {
      return json({
        success: true,
        name: "FERIDE AI",
        status: "online",
        chat: "ready",
        image: "ready"
      });
    }

    if (url.pathname === "/api/chat" &&
        request.method === "POST") {
      try {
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
            { type: "text", text: last.content },
            { type: "image", image: Array.from(bytes) }
          ];
        }

        const result = await env.AI.run(MODEL_CHAT, {
          messages: [
            { role: "system", content: SYSTEM },
            ...messages
          ],
          max_tokens: 1800,
          stream: true
        });

        if (result instanceof ReadableStream) {
          return new Response(result, {
            headers: {
              ...CORS,
              "Content-Type": "text/event-stream; charset=utf-8",
              "Cache-Control": "no-cache, no-transform"
            }
          });
        }

        const reply =
          result?.response ||
          result?.result?.response ||
          result?.text || "";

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
        return error(
          "Erreur de conversation : " + (e?.message || "inconnue"),
          500
        );
      }
    }

    if (url.pathname === "/api/image" &&
        request.method === "POST") {
      try {
        if (!env.AI) {
          return error("La liaison Cloudflare AI est absente.", 500);
        }

        const body = await request.json();
        const prompt = String(body.prompt || "").trim();

        if (!prompt) {
          return error("Décris l'image à créer ou la modification souhaitée.");
        }

        let result;

        if (body.image) {
          const { bytes, mime } = decodeImage(body.image);

          const form = new FormData();

          form.append(
            "prompt",
            "Edit the supplied reference photo according to this instruction: " +
            prompt +
            ". Preserve the person's identity, face, facial features and natural appearance as closely as possible. " +
            "Change only what is requested."
          );

          form.append(
            "input_image_0",
            new Blob([bytes], { type: mime }),
            "reference." + (mime.split("/")[1] || "jpg")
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
            prompt: prompt.slice(0, 2000)
          });
        }

        const image = imageBase64(result);

        return json({
          success: true,
          assistant: "FERIDE AI",
          image,
          status: "ready"
        });

      } catch (e) {
        return error(
          "Erreur de génération ou de modification : " +
          (e?.message || "inconnue"),
          500
        );
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return error("Page introuvable.", 404);
  }
};

