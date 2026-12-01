const CHAT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";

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

function extractText(r) {
  if (!r) return "";
  if (typeof r === "string") return r;
  const candidates = [
    r.response,
    r.result && r.result.response,
    r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content,
    r.choices && r.choices[0] && r.choices[0].text,
    r.output_text,
    r.text,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) return c;
    if (Array.isArray(c)) {
      const t = c.map((p) => (typeof p === "string" ? p : p && p.text) || "").join("");
      if (t.trim()) return t;
    }
  }
  return "";
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: CORS });
    }

    if (url.pathname === "/api/health") {
      return json({
        ok: true,
        name: "FERIDE AI",
        ai: !!env.AI,
        assets: !!env.ASSETS,
        chatModel: CHAT_MODEL,
        imageModel: IMAGE_MODEL,
      });
    }

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        if (!env.AI) return json({ error: "Liaison AI absente (wrangler.jsonc)." }, 500);
        const body = await request.json();

        let messages = Array.isArray(body.messages) ? body.messages : [];
        if (!messages.length && body.message) {
          messages = [{ role: "user", content: String(body.message) }];
        }
        messages = messages
          .filter((m) => m && m.content)
          .map((m) => ({
            role: ["system", "user", "assistant"].includes(m.role) ? m.role : "user",
            content: String(m.content),
          }));
        if (!messages.length) return json({ error: "Message vide." }, 400);

        messages.unshift({
          role: "system",
          content:
            "Tu es FERIDE AI, un assistant professionnel et polyvalent. Réponds dans la langue de l'utilisateur, de façon claire, précise et structurée.",
        });

        const result = await env.AI.run(CHAT_MODEL, {
          messages,
          max_tokens: 2048,
          temperature: 0.6,
        });

        const reply = extractText(result);
        if (!reply) {
          return json(
            {
              error: "Réponse vide du modèle.",
              debug: JSON.stringify(result).slice(0, 500),
            },
            502
          );
        }
        return json({ reply });
      } catch (e) {
        return json({ error: "Erreur serveur : " + (e && e.message ? e.message : String(e)) }, 500);
      }
    }

    if (url.pathname === "/api/image" && request.method === "POST") {
      try {
        if (!env.AI) return json({ error: "Liaison AI absente." }, 500);
        const body = await request.json();
        const prompt = String(body.prompt || "").trim();
        if (!prompt) return json({ error: "Description vide." }, 400);

        const form = new FormData();
        form.append("prompt", prompt);
        form.append("width", "1024");
        form.append("height", "1024");
        const formResponse = new Response(form);

        const result = await env.AI.run(IMAGE_MODEL, {
          multipart: {
            body: formResponse.body,
            contentType: formResponse.headers.get("content-type"),
          },
        });

        if (!result || !result.image) {
          return json({ error: "Aucune image reçue.", debug: JSON.stringify(result).slice(0, 300) }, 502);
        }
        return json({ image: "data:image/jpeg;base64," + result.image });
      } catch (e) {
        return json({ error: "Erreur image : " + (e && e.message ? e.message : String(e)) }, 500);
      }
    }

    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("FERIDE AI est en ligne.", {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  },
};
