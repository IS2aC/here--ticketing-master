"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP } from "@/lib/site";
import { OpenChatButton } from "./chat-widget";

const LINKS: [string, string][] = [
  ["#parcours", "Le parcours"],
  ["#cartes", "Les cartes"],
  ["#evenements", "Événements"],
  ["#faq", "Questions fréquentes"],
  ["/tarifs", "Tarifs"],
  ["/apporteurs-affaires", "Apporteurs d'affaires"],
  ["/inscription", "Créer un compte"],
  ["/connexion", "Se connecter"],
];

export function LandingFooter({ home = true }: { home?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLParagraphElement>(null);

  // Le mot « Here! » monte quand le pied de page arrive à l'écran.
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          word.current?.style.setProperty("--wy", "0%");
          io.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <footer className="lp-footer">
      <div className="lp-footer-inner">
        <div className="lp-footer-top">
          <div>
            <Image src="/brand/logo-negatif.svg" alt="Here! · Ticketing Master" width={150} height={64} />
            <p>
              Here! est le maître de cérémonie de vos événements : cartes d&apos;invitation, envoi et relances sur WhatsApp, accueil au QR
              code. Vous invitez, Here! s&apos;occupe du reste.
            </p>
          </div>
          <div className="lp-footer-contact">
            <p className="lp-footer-label">Une question ?</p>
            <OpenChatButton className="lp-btn lp-btn--white">Poser une question</OpenChatButton>
            {SUPPORT_WHATSAPP && (
              <a href={`https://wa.me/${SUPPORT_WHATSAPP}`} target="_blank" rel="noopener noreferrer">
                WhatsApp : +{SUPPORT_WHATSAPP}
              </a>
            )}
            {SUPPORT_EMAIL && <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>}
          </div>
          <ul className="lp-footer-links">
            {LINKS.map(([href, label]) => (
              <li key={label}>{href.startsWith("/") ? <Link href={href}>{label}</Link> : <a href={home ? href : `/${href}`}>{label}</a>}</li>
            ))}
          </ul>
        </div>
        <div className="lp-wordmark" ref={box} aria-hidden="true">
          <p ref={word}>
            Here<span>!</span>
          </p>
        </div>
        <div className="lp-footer-bottom">
          <p>© 2026 Here! · Ticketing Master</p>
          <p>Invitations · WhatsApp · Accueil au QR code</p>
        </div>
      </div>
    </footer>
  );
}
