const CHAT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";

const SYSTEM =
  "Tu es FERIDE AI, un assistant professionnel et polyvalent. " +
  "Réponds dans la langue de l'utilisateur (français par défaut), de façon claire, précise et structurée. " +
  "Pour le code, donne des fichiers complets prêts à coller.";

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

function dataUrlToBlob(url) {
  const m = /^data:([^;]+);base64,(.*)$/.exec(url || "");
  if (!m) return null;
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: m[1] });
}

function extractText(r) {
  if (!r) return "";
  if (typeof r === "string") return r;
  if (typeof r.response === "string") return r.response;
  if (r.choices && r.choices[0] && r.choices[0].message) {
    const c = r.choices[0].message.content;
    if (typeof c === "string") return c;
    if (Array.isArray(c)) return c.map((p) => p.text || "").join("");
  }
  if (r.result && typeof r.result.response === "string") return r.result.response;
  return "";
}

async function handleChat(request, env) {
  const body = await request.json();
  const images = Array.isArray(body.images) ? body.images : [];

  let history = Array.isArray(body.messages) ? body.messages : [];
  history = history
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-20)
    .map((m) => ({ role: m.role, content: m.content }));

  if (!history.length && body.message) {
    history = [{ role: "user", content: String(body.message) }];
  }
  if (!history.length) return json({ success: false, error: "Message vide." }, 400);

  if (images.length) {
    const last = history[history.length - 1];
    if (last.role === "user") {
      last.content = [
        { type: "text", text: last.content || "Décris cette image." },
        ...images.slice(0, 4).map((u) => ({ type: "image_url", image_url: { url: u } })),
      ];
    }
  }

  const messages = [{ role: "system", content: SYSTEM }, ...history];
  const result = await env.AI.run(CHAT_MODEL, { messages, max_tokens: 2048 });
  const reply = extractText(result);

  if (!reply) return json({ success: false, error: "Réponse vide du modèle." }, 502);
  return json({ success: true, reply });
}

async function handleImage(request, env) {
  const body = await request.json();
  const prompt = String(body.prompt || "").trim();
  if (!prompt) return json({ success: false, error: "Décrivez l'image à créer." }, 400);

  const form = new FormData();
  form.append("prompt", prompt);
  form.append("width", "1024");
  form.append("height", "1024");

  const imgs = Array.isArray(body.images) ? body.images : [];
  imgs.slice(0, 1).forEach((u, i) => {
    const blob = dataUrlToBlob(u);
    if (blob) form.append("input_image_" + i, blob);
  });

  const formResponse = new Response(form);
  const result = await env.AI.run(IMAGE_MODEL, {
    multipart: {
      body: formResponse.body,
      contentType: formResponse.headers.get("content-type"),
    },
  });

  const b64 = result && (result.image || (result.result && result.result.image));
  if (!b64) return json({ success: false, error: "Impossible de créer l'image." }, 502);

  const mime = b64.startsWith("/9j/") ? "image/jpeg" : "image/png";
  return json({ success: true, image: "data:" + mime + ";base64," + b64 });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    if (url.pathname.startsWith("/api/")) {
      try {
        if (url.pathname === "/api/health") {
          return json({ success: true, name: "Feride AI", status: "ok" });
        }
        if (url.pathname === "/api/chat" && request.method === "POST") {
          return await handleChat(request, env);
        }
        if (url.pathname === "/api/image" && request.method === "POST") {
          return await handleImage(request, env);
        }
        return json({ success: false, error: "Route API introuvable." }, 404);
      } catch (e) {
        return json({ success: false, error: String((e && e.message) || e) }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  },
};

