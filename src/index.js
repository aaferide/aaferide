const SYSTEM = "Tu es FERIDE AI, un assistant personnel intelligent. Réponds dans la langue de l'utilisateur, clairement, étape par étape pour les cours, exercices et calculs. Pour le code, donne des fichiers complets.";

const json = (d, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json" } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (request.method !== "POST") return json({ error: "POST requis" }, 405);

    try {
      const body = await request.json();

      if (url.pathname === "/api/chat") {
        const msgs = (body.messages || []).slice(-20);
        const r = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
          messages: [{ role: "system", content: SYSTEM }, ...msgs],
          max_tokens: 1500,
        });
        return json({ reply: r.response });
      }

      if (url.pathname === "/api/image") {
        const r = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", {
          prompt: body.prompt,
          steps: 4,
        });
        return json({ image: r.image });
      }

      if (url.pathname === "/api/edit") {
        const r = await env.AI.run("@cf/runwayml/stable-diffusion-v1-5-img2img", {
          prompt: body.prompt,
          image_b64: body.image,
          strength: body.strength || 0.6,
          width: 512,
          height: 512,
        });
        const buf = await new Response(r).arrayBuffer();
        let bin = "";
        const bytes = new Uint8Array(buf);
        for (let i = 0; i < bytes.length; i += 0x8000)
          bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        return json({ image: btoa(bin) });
      }

      return json({ error: "Route inconnue" }, 404);
    } catch (e) {
      return json({ error: String(e.message || e) }, 500);
    }
  },
};
