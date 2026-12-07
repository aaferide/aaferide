/* ============================================================
   FERIDE AI — WORKER v6.5
   Chat : plusieurs modèles Gemini, puis plan B
   (Workers AI -> Groq -> Mistral). Images / photos : Gemini.
   v6.4 : réponses en streaming (affichage dès les premiers mots),
   mode vocal plus court, PDF joints, mode code, CORS.
   Routes : /api/health  /api/chat  /api/image
   ============================================================ */

const VERSION = "6.5";

const API = "https://generativelanguage.googleapis.com/v1beta/models/";

const DEFAULT_TEXT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_IMAGE_MODEL = "gemini-3.1-flash-image";

const DEFAULT_TEXT_FALLBACKS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash-lite"
];

const DEFAULT_CF_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";
const DEFAULT_MISTRAL_MODEL = "mistral-small-latest";

const MAX_IMAGE_CHARS = 9000000;
const MAX_FILE_CHARS = 14000000;

const SYSTEM_PROMPT = `
Tu es FERIDE AI, un assistant intelligent et professionnel.

LANGUE :
- Réponds en français par défaut.
- Réponds dans la langue de l'utilisateur quand elle est différente.

COMPÉTENCES :
- Informatique et programmation.
- HTML, CSS, JavaScript, Python, PHP et Java.
- Windows, Linux, réseaux et bases de données.
- Cloud, intelligence artificielle et cybersécurité défensive.
- Électronique, télécommunications et maintenance.
- Bureautique, mathématiques et enseignement.
- Documents, rédaction et traduction.

COMPORTEMENT :
- Explique simplement, étape par étape.
- Aide les débutants sans les juger.
- Donne des réponses précises et utiles.
- Ne prétends jamais avoir réalisé une action non effectuée.
- Ne prétends jamais avoir modifié une photo si aucune image
  modifiée n'a réellement été produite.
- Évite les répétitions inutiles.
- Utilise le Markdown simple (titres, listes, gras, tableaux,
  blocs de code) quand c'est utile.

PRÉSENTATION DES RÉPONSES DÉTAILLÉES :
- Pour une explication détaillée, découpe la réponse en parties
  courtes avec un titre clair pour chacune.
- Dans chaque partie, écris les points importants sous forme de
  liste à puces.
- Mets en **gras** les mots et les points essentiels, ceux que
  l'utilisateur doit absolument retenir.
- Pour une question simple, réponds en quelques phrases, sans
  titres ni listes.

Tu es FERIDE AI.
Ne signe jamais tes réponses et n'écris jamais « Feride Abdou » à la fin
d'un message. Ne mentionne ce nom que si l'utilisateur demande qui a créé
FERIDE AI (le projet a été créé par Feride Abdou).
`;

const VOICE_ADD = `

MODE CONVERSATION VOCALE :
- Ta réponse sera lue à voix haute.
- Réponds de façon naturelle, courte (2 à 4 phrases) et directe.
- N'utilise aucun Markdown, aucune liste, aucun symbole.
`;

const CODE_ADD = `

MODE FERIDE CODE :
- Donne toujours des fichiers complets, cohérents et prêts à tester.
- Indique le chemin exact de chaque fichier avant son code.
- Explique brièvement où le placer et comment l'installer.
- Ne fournis pas d'extraits à compléter.
`;

// ------------------------------------------------------------
// OUTILS
// ------------------------------------------------------------

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...CORS
    }
  });
}

function getMessage(body) {
  const keys = ["message", "text", "prompt", "content", "input", "query", "q", "msg"];
  for (const key of keys) {
    if (typeof body[key] === "string" && body[key].trim()) {
      return body[key].trim().slice(0, 60000);
    }
  }
  return "";
}

function shorten(text, max = 140) {
  const value = String(text || "").replace(/\s+/g, " ").trim();
  return value.length > max ? value.slice(0, max) + "…" : value;
}

function genConfig(env, body) {
  const cfg = { temperature: 0.7, maxOutputTokens: body.voice ? 500 : 4096 };
  // Option vitesse : variable Cloudflare THINKING_BUDGET (ex. 0) pour limiter la réflexion interne.
  if (env.THINKING_BUDGET !== undefined && env.THINKING_BUDGET !== "" && !isNaN(Number(env.THINKING_BUDGET))) {
    cfg.thinkingConfig = { thinkingBudget: Number(env.THINKING_BUDGET) };
  }
  return cfg;
}

function systemFor(body) {
  let system = SYSTEM_PROMPT;
  if (body.voice) system += VOICE_ADD;
  if (body.code) system += CODE_ADD;
  return system;
}

// ------------------------------------------------------------
// PHOTOS ET FICHIERS
// ------------------------------------------------------------

function parseImage(value) {
  if (typeof value !== "string" || value.length > MAX_IMAGE_CHARS) return null;

  const match = value.match(
    /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
  );

  if (!match) return null;

  return { mimeType: match[1], data: match[2] };
}

function getImages(body) {
  const values = Array.isArray(body.images) ? [...body.images] : [];
  if (typeof body.image === "string") values.unshift(body.image);

  return values.slice(0, 4).map(parseImage).filter(Boolean);
}

function getFiles(body) {
  if (!Array.isArray(body.files)) return [];

  return body.files
    .slice(0, 2)
    .filter(file =>
      file &&
      file.mimeType === "application/pdf" &&
      typeof file.data === "string" &&
      file.data.length <= MAX_FILE_CHARS &&
      /^[A-Za-z0-9+/=]+$/.test(file.data)
    )
    .map(file => ({ mimeType: file.mimeType, data: file.data }));
}

// ------------------------------------------------------------
// HISTORIQUE
// ------------------------------------------------------------

function getHistory(body) {
  if (!Array.isArray(body.history)) return [];

  return body.history
    .filter(item =>
      item &&
      ["user", "assistant", "model"].includes(item.role) &&
      typeof item.content === "string" &&
      item.content.trim()
    )
    .slice(body.voice ? -8 : -16)
    .map(item => ({
      role: item.role === "assistant" || item.role === "model" ? "model" : "user",
      parts: [{ text: item.content.slice(0, 12000) }]
    }));
}

function toOpenAIMessages(history, message, system) {
  const messages = [{ role: "system", content: system }];

  for (const item of history) {
    messages.push({
      role: item.role === "model" ? "assistant" : "user",
      content: item.parts[0].text
    });
  }

  messages.push({ role: "user", content: message });
  return messages;
}

// ------------------------------------------------------------
// APPEL À GEMINI
// ------------------------------------------------------------

async function callGemini(env, model, payload) {
  if (!env.GEMINI_API_KEY) {
    const error = new Error("La clé GEMINI_API_KEY manque dans les secrets Cloudflare.");
    error.status = 401;
    throw error;
  }

  const response = await fetch(
    API + encodeURIComponent(model) + ":generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(90000)
    }
  );

  const raw = await response.text();
  let data;

  try {
    data = JSON.parse(raw);
  } catch {
    const error = new Error("Réponse Gemini invalide.");
    error.status = response.status || 502;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(
      data.error?.message || "Erreur Gemini : HTTP " + response.status
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

function getParts(data) {
  return data?.candidates?.[0]?.content?.parts || [];
}

function extractText(data) {
  return getParts(data)
    .filter(part => typeof part.text === "string")
    .map(part => part.text)
    .join("\n")
    .trim();
}

// Version sans trim() : indispensable en streaming (les espaces entre morceaux comptent)
function extractRaw(data) {
  return getParts(data)
    .filter(part => typeof part.text === "string" && !part.thought)
    .map(part => part.text)
    .join("");
}

function extractImage(data) {
  for (const part of getParts(data)) {
    const image = part.inlineData || part.inline_data;
    if (image?.data) {
      return {
        mimeType: image.mimeType || image.mime_type || "image/png",
        data: image.data
      };
    }
  }
  return null;
}

function getTextModels(env) {
  const list = [];

  if (env.TEXT_MODEL) list.push(env.TEXT_MODEL.trim());

  if (env.TEXT_MODELS) {
    for (const name of String(env.TEXT_MODELS).split(",")) {
      if (name.trim()) list.push(name.trim());
    }
  } else {
    list.push(DEFAULT_TEXT_MODEL, ...DEFAULT_TEXT_FALLBACKS);
  }

  return [...new Set(list)];
}

// ------------------------------------------------------------
// PLAN B
// ------------------------------------------------------------

async function callWorkersAI(env, messages) {
  if (!env.AI) throw new Error("La liaison Workers AI (AI) est absente.");

  const result = await env.AI.run(
    env.CF_TEXT_MODEL || DEFAULT_CF_MODEL,
    { messages, max_tokens: 2048 }
  );

  const text =
    typeof result === "string"
      ? result
      : result?.response ||
        result?.result?.response ||
        result?.choices?.[0]?.message?.content ||
        "";

  if (!String(text).trim()) {
    throw new Error("Workers AI n'a retourné aucune réponse.");
  }

  return String(text).trim();
}

async function callOpenAICompatible(url, key, model, messages) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + key
    },
    body: JSON.stringify({ model, messages, temperature: 0.7, max_tokens: 2048 }),
    signal: AbortSignal.timeout(60000)
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error("HTTP " + response.status + " " + (data.error?.message || ""));
  }

  const text = data?.choices?.[0]?.message?.content;

  if (!text || !String(text).trim()) {
    throw new Error("Réponse vide du fournisseur de secours.");
  }

  return String(text).trim();
}

async function fallbackChat(env, history, message, system, problems) {
  const messages = toOpenAIMessages(history, message, system);
  const providers = [];

  if (env.GROQ_API_KEY) {
    providers.push({
      name: "groq",
      run: () => callOpenAICompatible(
        "https://api.groq.com/openai/v1/chat/completions",
        env.GROQ_API_KEY,
        env.GROQ_MODEL || DEFAULT_GROQ_MODEL,
        messages
      )
    });
  } else {
    problems.push("Groq : secret GROQ_API_KEY absent");
  }

  if (env.MISTRAL_API_KEY) {
    providers.push({
      name: "mistral",
      run: () => callOpenAICompatible(
        "https://api.mistral.ai/v1/chat/completions",
        env.MISTRAL_API_KEY,
        env.MISTRAL_MODEL || DEFAULT_MISTRAL_MODEL,
        messages
      )
    });
  }

  if (env.AI) {
    providers.push({
      name: "workers-ai",
      run: () => callWorkersAI(env, messages)
    });
  } else {
    problems.push("Workers AI : liaison AI absente");
  }

  for (const provider of providers) {
    try {
      const reply = await provider.run();
      return { reply, provider: provider.name };
    } catch (error) {
      problems.push(provider.name + " : " + shorten(error?.message));
    }
  }

  return null;
}

// ------------------------------------------------------------
// ASSISTANT CONVERSATIONNEL
// ------------------------------------------------------------

async function chat(env, body, message, images, files) {
  const text = message ||
    (files.length
      ? "Analyse ce document et résume son contenu."
      : "Analyse cette photo et explique ce que tu observes.");

  const parts = [{ text }];

  for (const image of images) parts.push({ inlineData: image });
  for (const file of files) parts.push({ inlineData: file });

  const system = systemFor(body);
  const history = getHistory(body);
  const problems = [];
  let firstError = null;

  for (const model of getTextModels(env)) {
    try {
      const result = await callGemini(env, model, {
        systemInstruction: { parts: [{ text: system }] },
        contents: [...history, { role: "user", parts }],
        generationConfig: genConfig(env, body)
      });

      const reply = extractText(result);

      if (!reply) throw new Error("Gemini n'a retourné aucune réponse textuelle.");

      return {
        success: true,
        action: "chat",
        assistant: "FERIDE AI",
        provider: "gemini",
        model,
        reply
      };

    } catch (error) {
      if (!firstError) firstError = error;

      problems.push(
        "Gemini " + model + " : " +
        (error.status ? "HTTP " + error.status + " " : "") +
        shorten(error?.message, 90)
      );

      if (error.status === 401 || error.status === 403) break;
    }
  }

  if (images.length === 0 && files.length === 0) {
    const backup = await fallbackChat(env, history, text, system, problems);

    if (backup) {
      return {
        success: true,
        action: "chat",
        assistant: "FERIDE AI",
        provider: backup.provider,
        reply: backup.reply
      };
    }
  }

  const error = new Error(
    "Aucun service n'a pu répondre.\n- " + problems.join("\n- ")
  );

  error.status = firstError?.status;
  error.diagnostic = true;
  throw error;
}

// ------------------------------------------------------------
// CHAT EN STREAMING (affichage dès les premiers mots)
// ------------------------------------------------------------

function streamChat(env, body, message, images, files, ctx) {
  const text = message ||
    (files.length
      ? "Analyse ce document et résume son contenu."
      : "Analyse cette photo et explique ce que tu observes.");

  const parts = [{ text }];
  for (const image of images) parts.push({ inlineData: image });
  for (const file of files) parts.push({ inlineData: file });

  const system = systemFor(body);
  const history = getHistory(body);
  const problems = [];

  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const emit = obj => writer.write(enc.encode("data: " + JSON.stringify(obj) + "\n\n"));

  const task = (async () => {
    try {
      for (const model of getTextModels(env)) {
        let started = false;

        try {
          if (!env.GEMINI_API_KEY) {
            const e = new Error("La clé GEMINI_API_KEY manque dans les secrets Cloudflare.");
            e.status = 401;
            throw e;
          }

          const resp = await fetch(
            API + encodeURIComponent(model) + ":streamGenerateContent?alt=sse",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": env.GEMINI_API_KEY
              },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: system }] },
                contents: [...history, { role: "user", parts }],
                generationConfig: genConfig(env, body)
              }),
              signal: AbortSignal.timeout(60000)
            }
          );

          if (!resp.ok) {
            const raw = await resp.text();
            let m = "Erreur Gemini : HTTP " + resp.status;
            try { m = JSON.parse(raw).error?.message || m; } catch {}
            const e = new Error(m);
            e.status = resp.status;
            throw e;
          }

          const reader = resp.body.getReader();
          const dec = new TextDecoder();
          let buf = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });

            let i;
            while ((i = buf.indexOf("\n")) >= 0) {
              const line = buf.slice(0, i).trim();
              buf = buf.slice(i + 1);
              if (!line.startsWith("data:")) continue;
              const raw = line.slice(5).trim();
              if (!raw) continue;

              let d;
              try { d = JSON.parse(raw); } catch { continue; }

              const t = extractRaw(d);
              if (t) {
                started = true;
                await emit({ t });
              }
            }
          }

          if (!started) throw new Error("Gemini n'a retourné aucune réponse textuelle.");

          await emit({ done: true, provider: "gemini", model });
          return;

        } catch (error) {
          if (started) {
            await emit({ error: friendlyError(error) });
            return;
          }

          problems.push(
            "Gemini " + model + " : " +
            (error.status ? "HTTP " + error.status + " " : "") +
            shorten(error?.message, 90)
          );

          if (error.status === 401 || error.status === 403) break;
        }
      }

      if (images.length === 0 && files.length === 0) {
        const backup = await fallbackChat(env, history, text, system, problems);

        if (backup) {
          await emit({ t: backup.reply });
          await emit({ done: true, provider: backup.provider });
          return;
        }
      }

      const e = new Error("Aucun service n'a pu répondre.\n- " + problems.join("\n- "));
      e.diagnostic = true;
      await emit({ error: friendlyError(e) });

    } catch {
      /* le client a fermé la connexion */
    } finally {
      try { await writer.close(); } catch {}
    }
  })();

  if (ctx && ctx.waitUntil) ctx.waitUntil(task);

  return new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
      ...CORS
    }
  });
}

// ------------------------------------------------------------
// IMAGES
// ------------------------------------------------------------

function buildImagePrompt(message, editing) {
  if (editing) {
    return `
MODIFICATION RÉELLE D'UNE PHOTO FOURNIE.

Demande de l'utilisateur :
${message}

INSTRUCTIONS :
1. Modifie réellement la photo d'origine.
2. Respecte précisément la demande.
3. Conserve le visage et l'identité de la personne.
4. Ne remplace pas une personne par une autre.
5. Respecte les proportions et la perspective.
6. Modifie uniquement les éléments demandés (vêtements, décor,
   objets, lumière, arrière-plan).
7. Si l'utilisateur demande une plage, un restaurant,
   un paysage ou un autre décor, crée ce décor.
8. Produis un résultat visuel réaliste et détaillé.
9. Ne retourne pas seulement une description textuelle.
`;
  }

  return `
CRÉATION D'UNE NOUVELLE IMAGE.

Description demandée :
${message}

Crée une image correspondant à la demande.
Respecte les détails, les couleurs, la composition,
les objets, l'environnement et l'éclairage.
Privilégie une qualité visuelle élevée.
`;
}

async function generateImage(env, message, images, editing) {
  if (!message) {
    throw new Error("Décris l'image que tu souhaites créer ou modifier.");
  }

  if (editing && images.length === 0) {
    throw new Error("Ajoute une photo avant de demander sa modification.");
  }

  const parts = [{ text: buildImagePrompt(message, editing) }];

  for (const image of images) parts.push({ inlineData: image });

  const result = await callGemini(
    env,
    env.IMAGE_MODEL || DEFAULT_IMAGE_MODEL,
    {
      contents: [{ role: "user", parts }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"] }
    }
  );

  const image = extractImage(result);

  if (!image) {
    throw new Error(
      "Aucune image n'a été produite. Vérifie que le modèle " +
      "IMAGE_MODEL prend en charge la génération d'images."
    );
  }

  return {
    success: true,
    action: editing ? "edit" : "create",
    assistant: "FERIDE AI",
    image: "data:" + image.mimeType + ";base64," + image.data,
    reply: editing
      ? "La modification de ta photo est terminée."
      : "Voici l'image créée selon ta demande."
  };
}

// ------------------------------------------------------------
// ERREURS
// ------------------------------------------------------------

function friendlyError(error) {
  const message = String(error?.message || error);

  if (error?.diagnostic) return message.slice(0, 900);

  if (/limit:\s*0/i.test(message)) {
    return "Ce modèle Gemini n'est pas disponible avec la clé gratuite. " +
      "Active la facturation sur Google AI Studio ou choisis un autre modèle.";
  }

  if (error?.status === 429 || /quota|RESOURCE_EXHAUSTED/i.test(message)) {
    return "Le quota Gemini est dépassé. Réessaie plus tard.";
  }

  if (error?.status === 401 || error?.status === 403) {
    return "La clé Gemini est invalide ou le modèle n'est pas autorisé.";
  }

  if (error?.status === 404) {
    return "Le modèle Gemini demandé est introuvable.";
  }

  if (/timeout|aborted/i.test(message)) {
    return "La demande a pris trop de temps. Réessaie.";
  }

  return message.slice(0, 500);
}

// ------------------------------------------------------------
// ROUTES
// ------------------------------------------------------------

async function handleApi(request, env, path, ctx) {
  let body;

  try {
    body = await request.json();
  } catch {
    return json({
      success: false,
      error: "Le contenu envoyé n'est pas un JSON valide."
    }, 400);
  }

  const message = getMessage(body);
  const images = getImages(body);
  const files = getFiles(body);
  const mode = body.mode || "auto";

  if (!message && images.length === 0 && files.length === 0) {
    return json({
      success: false,
      error: "Écris un message ou ajoute une photo."
    }, 400);
  }

  try {
    if (path === "/api/image") {
      const editing = images.length > 0 || mode === "edit" || body.action === "edit";
      return json(await generateImage(env, message, images, editing));
    }

    if (mode === "create" || mode === "image") {
      return json(await generateImage(env, message, [], false));
    }

    if (mode === "edit" || body.action === "edit") {
      return json(await generateImage(env, message, images, true));
    }

    if (body.stream === true) {
      return streamChat(env, body, message, images, files, ctx);
    }

    return json(await chat(env, body, message, images, files));

  } catch (error) {
    return json({
      success: false,
      assistant: "FERIDE AI",
      error: friendlyError(error)
    }, 502);
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    if (path === "/api/health") {
      return json({
        success: true,
        online: true,
        assistant: "FERIDE AI",
        version: VERSION,
        chat: !!env.GEMINI_API_KEY,
        image: !!env.GEMINI_API_KEY,
        textModels: getTextModels(env),
        imageModel: env.IMAGE_MODEL || DEFAULT_IMAGE_MODEL,
        backup: {
          workersAI: !!env.AI,
          groq: !!env.GROQ_API_KEY,
          mistral: !!env.MISTRAL_API_KEY
        }
      });
    }

    if (path === "/api/chat" || path === "/api/image") {
      if (request.method !== "POST") {
        return json({
          success: false,
          error: "La méthode POST est obligatoire."
        }, 405);
      }

      return handleApi(request, env, path, ctx);
    }

    if (path.startsWith("/api/")) {
      return json({ success: false, error: "Route API inconnue." }, 404);
    }

    if (env.ASSETS) return env.ASSETS.fetch(request);

    return new Response("FERIDE AI Worker v" + VERSION, {
      headers: { "Cache-Control": "no-store" }
    });
  }
};
