import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Analytics } from "@/components/analytics/analytics";
import { Icon } from "@/components/icons";
import { ChatWidget, OpenChatButton } from "@/components/landing/chat-widget";
import { LandingFooter } from "@/components/landing/footer";
import { LandingHeader } from "@/components/landing/header";
import { SmoothScroll } from "@/components/landing/smooth-scroll";
import { MATRICE, OFFRES_PARTICULIERS, OFFRES_PROS, OPTIONS, fcfa, type Offre } from "@/lib/offres";
import "../landing.css";

const TITLE = "Tarifs · Here!";
const DESCRIPTION =
  "Gratuit pour découvrir, puis 25 000 ou 50 000 FCFA par événement, sans abonnement. Abonnements mensuels pour les professionnels. Relances par appel et agents d'accueil en option.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/tarifs" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/tarifs", siteName: "Here!", locale: "fr_FR", type: "website" },
};

const NOMS = [...OFFRES_PARTICULIERS, ...OFFRES_PROS].map((o) => o.nom);

function Carte({ offre }: { offre: Offre }) {
  return (
    <article className={`tf-offer${offre.enAvant ? " tf-offer--top" : ""}`} aria-labelledby={`tf-${offre.id}`}>
      {offre.enAvant && <span className="tf-badge">{offre.enAvant}</span>}
      <h3 id={`tf-${offre.id}`}>{offre.nom}</h3>
      <p className="tf-for">{offre.pour}</p>
      <p className="tf-price">
        <b>{offre.prix === 0 ? "0 FCFA" : fcfa(offre.prix)}</b>
        {offre.periode && <span>{offre.periode}</span>}
      </p>
      <Link
        className={`lp-btn ${offre.enAvant ? "lp-btn--red" : "lp-btn--ink"} tf-cta`}
        href="/inscription"
        data-umami-event={`tarifs-${offre.id}`}
      >
        {offre.prix === 0 ? "Commencer gratuitement" : `Choisir ${offre.nom}`}
      </Link>
      <ul>
        {offre.points.map((p) => (
          <li key={p}>
            <Icon name="valide" width={16} height={16} />
            {p}
          </li>
        ))}
      </ul>
    </article>
  );
}

function Valeur({ v }: { v: string | boolean }) {
  if (v === true)
    return (
      <>
        <Icon name="valide" width={18} height={18} className="tf-yes" />
        <span className="sr-only">Inclus</span>
      </>
    );
  if (v === false)
    return (
      <>
        <span className="tf-no" aria-hidden="true">—</span>
        <span className="sr-only">Non inclus</span>
      </>
    );
  return <>{v}</>;
}

export default function Tarifs() {
  return (
    <div className="lp" id="top">
      <LandingHeader home={false} />
      <main id="contenu" className="tf">
        <section className="tf-hero" aria-labelledby="tf-title">
          <span className="lp-chip lp-chip--red">Tarifs · prix de lancement</span>
          <h1 id="tf-title">
            Ne payez plus pour des invités <span className="tf-red">qui ne viennent pas.</span>
          </h1>
          <p>
            Here! remplace vos cartons d&apos;invitation : comptez 150 000 à 300 000 FCFA de cartons papier pour 300 invités. Les particuliers
            paient par événement, sans abonnement. Les professionnels choisissent un abonnement mensuel.
          </p>
        </section>

        <section className="tf-group" aria-labelledby="tf-part">
          <h2 id="tf-part">Particuliers</h2>
          <p className="tf-group-sub">Mariage, dot, anniversaire, baptême… Vous payez une fois pour l&apos;événement.</p>
          <div className="tf-grid tf-grid--3">
            {OFFRES_PARTICULIERS.map((o) => (
              <Carte key={o.id} offre={o} />
            ))}
          </div>
        </section>

        <section className="tf-group" aria-labelledby="tf-pros">
          <h2 id="tf-pros">Professionnels</h2>
          <p className="tf-group-sub">Wedding planners, organisateurs, agences : un abonnement au mois pour tous vos événements.</p>
          <div className="tf-grid tf-grid--2">
            {OFFRES_PROS.map((o) => (
              <Carte key={o.id} offre={o} />
            ))}
          </div>
        </section>

        <section className="tf-compare" aria-labelledby="tf-compare-title">
          <h2 id="tf-compare-title">Comparer les offres</h2>
          <div className="tf-table-wrap" tabIndex={0} role="region" aria-label="Tableau comparatif, défilable">
            <table>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Fonctionnalité</span>
                  </th>
                  {NOMS.map((n) => (
                    <th key={n} scope="col">
                      {n}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MATRICE.map((r) => (
                  <tr key={r.ligne}>
                    <th scope="row">{r.ligne}</th>
                    {r.valeurs.map((v, i) => (
                      <td key={NOMS[i]}>
                        <Valeur v={v} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="tf-options" aria-labelledby="tf-options-title">
          <h2 id="tf-options-title">Services en option</h2>
          <p className="tf-group-sub">
            À ajouter à n&apos;importe quelle offre. -15 % avec Premium et Pro Starter, -20 % avec Pro.
          </p>
          <div className="tf-grid tf-grid--4">
            {OPTIONS.map((o) => (
              <article key={o.nom} className="tf-option">
                <h3>{o.nom}</h3>
                <p className="tf-option-price">{o.prix}</p>
                <p>{o.detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="tf-end" aria-labelledby="tf-end-title">
          <h2 id="tf-end-title">Commencez gratuitement.</h2>
          <p>Un premier événement jusqu&apos;à 50 invités, sans payer. Vous passez à une offre payante quand vous en avez besoin.</p>
          <div className="tf-end-actions">
            <Link className="lp-btn lp-btn--red" href="/inscription" data-umami-event="tarifs-fin">
              Créer mon compte
            </Link>
            <OpenChatButton className="lp-btn lp-btn--white">Poser une question</OpenChatButton>
          </div>
        </section>
      </main>
      <LandingFooter home={false} />
      <ChatWidget />
      <Suspense fallback={null}>
        <Analytics />
      </Suspense>
      <SmoothScroll />
    </div>
  );
}
