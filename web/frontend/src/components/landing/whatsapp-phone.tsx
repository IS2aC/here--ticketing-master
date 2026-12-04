"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

// Téléphone animé de la landing : la conversation WhatsApp d'un invité avec « Here! Invitations ».
// La carte arrive, une semaine passe, Here! relance, l'invité répond, la réponse est enregistrée. Puis on recommence.
// Interface de messagerie générique (pas celle de WhatsApp), comme le veut la charte.

// Moment où chaque élément apparaît (ms depuis le début de la boucle).
const TIMELINE = [
  400, // 1. date « Mercredi 26 mai »
  1100, // 2. la carte d'invitation
  2300, // 3. « 7 jours plus tard »
  2900, // 4. Here! écrit…
  4300, // 5. la relance
  6000, // 6. l'invité écrit…
  7200, // 7. la réponse de l'invité
  8300, // 8. réponse enregistrée
];
const LOOP_MS = 13500;

function Ticks({ read }: { read: boolean }) {
  return (
    <svg viewBox="0 0 18 11" width="16" height="10" aria-hidden="true" className={`lp-ticks${read ? " read" : ""}`}>
      <path d="M1 5.5l3.2 3.2L11 1.5M7 8.7l.2.2L14.5 1.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Typing() {
  return (
    <span className="lp-typing" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

export function WhatsAppPhone() {
  const [step, setStep] = useState(0);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timers: number[] = [];
    let loop = 0;
    const play = () => {
      if (still) {
        setStep(TIMELINE.length); // animations réduites : toute la conversation d'un coup
        return;
      }
      timers.forEach(clearTimeout);
      setStep(0);
      timers = TIMELINE.map((t, i) => window.setTimeout(() => setStep(i + 1), t));
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          play();
          if (!still) loop = window.setInterval(play, LOOP_MS);
        } else {
          window.clearInterval(loop);
          timers.forEach(clearTimeout);
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearInterval(loop);
      timers.forEach(clearTimeout);
    };
  }, []);

  const on = (n: number) => (step >= n ? " on" : "");

  return (
    <div className="lp-phone-wrap" ref={root} role="img" aria-label="Exemple : une invitée reçoit sa carte sur WhatsApp, Here! la relance une semaine plus tard, elle confirme sa présence pour 2 personnes.">
      {/* Étiquettes qui flottent autour du téléphone */}
      <span className={`lp-float lp-float--a${on(5)}`} aria-hidden="true">
        <b>Relance 1</b> 70 invités sans réponse
      </span>
      <span className={`lp-float lp-float--b${on(8)}`} aria-hidden="true">
        <b>+1 confirmée</b> 255 réponses sur 324
      </span>

      <div className="lp-phone" aria-hidden="true">
        <div className="lp-phone-screen">
          <div className="lp-phone-status">
            <span>10:04</span>
            <span className="lp-island" />
            <span className="lp-status-icons">
              <i />
              <i />
              <b />
            </span>
          </div>
          <div className="lp-wa-head">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
            <span className="lp-wa-avatar">
              <Image src="/brand/symbole.svg" alt="" width={36} height={36} />
            </span>
            <span className="lp-wa-name">
              <b>
                Here! Invitations
                <svg viewBox="0 0 16 16" width="14" height="14">
                  <circle cx="8" cy="8" r="8" fill="currentColor" />
                  <path d="M4.6 8.2l2.2 2.2 4.6-4.8" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </b>
              <small>{step >= 4 && step < 5 ? "écrit…" : "Compte professionnel"}</small>
            </span>
          </div>

          <div className="lp-wa-body">
            <div className="lp-wa-feed">
              <span className={`lp-wa-day${on(1)}`}>Mercredi 26 mai</span>

              <div className={`lp-wa-msg lp-wa-in lp-wa-cardmsg${on(2)}`}>
                <div className="lp-wa-card">
                  <Image
                    src="/images/billets/dot-aicha-yao-billet.webp"
                    alt="Carte de la dot d'Aïcha et Yao, au nom de Camille N'Guessan, avec son QR code"
                    width={720}
                    height={900}
                    sizes="240px"
                  />
                </div>
                <p>
                  <b>Aïcha &amp; Yao</b> ont la joie de vous inviter à leur dot, le samedi 26 juin à 11 h.
                </p>
                <p className="lp-wa-link">here.ci/i/k7Q2m…</p>
                <time>10:02</time>
              </div>

              <span className={`lp-wa-day${on(3)}`}>7 jours plus tard</span>

              {step === 4 ? (
                <div className="lp-wa-msg lp-wa-in on lp-wa-typingmsg">
                  <Typing />
                </div>
              ) : null}

              <div className={`lp-wa-msg lp-wa-in lp-wa-relance${on(5)}`}>
                <span className="lp-wa-tag">Relance</span>
                <p>
                  Bonjour Camille, Aïcha &amp; Yao attendent votre réponse pour leur dot du 26 juin.
                </p>
                <p>Merci de confirmer avant le 19 juin :</p>
                <p className="lp-wa-link">here.ci/i/k7Q2m…</p>
                <small className="lp-wa-trust">Envoyé par Here! au nom d&apos;Aïcha &amp; Yao</small>
                <time>10:00</time>
              </div>

              {step === 6 ? (
                <div className="lp-wa-msg lp-wa-out on lp-wa-typingmsg">
                  <Typing />
                </div>
              ) : null}

              <div className={`lp-wa-msg lp-wa-out${on(7)}`}>
                <p>Oui, nous serons 2. Merci !</p>
                <time>
                  10:04 <Ticks read={step >= 8} />
                </time>
              </div>

              <span className={`lp-wa-done${on(8)}`}>
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12.5l4.2 4.2L19 7" />
                </svg>
                Réponse enregistrée · 2 personnes
              </span>
            </div>
          </div>

          <div className="lp-wa-input">
            <span>Message</span>
            <i />
          </div>
        </div>
      </div>
    </div>
  );
}
