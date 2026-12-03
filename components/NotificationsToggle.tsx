"use client";

import { useEffect, useState } from "react";
import { disablePush, enablePush, pushState, savedAlertPrefs, testPush, updatePushPrefs, type AlertPrefs, type PushState } from "@/lib/push";
import { topics } from "@/lib/topics";

const HELP: Record<Exclude<PushState, "loading" | "on" | "off">, string> = {
  "ios-install": "Sur iPhone, ajoutez d'abord MUNDI à l'écran d'accueil (Partager, puis « Sur l'écran d'accueil »), puis ouvrez l'application pour activer les notifications.",
  unsupported: "Ce navigateur ne permet pas de recevoir des notifications.",
  unavailable: "Les notifications ne sont pas encore disponibles. Réessayez plus tard.",
  denied: "Les notifications sont bloquées pour MUNDI. Vous pouvez les autoriser dans les réglages de votre navigateur ou de votre téléphone.",
};

/** État affiché en clair, pour distinguer « désactivé », « indisponible » et « refusé ». */
const STATE_LABEL: Record<Exclude<PushState, "loading">, string> = {
  on: "Activées",
  off: "Désactivées (réglage de départ)",
  "ios-install": "Indisponibles tant que MUNDI n'est pas installé",
  unsupported: "Indisponibles dans ce navigateur",
  unavailable: "Indisponibles pour l'instant",
  denied: "Bloquées : la permission a été refusée",
};

export type CountryOption = { code: string; name: string };

/** Interrupteur « Prévenez-moi à chaque édition » : rien n'est demandé sans un toucher. */
export function NotificationsToggle({ countries = [] }: { countries?: CountryOption[] }) {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState<"idle" | "sent" | "failed">("idle");
  const [mode, setMode] = useState<AlertPrefs["mode"]>("edition");
  const [chosen, setChosen] = useState<string[]>([]);
  const [pays, setPays] = useState<string[]>([]);
  const [saved, setSaved] = useState<"idle" | "saved" | "error" | "empty">("idle");
  useEffect(() => {
    let alive = true;
    pushState().then((s) => {
      if (!alive) return;
      const prefs = savedAlertPrefs();
      setMode(prefs.mode);
      if (prefs.mode === "cibles") { setChosen(prefs.topics); setPays(prefs.pays ?? []); }
      setState(s);
    }).catch(() => alive && setState("unsupported"));
    return () => { alive = false; };
  }, []);

  /** Préférences du formulaire, ou null si « Seulement mes thèmes » est choisi sans thème. */
  function currentPrefs(): AlertPrefs | null {
    if (mode === "edition") return { mode: "edition" };
    if (!chosen.length) return null;
    return pays.length ? { mode: "cibles", topics: chosen, pays } : { mode: "cibles", topics: chosen };
  }

  async function toggle() {
    const prefs = currentPrefs();
    if (state !== "on" && !prefs) { setSaved("empty"); return; }
    setBusy(true);
    try { setState(state === "on" ? await disablePush() : await enablePush(prefs!)); }
    catch { setState("unavailable"); }
    finally { setBusy(false); }
  }

  async function savePrefs() {
    const prefs = currentPrefs();
    if (!prefs) { setSaved("empty"); return; }
    setBusy(true);
    try { setSaved((await updatePushPrefs(prefs)) ? "saved" : "error"); }
    catch { setSaved("error"); }
    finally { setBusy(false); }
  }

  const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const ready = state === "on" || state === "off";
  return (
    <div className="mt-4" data-testid="notifications" data-state={state}>
      {state !== "loading" && (
        <p className="mb-3 text-sm text-ink" data-testid="notifications-state">
          <span className="font-semibold">État :</span> {STATE_LABEL[state]}
        </p>
      )}
      {ready ? (
        <button type="button" role="switch" aria-checked={state === "on"} disabled={busy} onClick={toggle}
          className="flex items-center gap-3 text-left text-sm font-semibold text-ink disabled:opacity-60">
          <span aria-hidden="true" className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${state === "on" ? "bg-accent" : "bg-rule-strong"}`}>
            <span className={`absolute top-0.5 size-5 rounded-full bg-page shadow transition-transform ${state === "on" ? "translate-x-[1.375rem]" : "translate-x-0.5"}`} />
          </span>
          Prévenez-moi quand une édition sort
        </button>
      ) : state === "loading" ? (
        <p className="text-sm text-muted">Vérification…</p>
      ) : (
        <p className="max-w-2xl text-sm leading-relaxed text-muted" role="status">{HELP[state]}</p>
      )}
      {state === "on" && (
        <p className="mt-2 text-sm text-muted" role="status">
          {mode === "edition"
            ? "C'est activé : une notification le matin et une l'après-midi, au plus."
            : "C'est activé : une notification seulement quand une nouvelle publication correspond à vos thèmes, au plus une par édition."}
        </p>
      )}
      {ready && (
        <fieldset className="mt-5 max-w-2xl rounded-sm border border-rule p-4" data-testid="alerts" data-mode={mode}>
          <legend className="px-1 text-sm font-semibold text-ink">Que voulez-vous recevoir ?</legend>
          <div className="space-y-2 text-sm text-ink">
            <label className="flex items-start gap-2">
              <input type="radio" name="alert-mode" value="edition" checked={mode === "edition"} onChange={() => { setMode("edition"); setSaved("idle"); }} data-testid="alerts-mode-edition" className="mt-1" />
              <span><span className="font-semibold">Toute l&apos;édition</span> : une notification quand l&apos;édition du matin ou de l&apos;après-midi sort.</span>
            </label>
            <label className="flex items-start gap-2">
              <input type="radio" name="alert-mode" value="cibles" checked={mode === "cibles"} onChange={() => { setMode("cibles"); setSaved("idle"); }} data-testid="alerts-mode-cibles" className="mt-1" />
              <span><span className="font-semibold">Seulement mes thèmes</span> : une notification uniquement quand une nouvelle publication appartient à l&apos;un des thèmes cochés ci-dessous.</span>
            </label>
          </div>
          {mode === "cibles" && (
            <div className="mt-4">
              <p className="text-sm text-muted">Ces thèmes servent seulement aux alertes ; l&apos;ordre de votre page d&apos;accueil se règle plus haut, dans « Mes sujets ».</p>
              <ul className="mt-3 flex flex-wrap gap-2" data-testid="alerts-topics">
                {topics.map((t) => (
                  <li key={t.slug}>
                    <label className="flex items-center gap-2 rounded-full border border-rule px-3 py-1.5 text-sm text-ink has-[:checked]:border-ink has-[:checked]:font-semibold">
                      <input type="checkbox" checked={chosen.includes(t.slug)} onChange={() => { setChosen((c) => flip(c, t.slug)); setSaved("idle"); }} value={t.slug} />
                      {t.name}
                    </label>
                  </li>
                ))}
              </ul>
              {countries.length > 0 && (
                <details className="mt-4 text-sm" open={pays.length > 0}>
                  <summary className="cursor-pointer font-medium text-ink">Limiter à certains pays (facultatif){pays.length ? ` : ${pays.length} choisi${pays.length > 1 ? "s" : ""}` : ""}</summary>
                  <p className="mt-2 text-muted">Avec des pays cochés, une publication doit être dans vos thèmes <em>et</em> rattachée à l&apos;un de ces pays. Les publications pas encore rattachées à un pays sur la carte ne déclenchent alors pas d&apos;alerte.</p>
                  <ul className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-3" data-testid="alerts-countries">
                    {countries.map((c) => (
                      <li key={c.code}>
                        <label className="flex items-center gap-2 text-ink">
                          <input type="checkbox" checked={pays.includes(c.code)} onChange={() => { setPays((p) => flip(p, c.code)); setSaved("idle"); }} value={c.code} />
                          {c.name}
                        </label>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
          {state === "on" && (
            <button type="button" disabled={busy} onClick={savePrefs} data-testid="alerts-save"
              className="mt-4 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-page disabled:opacity-60">
              Enregistrer mes alertes
            </button>
          )}
          {state === "off" && <p className="mt-3 text-sm text-muted">Ce choix s&apos;applique quand vous activez l&apos;interrupteur.</p>}
          {saved === "empty" && <p role="alert" className="mt-2 text-sm font-medium text-ink" data-testid="alerts-error">Cochez au moins un thème, ou choisissez « Toute l&apos;édition ».</p>}
          {saved === "saved" && <p role="status" className="mt-2 text-sm text-muted" data-testid="alerts-saved">Alertes enregistrées pour cet appareil.</p>}
          {saved === "error" && <p role="alert" className="mt-2 text-sm font-medium text-ink">L&apos;enregistrement n&apos;a pas abouti. Réessayez dans un instant.</p>}
        </fieldset>
      )}
      {state === "on" && (
        <p className="mt-2 text-sm">
          <button type="button" disabled={busy} onClick={async () => setTest((await testPush()) ? "sent" : "failed")}
            className="font-medium text-ink underline underline-offset-4 disabled:opacity-60" data-testid="notifications-test">
            M&apos;envoyer une notification d&apos;essai
          </button>
          {test === "sent" && <span role="status" className="ml-2 text-muted">Envoyée : elle arrive dans quelques secondes.</span>}
          {test === "failed" && <span role="status" className="ml-2 text-muted">L&apos;essai n&apos;est pas parti. Réessayez dans une minute.</span>}
        </p>
      )}
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        MUNDI a changé d&apos;adresse : un abonnement pris sur l&apos;ancienne adresse ne suit pas. Pour continuer à être prévenu, activez
        l&apos;interrupteur ici, sur la nouvelle adresse (sur iPhone, depuis la nouvelle icône ajoutée à l&apos;écran d&apos;accueil).
      </p>
      <details className="mt-4 max-w-2xl text-sm text-muted">
        <summary className="cursor-pointer font-medium text-ink">Désactivées, indisponibles ou bloquées : quelle différence ?</summary>
        <dl className="mt-2 space-y-2 leading-relaxed">
          <div><dt className="inline font-semibold text-ink">Désactivées : </dt><dd className="inline">c&apos;est le réglage de départ. Rien ne vous est envoyé tant que vous n&apos;activez pas l&apos;interrupteur.</dd></div>
          <div><dt className="inline font-semibold text-ink">Indisponibles : </dt><dd className="inline">ce navigateur ou cet appareil ne permet pas de les recevoir, ou le service n&apos;est pas encore ouvert. Vous n&apos;y pouvez rien ici.</dd></div>
          <div><dt className="inline font-semibold text-ink">Bloquées : </dt><dd className="inline">vous avez refusé la permission. Seuls les réglages du navigateur ou du téléphone peuvent la rendre.</dd></div>
        </dl>
      </details>
    </div>
  );
}
