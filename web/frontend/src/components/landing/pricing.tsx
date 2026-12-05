"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import {
  APPELS,
  GRATUIT,
  MATRICE,
  OFFRES_PARTICULIERS,
  OFFRES_PROS,
  TOUTES,
  fcfa,
  type Offre,
} from "@/lib/offres";

function Carte({ offre }: { offre: Offre }) {
  return (
    <article
      className={`lp-offer${offre.enAvant ? " lp-offer--top" : ""}`}
      aria-labelledby={`lp-offer-${offre.id}`}
    >
      <div className="lp-offer-head">
        <h3 id={`lp-offer-${offre.id}`}>{offre.nom}</h3>
        {offre.enAvant && (
          <span className="lp-offer-badge">{offre.enAvant}</span>
        )}
      </div>
      <p className="lp-offer-for">{offre.pour}</p>
      <p className="lp-offer-price">
        <b>{offre.prix === 0 ? "0 FCFA" : fcfa(offre.prix)}</b>
        {offre.periode && <span>{offre.periode}</span>}
      </p>
      <ul>
        {offre.points.map((p) => (
          <li key={p}>
            <Icon name="valide" width={16} height={16} />
            {p}
          </li>
        ))}
      </ul>
      <a
        className={`lp-btn ${offre.enAvant ? "lp-btn--red" : "lp-btn--ghost"} lp-offer-cta`}
        href="#compte"
        data-umami-event={`offre-${offre.id}`}
      >
        {offre.prix === 0 ? "Commencer gratuitement" : `Choisir ${offre.nom}`}
      </a>
    </article>
  );
}

function Valeur({ v }: { v: string | boolean }) {
  if (v === true)
    return (
      <>
        <Icon name="valide" width={18} height={18} className="lp-cmp-yes" />
        <span className="lp-sr">Inclus</span>
      </>
    );
  if (v === false)
    return (
      <>
        <span className="lp-cmp-no" aria-hidden="true">
          —
        </span>
        <span className="lp-sr">Non inclus</span>
      </>
    );
  return <>{v}</>;
}

/** Colonne de la première offre professionnelle : un trait la sépare des offres particuliers. */
const PREMIER_PRO = 1 + OFFRES_PARTICULIERS.length;

/** Section « Tarifs » de l'accueil : interrupteur particuliers / professionnels, et le comparatif complet dans une fenêtre (l'option relance par appel y figure). */
export function Pricing() {
  const [pro, setPro] = useState(false);
  const details = useRef<HTMLDialogElement>(null);
  const offres = [GRATUIT, ...(pro ? OFFRES_PROS : OFFRES_PARTICULIERS)];

  const open = () => {
    details.current?.showModal();
    window.__lenis?.stop();
  };
  const close = () => details.current?.close();

  return (
    <section
      id="tarifs"
      className="lp-pricing"
      aria-labelledby="lp-pricing-title"
    >
      <span className="lp-chip lp-chip--red">Tarifs · prix de lancement</span>
      <h2 id="lp-pricing-title">
        « Ne payez plus pour des invités <span>qui ne viennent pas.</span> »
      </h2>
      <p className="lp-pricing-sub">
        Les particuliers paient par événement, sans abonnement. Les
        professionnels choisissent un abonnement au mois. L&apos;offre gratuite
        reste toujours là pour commencer.
      </p>

      <div className="lp-pricing-bar">
        <div className="lp-switch">
          <button
            type="button"
            className={pro ? "" : "on"}
            onClick={() => setPro(false)}
            aria-hidden="true"
            tabIndex={-1}
          >
            Particuliers
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={pro}
            aria-label="Offres professionnelles"
            className={`lp-switch-track${pro ? " pro" : ""}`}
            onClick={() => setPro((p) => !p)}
          >
            <span className="lp-switch-knob" />
          </button>
          <button
            type="button"
            className={pro ? "on" : ""}
            onClick={() => setPro(true)}
            aria-hidden="true"
            tabIndex={-1}
          >
            Professionnels
          </button>
        </div>
        <button
          type="button"
          className="lp-btn lp-btn--ink lp-pricing-details"
          onClick={open}
          aria-haspopup="dialog"
        >
          Détails des offres
        </button>
      </div>

      <div className="lp-offers" key={pro ? "pro" : "part"} aria-live="polite">
        {offres.map((o) => (
          <Carte key={o.id} offre={o} />
        ))}
      </div>

      <p className="lp-pricing-option">
        En option sur toutes les offres :{" "}
        <b>relance par appel, {fcfa(APPELS.prixParInvite)} par invité appelé</b>
        . Seuls les invités qui n&apos;ont pas répondu sont appelés.
      </p>

      <dialog
        ref={details}
        className="lp-cmp"
        aria-labelledby="lp-cmp-title"
        onClose={() => window.__lenis?.start()}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        data-lenis-prevent
      >
        <div className="lp-cmp-inner">
          <div className="lp-cmp-head">
            <h3 id="lp-cmp-title">Comparer les offres</h3>
            <button
              type="button"
              className="lp-cmp-close"
              onClick={close}
              aria-label="Fermer"
            >
              <Icon name="decline" width={20} height={20} />
            </button>
          </div>
          <div className="lp-cmp-table">
            <table>
              <colgroup>
                <col className="lp-cmp-c1" />
                {TOUTES.map((o) => (
                  <col key={o.id} />
                ))}
              </colgroup>
              <thead>
                <tr className="lp-cmp-groups">
                  <td />
                  <th scope="colgroup" colSpan={1 + OFFRES_PARTICULIERS.length}>
                    Particuliers <span>· par événement</span>
                  </th>
                  <th
                    scope="colgroup"
                    colSpan={OFFRES_PROS.length}
                    className="lp-cmp-pro"
                  >
                    Professionnels <span>· par mois</span>
                  </th>
                </tr>
                <tr>
                  <th scope="col">
                    <span className="lp-sr">Service</span>
                  </th>
                  {TOUTES.map((o, i) => (
                    <th
                      key={o.id}
                      scope="col"
                      className={i === PREMIER_PRO ? "lp-cmp-pro" : undefined}
                    >
                      {o.nom}
                      <small>
                        {o.prix === 0 ? "0 FCFA" : fcfa(o.prix)}
                        {o.periode && (
                          <em>
                            {o.periode === "par mois"
                              ? " / mois"
                              : " / événement"}
                          </em>
                        )}
                      </small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MATRICE.map((r) => (
                  <tr key={r.ligne}>
                    <th scope="row">{r.ligne}</th>
                    {r.valeurs.map((v, i) => (
                      <td
                        key={TOUTES[i].id}
                        className={i === PREMIER_PRO ? "lp-cmp-pro" : undefined}
                      >
                        <Valeur v={v} />
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="lp-cmp-option">
                  <th scope="row">
                    {APPELS.nom} <span>en option</span>
                  </th>
                  <td colSpan={TOUTES.length}>
                    <b>{fcfa(APPELS.prixParInvite)} par invité appelé</b> ·{" "}
                    {APPELS.detail}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="lp-cmp-note">* Au-delà de 500 invités : sur devis.</p>
        </div>
      </dialog>
    </section>
  );
}
