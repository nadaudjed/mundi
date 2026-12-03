/**
 * Notifications d'édition : logique pure (testée dans tests/push-edition.test.mjs), partagée par le Worker
 * Cloudflare (worker/) et, pendant la transition, les anciennes fonctions Netlify.
 * Une notification part quand la version en ligne contient de
 * nouvelles publications, au plus une fois par heure. Aucune donnée personnelle.
 *
 * Alertes personnalisées (#146) : chaque abonnement peut porter des préférences d'alerte,
 * séparées des préférences de lecture. « edition » (par défaut, et pour les anciens abonnements) :
 * une notification par édition. « cibles » : seulement quand une nouvelle publication appartient
 * à l'un des thèmes choisis ET, si des pays sont choisis, concerne l'un de ces pays.
 */
export const MIN_GAP_MS = 60 * 60 * 1000;

/** Moment de la journée à Paris : « matin », « après-midi » ou « soir ». */
export function editionName(date) {
  const parts = new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Paris" }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === "hour")?.value);
  return hour < 12 ? "du matin" : hour < 18 ? "de l'après-midi" : "du soir";
}

/**
 * @param {{ slugs: string[], lastNotifiedAt?: string } | null} state état enregistré
 * @param {{ slug: string, title: string }[]} items publications en ligne, plus récentes d'abord
 * @param {Date} now
 * @returns {{ state: { slugs: string[], lastNotifiedAt?: string }, message: { title: string, body: string, url: string } | null }}
 */
export function planEdition(state, items, now) {
  const slugs = items.map((i) => i.slug);
  // Premier passage : on mémorise ce qui existe déjà, sans rien envoyer.
  if (!state) return { state: { slugs }, message: null, fresh: [] };
  const known = new Set(state.slugs);
  const fresh = items.filter((i) => !known.has(i.slug));
  const last = state.lastNotifiedAt ? Date.parse(state.lastNotifiedAt) : 0;
  if (!fresh.length || now.getTime() - last < MIN_GAP_MS) return { state: { ...state, slugs }, message: null, fresh: [] };
  const body = fresh.length === 1
    ? fresh[0].title
    : `${fresh.length} nouveaux articles, dont : ${fresh[0].title}`;
  return {
    state: { slugs, lastNotifiedAt: now.toISOString() },
    message: { title: `MUNDI · L'édition ${editionName(now)} est en ligne`, body: clip(body), url: "/" },
    fresh,
  };
}

const clip = (text) => (text.length > 180 ? text.slice(0, 177) + "…" : text);

export const TOPIC_SLUGS = [
  "geopolitique", "economie", "finance", "industrie", "materiaux-critiques", "energie",
  "recyclage", "environnement", "technologie", "entreprises", "afrique", "sciences-societe",
];

/**
 * Préférences d'alerte normalisées, ou null si elles sont invalides.
 * Absentes → { mode: "edition" }. « cibles » exige au moins un thème connu ; les pays sont
 * des codes ISO à deux lettres (ou des régions MUNDI comme « UE »), facultatifs.
 */
export function validPrefs(p) {
  if (p === undefined || p === null) return { mode: "edition" };
  if (typeof p !== "object") return null;
  if (p.mode === "edition") return { mode: "edition" };
  if (p.mode !== "cibles" || !Array.isArray(p.topics)) return null;
  const topics = [...new Set(p.topics.filter((t) => TOPIC_SLUGS.includes(t)))];
  if (!topics.length || !p.topics.every((t) => TOPIC_SLUGS.includes(t))) return null;
  if (p.pays !== undefined && !Array.isArray(p.pays)) return null;
  const pays = [...new Set((p.pays ?? []).map((c) => (typeof c === "string" ? c.trim().toUpperCase() : "")))];
  if (pays.length > 30 || pays.some((c) => !/^[A-Z]{2,4}$/.test(c))) return null;
  return pays.length ? { mode: "cibles", topics, pays } : { mode: "cibles", topics };
}

/** Publications nouvelles qui correspondent aux préférences « cibles » (thème, puis pays si choisis). */
export function matchingItems(prefs, fresh) {
  if (!prefs || prefs.mode !== "cibles") return fresh;
  return fresh.filter((i) => prefs.topics.includes(i.topic)
    && (!prefs.pays?.length || (Array.isArray(i.pays) && i.pays.some((c) => prefs.pays.includes(c)))));
}

/**
 * Message pour un abonné : le message d'édition en mode « edition », un message ciblé en mode
 * « cibles », ou null quand aucune nouvelle publication ne correspond (rien n'est envoyé).
 */
export function messageFor(prefs, plan) {
  if (!plan.message) return null;
  if (!prefs || prefs.mode !== "cibles") return plan.message;
  const hits = matchingItems(prefs, plan.fresh ?? []);
  if (!hits.length) return null;
  const topics = new Set(hits.map((i) => i.topic));
  const url = hits.length === 1 ? `/actualites/${hits[0].slug}/`
    : topics.size === 1 ? `/explorer/?sujet=${[...topics][0]}&periode=7j` : "/";
  const body = hits.length === 1 ? hits[0].title : `${hits.length} nouveaux articles dans vos thèmes, dont : ${hits[0].title}`;
  return { title: "MUNDI · Nouveau dans vos thèmes", body: clip(body), url };
}

/** Abonnement Web Push valide (adresse HTTPS et clés présentes). */
export function validSubscription(s) {
  if (!s || typeof s !== "object" || typeof s.endpoint !== "string" || s.endpoint.length > 1000) return false;
  try { if (new URL(s.endpoint).protocol !== "https:") return false; } catch { return false; }
  return Boolean(s.keys && typeof s.keys.p256dh === "string" && typeof s.keys.auth === "string" && s.keys.p256dh.length < 200 && s.keys.auth.length < 100);
}
