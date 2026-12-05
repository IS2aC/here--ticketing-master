"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";

const LINKS = [
  { href: "#parcours", label: "Le parcours" },
  { href: "#cartes", label: "Les cartes" },
  { href: "#evenements", label: "Événements" },
  { href: "/tarifs", label: "Tarifs" },
  { href: "/apporteurs-affaires", label: "Apporteurs d'affaires" },
];

function Burger() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M4 8h16M4 16h16" />
    </svg>
  );
}

function Close() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

/** En-tête de la landing. Sur une autre page (`home` faux), les ancres renvoient vers les sections de l'accueil. */
export function LandingHeader({ home = true }: { home?: boolean }) {
  const at = (href: string) => (href.startsWith("#") && !home ? `/${href}` : href);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    if (window.__lenis) {
      if (open) window.__lenis.stop();
      else window.__lenis.start();
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => setOpen(false);

  return (
    <>
      <header className="lp-header">
        <nav className="lp-nav" aria-label="Principale">
          <div className="lp-nav-left">
            <a className="lp-logo-box" href={at("#top")} aria-label={home ? "Here!, retour en haut" : "Here!, accueil"}>
              <Image src="/brand/logo-horizontal.svg" alt="Here!" width={88} height={30} preload />
            </a>
            <ul className="lp-nav-links">
              {LINKS.map((l) => (
                <li key={l.href}>{l.href.startsWith("/") ? <Link href={l.href}>{l.label}</Link> : <a href={at(l.href)}>{l.label}</a>}</li>
              ))}
            </ul>
          </div>
          <div className="lp-nav-right">
            <Link className="lp-nav-login" href="/connexion">
              Se connecter
            </Link>
            <a className="lp-btn lp-btn--ink lp-btn--arrow lp-cta-start" href={home ? "#compte" : "/inscription"} data-umami-event="cta-header">
              Créer mon compte
              <span className="lp-arrow-dot">
                <Icon name="fleche-droite" width={18} height={18} />
              </span>
            </a>
            <button
              type="button"
              className="lp-menu-btn"
              aria-expanded={open}
              aria-controls="lp-mobile-menu"
              aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
              onClick={() => setOpen((o) => !o)}
            >
              {open ? <Close /> : <Burger />}
            </button>
          </div>
        </nav>
      </header>
      <div id="lp-mobile-menu" className={`lp-mobile-menu${open ? " open" : ""}`} role="dialog" aria-modal="true" aria-label="Menu" inert={!open}>
        <nav aria-label="Menu mobile">
          {LINKS.map((l) =>
            l.href.startsWith("/") ? (
              <Link key={l.href} href={l.href} onClick={close}>
                {l.label}
              </Link>
            ) : (
              <a key={l.href} href={at(l.href)} onClick={close}>
                {l.label}
              </a>
            ),
          )}
        </nav>
        <div className="lp-mm-bottom">
          <Link className="lp-btn lp-btn--ghost" href="/connexion" onClick={close}>
            Se connecter
          </Link>
          <a className="lp-btn lp-btn--red lp-btn--arrow" href={home ? "#compte" : "/inscription"} onClick={close} data-umami-event="cta-menu-mobile">
            Créer mon compte
            <span className="lp-arrow-dot">
              <Icon name="fleche-droite" width={18} height={18} />
            </span>
          </a>
        </div>
      </div>
    </>
  );
}
