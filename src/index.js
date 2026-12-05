// FERIDE AI — Worker Cloudflare (v4.0)
// À coller dans : src/index.js
// Liaisons attendues dans wrangler.jsonc : "ai": { "binding": "AI" } et "assets": { "binding": "ASSETS", "directory": "./public" }

const CHAT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";

const SYSTEM_PROMPT =
  "Tu es FERIDE AI, un assistant polyvalent, professionnel et rapide. " +
  "Tu réponds dans la langue de l'utilisateur (français par défaut). " +
  "Tu raisonnes avec précision, tu donnes des réponses claires et structurées, " +
  "et pour le code tu fournis toujours des fichiers complets, prêts à coller. " +
  "Tu peux analyser les images que l'utilisateur envoie.";

const MAX_HISTORY = 20;
const MAX_CONTENT = 12000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
    },
  });
}

function extractText(result) {
  if (typeof result === "string") return result;
  const r = result?.response ?? result?.choices?.[0]?.message?.content ?? result?.result?.response ?? "";
  return typeof r === "string" ? r : JSON.stringify(r);
}

function dataUrlToBlob(dataUrl) {
  const m = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl || "");
  if (!m) return null;
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: m[1] });
}

function bytesToBase64(bytes) {
  let s = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(s);
}

async function handleChat(request, env) {
  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.messages)) return json({ error: "Requête invalide." }, 400);

  const history = body.messages
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-MAX_HISTORY)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CONTENT) }));

  if (!history.length) return json({ error: "Message vide." }, 400);

  // Image jointe : ajoutée au dernier message de l'utilisateur
  if (typeof body.image === "string" && body.image.startsWith("data:image/")) {
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].role === "user") {
        history[i] = {
          role: "user",
          content: [
            { type: "text", text: history[i].content || "Décris cette image." },
            { type: "image_url", image_url: { url: body.image } },
          ],
        };
        break;
      }
    }
  }

  const messages = [{ role: "system", content: SYSTEM_PROMPT }, ...history];
  const result = await env.AI.run(CHAT_MODEL, { messages, max_tokens: 2048 });
  const reply = extractText(result).trim();
  return json({ reply: reply || "Je n'ai pas pu générer de réponse. Réessayez." });
}

async function handleImage(request, env) {
  const body = await request.json().catch(() => null);
  const prompt = (body?.prompt || "").toString().trim().slice(0, 2000);
  if (!prompt) return json({ error: "Décrivez l'image à créer." }, 400);

  const form = new FormData();
  form.append("prompt", prompt);
  form.append("width", "1024");
  form.append("height", "1024");

  // Modification d'une photo : l'image est transmise au modèle
  if (typeof body.image === "string" && body.image.startsWith("data:image/")) {
    const blob = dataUrlToBlob(body.image);
    if (blob) form.append("input_image_0", blob, "photo.jpg");
  }

  const formResponse = new Response(form);
  const result = await env.AI.run(IMAGE_MODEL, {
    multipart: {
      body: formResponse.body,
      contentType: formResponse.headers.get("content-type"),
    },
  });

  let base64 = null;
  if (typeof result === "string") base64 = result;
  else if (typeof result?.image === "string") base64 = result.image;
  else if (result instanceof ReadableStream) {
    base64 = bytesToBase64(new Uint8Array(await new Response(result).arrayBuffer()));
  } else if (result instanceof ArrayBuffer) {
    base64 = bytesToBase64(new Uint8Array(result));
  }

  if (!base64) return json({ error: "Le modèle n'a pas renvoyé d'image." }, 502);
  const image = base64.startsWith("data:") ? base64 : "data:image/png;base64," + base64;
  return json({ image });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "content-type",
        },
      });
    }

    try {
      if (path === "/api/health") {
        return json({ ok: true, name: "FERIDE AI", version: "4.0", chatModel: CHAT_MODEL, imageModel: IMAGE_MODEL });
      }
      if (path === "/api/chat" && request.method === "POST") return await handleChat(request, env);
      if (path === "/api/image" && request.method === "POST") return await handleImage(request, env);
      if (path.startsWith("/api/")) return json({ error: "Route inconnue." }, 404);
    } catch (err) {
      return json({ error: "Erreur du serveur : " + (err?.message || String(err)) }, 500);
    }

    // Tout le reste : la page index.html (dossier public)
    return env.ASSETS.fetch(request);
  },
};

