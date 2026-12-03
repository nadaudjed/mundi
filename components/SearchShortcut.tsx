"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useEffect } from "react";
import { Icon } from "./Icon";

const FOCUS_FLAG = "mundi:focus-search";

/** Après un raccourci depuis une autre page, Explorer place le curseur dans le champ de recherche. */
export function consumeSearchFocus(): boolean {
  try {
    const v = sessionStorage.getItem(FOCUS_FLAG);
    if (v) sessionStorage.removeItem(FOCUS_FLAG);
    return v === "1";
  } catch {
    return false;
  }
}

/**
 * Met le champ de recherche d'Explorer en évidence et lui donne le curseur (#146).
 * Renvoie false si le champ n'est pas dans la page (il faut alors ouvrir Explorer).
 * Appelé pendant un geste (clic, touche), le focus ouvre aussi le clavier sur téléphone.
 */
export function focusSearchField(): boolean {
  const field = document.getElementById("search");
  if (!(field instanceof HTMLInputElement)) return false;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  field.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  field.focus({ preventScroll: true });
  field.select();
  const box = field.closest("[data-search-box]");
  if (box instanceof HTMLElement) {
    box.removeAttribute("data-highlight");
    void box.offsetWidth; // relance l'effet si la loupe est touchée deux fois
    box.setAttribute("data-highlight", "1");
    window.setTimeout(() => box.removeAttribute("data-highlight"), 1600);
  }
  return true;
}

/** Demande à Explorer de mettre la recherche en évidence à son ouverture. */
export function requestSearchFocus() {
  try {
    sessionStorage.setItem(FOCUS_FLAG, "1");
  } catch {
    /* sans stockage, on ouvre simplement Explorer */
  }
}

function isTyping(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
}

/**
 * Ouvre la recherche au clavier : « / », Ctrl+K, ou Cmd+K sur Mac.
 * Sur Explorer, le champ reçoit le curseur ; ailleurs, on y va.
 */
export function SearchShortcut() {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const combo = (e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey) && !e.altKey;
      const slash = e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(e.target);
      if (!combo && !slash) return;
      e.preventDefault();
      if (focusSearchField()) return;
      requestSearchFocus();
      router.push("/explorer/");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, pathname]);
  return null;
}

/**
 * Loupe de l'en-tête : un vrai lien vers Explorer (fonctionne sans JavaScript, clic milieu, etc.),
 * qui met le champ en évidence et lui donne le curseur à l'arrivée, ou tout de suite si Explorer
 * est déjà ouvert (avant #146, la loupe ne faisait alors rien).
 */
export function SearchButton({ className }: { className?: string }) {
  return (
    <Link
      href="/explorer/"
      aria-label="Rechercher (raccourci : / ou Ctrl+K)"
      data-testid="header-search"
      className={className}
      onClick={(e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (focusSearchField()) {
          e.preventDefault();
          return;
        }
        requestSearchFocus();
      }}
    >
      <Icon name="search" className="size-5" />
    </Link>
  );
}
