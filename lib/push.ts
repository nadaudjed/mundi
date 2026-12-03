"use client";

/**
 * Notifications d'édition (Web Push), avec l'accord explicite de la personne.
 * Le navigateur fournit une adresse technique d'abonnement, gardée par le site
 * (Worker Cloudflare, worker/push-api.mjs) : ni nom, ni e-mail, ni historique de lecture.
 */
export type PushState = "loading" | "unsupported" | "ios-install" | "unavailable" | "denied" | "off" | "on";
const API = "/api/push";

/**
 * Préférences d'alerte, séparées des préférences de lecture (« Mes sujets ») :
 * « edition » = une notification par édition ; « cibles » = seulement les nouvelles publications
 * des thèmes choisis (et des pays choisis, s'il y en a). Une copie reste sur cet appareil pour
 * réafficher le choix ; l'original est gardé avec l'abonnement par le Worker.
 */
export type AlertPrefs = { mode: "edition" } | { mode: "cibles"; topics: string[]; pays?: string[] };
const PREFS_KEY = "mundi:alerts:v1";

export function savedAlertPrefs(): AlertPrefs {
  try {
    const p = JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? "null") as AlertPrefs | null;
    if (p?.mode === "cibles" && Array.isArray(p.topics) && p.topics.length) return p;
  } catch { /* illisible : réglage de départ */ }
  return { mode: "edition" };
}
function remember(prefs: AlertPrefs) {
  try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* navigation privée */ }
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
function isIos() {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

function keyBytes(base64url: string) {
  const b64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

async function registration() {
  return (await navigator.serviceWorker.getRegistration("/")) ?? navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

async function publicKey(): Promise<string | null> {
  try {
    const res = await fetch(API, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { publicKey?: string };
    return data.publicKey ?? null;
  } catch { return null; }
}

export async function pushState(): Promise<PushState> {
  // Sur iPhone, les notifications ne sont possibles que dans l'application installée.
  if (isIos() && !isStandalone()) return "ios-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (!(await publicKey())) return "unavailable";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

/** À appeler depuis un geste (toucher le bouton) : demande l'accord puis s'abonne. */
export async function enablePush(prefs: AlertPrefs = savedAlertPrefs()): Promise<PushState> {
  const key = await publicKey();
  if (!key) return "unavailable";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  const reg = await registration();
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
  const res = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON(), prefs }) });
  if (!res.ok) { await sub.unsubscribe(); return "unavailable"; }
  remember(prefs);
  return "on";
}

/** Change les alertes d'un appareil déjà abonné. Renvoie false si le serveur refuse. */
export async function updatePushPrefs(prefs: AlertPrefs): Promise<boolean> {
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) { remember(prefs); return true; }
  const res = await fetch(API, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, prefs }) }).catch(() => null);
  if (!res?.ok) return false;
  remember(prefs);
  return true;
}

export async function disablePush(): Promise<PushState> {
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await fetch(API, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
    await sub.unsubscribe();
  }
  return "off";
}

/** Envoie une notification d'essai à cet appareil seulement (au plus une par minute). */
export async function testPush(): Promise<boolean> {
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return false;
  const res = await fetch(`${API}/test`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => null);
  return Boolean(res?.ok);
}
