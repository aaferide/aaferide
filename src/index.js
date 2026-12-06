const CHAT_MODEL = "gemini-3.5-flash-lite";
const IMAGE_MODELS = ["gemini-3.1-flash-image", "gemini-nano-banana-2.1", "gemini-2.5-flash-image"];
const API = "https://generativelanguage.googleapis.com/v1beta/models/";
const SYSTEM = "Tu es FERIDE AI, un assistant personnel intelligent. Réponds dans la langue de l'utilisateur, clairement, étape par étape pour les cours, exercices et calculs. Pour le code, donne toujours des fichiers complets prêts à coller.";

const json = (d, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json" } });

async function gemini(env, model, body) {
  if (!env.GEMINI_API_KEY) throw new Error("Secret GEMINI_API_KEY manquant dans Cloudflare");
  const r = await fetch(API + model + ":generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify(body),
  });
  const t = await r.text();
  let j;
  try { j = JSON.parse(t); } catch (e) { throw new Error("Réponse invalide de Google (" + r.status + ")"); }
  if (!r.ok) throw new Error((j.error && j.error.message) || "Erreur Google " + r.status);
  return j;
}

const partsOf = (j) =>
  (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];

async function makeImage(env, prompt, imgB64) {
  let last = "Aucun modèle d'image disponible";
  for (const m of IMAGE_MODELS) {
    try {
      const parts = [];
      if (imgB64) parts.push({ inlineData: { mimeType: "image/jpeg", data: imgB64 } });
      parts.push({ text: prompt });
      const j = await gemini(env, m, {
        contents: [{ role: "user", parts }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
      });
      const p = partsOf(j).find((x) => x.inlineData || x.inline_data);
      if (p) {
        const d = p.inlineData || p.inline_data;
        return { image: d.data, mime: d.mimeType || d.mime_type || "image/png" };
      }
      last = "Le modèle " + m + " n'a pas renvoyé d'image";
    } catch (e) {
      last = m + " : " + String(e.message || e);
    }
  }
  throw new Error(last);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (url.pathname === "/api/health") return json({ ok: true, version: "5.0" });
    if (request.method !== "POST") return json({ error: "POST requis" }, 405);

    try {
      const body = await request.json();

      if (url.pathname === "/api/chat") {
        const msgs = (body.messages || []).slice(-20).map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: String(m.content || "") }],
        }));
        if (!msgs.length) throw new Error("Message vide");
        if (body.image) {
          msgs[msgs.length - 1].parts.push({ inlineData: { mimeType: "image/jpeg", data: body.image } });
        }
        const j = await gemini(env, CHAT_MODEL, {
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: msgs,
        });
        const reply = partsOf(j).filter((p) => p.text).map((p) => p.text).join("");
        if (!reply) throw new Error("Réponse vide de l'IA");
        return json({ reply });
      }

      if (url.pathname === "/api/image") {
        const r = await makeImage(env, "Génère une image réaliste, détaillée et de haute qualité : " + body.prompt);
        return json(r);
      }

      if (url.pathname === "/api/edit") {
        const p =
          "Modifie cette photo selon la demande et renvoie la nouvelle image. " +
          "Conserve exactement le visage, l'identité, les traits et la peau de la personne. " +
          "Rends le résultat réaliste, net et bien éclairé. Demande : " + body.prompt;
        const r = await makeImage(env, p, body.image);
        return json(r);
      }

      return json({ error: "Route inconnue" }, 404);
    } catch (e) {
      return json({ error: String(e.message || e) }, 500);
    }
  },
};
