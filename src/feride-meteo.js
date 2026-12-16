// src/feride-meteo.js — Météo mondiale pour Feride AI (données Open-Meteo)

const MOTS_METEO = /(m[ée]t[ée]o|weather|temp[ée]rature|quel temps|pleuvoir|pluie|fait[- ]il (chaud|froid))/i;

const MOTS_CYCLONE = /(cyclon|ouragan|typhon|hurricane|typhoon|temp[êe]te tropicale)/i;

export function demandeMeteo(message) {
  return MOTS_METEO.test(message || "") || MOTS_CYCLONE.test(message || "");
}

async function lireJSON(url, options = {}) {
  const r = await fetch(url, { ...options, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

// Gemini trouve le lieu (la capitale si l'utilisateur donne un pays)
async function trouverLieu(message, env) {
  const modele = env.TEXT_MODEL || "gemini-3.5-flash-lite";
  const data = await lireJSON(
    `https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text:
          'Extrais le lieu de cette demande météo. Si c\'est un pays, donne sa capitale. ' +
          'Réponds en JSON {"ville":"","code_pays":""} (code ISO à 2 lettres, ville vide si aucun lieu). ' +
          "Demande : " + message }] }],
        generationConfig: { responseMimeType: "application/json" }
      })
    }
  );
  const texte = data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "{}";
  return JSON.parse(texte);
}

// Cyclones tropicaux du monde entier (GDACS)
async function contexteCyclones() {
  try {
    const jour = d => d.toISOString().slice(0, 10);
    const fin = new Date();
    const debut = new Date(fin.getTime() - 7 * 86400000);
    const data = await lireJSON(
      "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC" +
      `&alertlevel=green;orange;red&fromdate=${jour(debut)}&todate=${jour(fin)}`
    );
    const liste = (data.features || []).map(f => ({
      nom: f.properties.name,
      en_cours: String(f.properties.iscurrent) === "true",
      alerte: f.properties.alertlevel,
      pays: f.properties.country,
      intensite: f.properties.severitydata?.severitytext,
      debut: f.properties.fromdate,
      derniere_date: f.properties.todate,
      position_lon_lat: f.geometry?.coordinates
    }));
    return `CYCLONES signalés par GDACS du ${jour(debut)} au ${jour(fin)} : ` +
      JSON.stringify(liste) +
      " Distingue les cyclones en cours des terminés, n'invente rien (liste vide = aucun signalé)," +
      " réponds aux questions historiques avec tes connaissances générales, conseille de suivre le service météo national en cas de danger et termine par « Source : GDACS ».";
  } catch (e) {
    return "Les données sur les cyclones sont indisponibles : dis-le et renvoie vers le service météo national.";
  }
}

// Renvoie un texte à ajouter aux instructions de l'IA
export async function contexteMeteo(message, env) {
  if (MOTS_CYCLONE.test(message || "")) return contexteCyclones();
  try {
    const { ville, code_pays } = await trouverLieu(message, env);
    if (!ville) return "Demande à l'utilisateur pour quelle ville ou quel pays il veut la météo.";

    let geoUrl = "https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=" + encodeURIComponent(ville);
    if (code_pays) geoUrl += "&countryCode=" + encodeURIComponent(code_pays);
    const lieu = (await lireJSON(geoUrl)).results?.[0];
    if (!lieu) return `Lieu « ${ville} » introuvable : demande à l'utilisateur de préciser.`;

    const meteo = await lireJSON(
      "https://api.open-meteo.com/v1/forecast" +
      `?latitude=${lieu.latitude}&longitude=${lieu.longitude}` +
      "&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
      "&forecast_days=7&timezone=auto"
    );

    return `DONNÉES MÉTÉO EN DIRECT pour ${lieu.name}, ${lieu.country || ""} : ` +
      JSON.stringify({ actuel: meteo.current, unites: meteo.current_units, previsions: meteo.daily }) +
      " Réponds avec ces données uniquement, traduis les codes météo WMO en mots, " +
      "précise la ville utilisée et termine par « Données : Open-Meteo.com ».";
  } catch (e) {
    return "La météo en direct est indisponible pour le moment : dis-le, n'invente aucun chiffre.";
  }
}

