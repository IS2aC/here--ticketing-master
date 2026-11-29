import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { Icon, type IconName } from "@/components/icons";
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { AuthPanel } from "@/components/landing/auth-panel";
import { ChatWidget } from "@/components/landing/chat-widget";
import { LandingFooter } from "@/components/landing/footer";
import { LandingHeader } from "@/components/landing/header";
import { InvitationCard } from "@/components/landing/invitation-card";
import { LandingEffects } from "@/components/landing/landing-effects";
import { Particles } from "@/components/landing/particles";
import { SmoothScroll } from "@/components/landing/smooth-scroll";
import "./landing.css";

// Page publique de présentation (visiteur non connecté ; un organisateur connecté va au tableau de bord, voir src/proxy.ts).

export const metadata: Metadata = {
  title: "Here! · Vous invitez, Here! s'occupe du reste",
  description:
    "Cartes d'invitation personnalisées avec QR code, envoi et relances sur WhatsApp, accueil des invités au QR code. Pour vos mariages, dots, anniversaires, séminaires et funérailles.",
};

const HERO = "Vous invitez. Here! s'occupe du reste.";

/** Titre de l'accueil : les lettres montent l'une après l'autre au chargement. */
function Letters({ text }: { text: string }) {
  let i = 0;
  return text.split(" ").map((w, k, all) => (
    <span key={k} aria-hidden="true">
      <span className={`wd${w === "reste." || w === "du" ? " red" : ""}`}>
        {[...w].map((c) => (
          <span key={i} className="ch" style={{ "--i": i++ } as React.CSSProperties}>
            {c}
          </span>
        ))}
      </span>
      {k < all.length - 1 ? " " : ""}
    </span>
  ));
}

function Words({ text }: { text: string }) {
  return text.split(/(\s+)/).map((w, i) =>
    w.trim() ? (
      <span key={i} className="w">
        {w}
      </span>
    ) : (
      w
    ),
  );
}

// Les étapes autour de Here! (dans l'ordre du parcours).
const HUB: { icon: IconName; label: string }[] = [
  { icon: "importer", label: "Liste Excel" },
  { icon: "invitation", label: "Cartes" },
  { icon: "message", label: "WhatsApp" },
  { icon: "relance", label: "Relances" },
  { icon: "telephone", label: "Appels" },
  { icon: "statistiques", label: "Réponses" },
  { icon: "qr-code", label: "QR code" },
  { icon: "scanner", label: "Accueil" },
];

type Flow = {
  tab: string;
  inIcon: IconName;
  inTitle: string;
  inBody: string;
  steps: string[];
  outIcon: IconName;
  outTitle: string;
  outBody: string;
};

const FLOWS: Flow[] = [
  {
    tab: "L'invitation",
    inIcon: "importer",
    inTitle: "Votre fichier Excel",
    inBody: "324 invités, dont 4 numéros incomplets",
    steps: ["Signale les numéros à corriger", "Prépare une carte nominative par invité", "Envoie chaque carte sur WhatsApp, à votre nom"],
    outIcon: "invitation",
    outTitle: "324 invitations envoyées",
    outBody: "Chaque invité a sa carte, son nom et son QR code.",
  },
  {
    tab: "La relance",
    inIcon: "horloge",
    inTitle: "7 jours avant",
    inBody: "70 invités n'ont pas encore répondu",
    steps: ["Relance uniquement ceux sans réponse", "Enregistre chaque réponse en direct", "Prévoit un appel pour les derniers"],
    outIcon: "valide",
    outTitle: "48 nouvelles réponses",
    outBody: "Votre tableau de bord est à jour, sans un seul appel de votre part.",
  },
  {
    tab: "Le jour J",
    inIcon: "qr-code",
    inTitle: "Samedi, 15 h",
    inBody: "M. et Mme Konan présentent leur carte",
    steps: ["Scanne le QR code à l'entrée", "Vérifie l'invitation et le nombre de places", "Note l'arrivée en direct"],
    outIcon: "valide",
    outTitle: "Invités attendus",
    outBody: "2 personnes entrent · Table 12",
  },
];

const MARQUEE = ["Mariage", "Dot", "Baptême", "Anniversaire", "Brunch", "Retrouvailles", "Séminaire", "Concert privé", "Festival", "Funérailles"];

function Marquee({ outline = false, reverse = false }: { outline?: boolean; reverse?: boolean }) {
  return (
    <div className={`lp-mq-row${outline ? " lp-mq-row--outline" : ""}${reverse ? " lp-mq-row--rev" : ""}`} aria-hidden="true">
      <div className="lp-mq-track">
        {[0, 1].map((k) => MARQUEE.map((t, i) => <span className="lp-mq-item" key={`${k}-${i}`}>{t}</span>))}
      </div>
    </div>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="lp-way-list">
      {items.map((t) => (
        <li key={t}>
          <a href="#compte">
            <span>{t}</span>
            <span aria-hidden="true">↗</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function ArrowDot() {
  return (
    <span className="lp-arrow-dot">
      <Icon name="fleche-droite" width={18} height={18} />
    </span>
  );
}

export default function Landing({ searchParams }: PageProps<"/">) {
  return (
    <div className="lp" id="top">
      <a className="lp-skip" href="#contenu">
        Aller au contenu
      </a>
      <LandingHeader />

      <main id="contenu">
        {/* ===== Accueil ===== */}
        <div className="lp-hero-pin">
          <section className="lp-hero-stage" aria-labelledby="lp-hero-title">
            <div className="lp-hero-grid">
              <div className="lp-hero-card">
                <span className="lp-chip lp-chip--red">Invitations · WhatsApp · Accueil</span>
                <h1 id="lp-hero-title" aria-label={HERO}>
                  <Letters text={HERO} />
                </h1>
                <p className="lp-lede">
                  Cartes d&apos;invitation à votre image, envoyées sur WhatsApp avec un QR code personnel. Here! relance les invités qui
                  n&apos;ont pas répondu et vous accueillez chacun d&apos;eux à l&apos;entrée.
                </p>
                <div className="lp-hero-actions">
                  <a className="lp-btn lp-btn--red lp-btn--lg lp-btn--arrow" href="#compte">
                    Créer mon événement <ArrowDot />
                  </a>
                  <a className="lp-btn lp-btn--ghost lp-btn--lg" href="#parcours">
                    Voir le parcours
                  </a>
                </div>
              </div>
            </div>
            <div className="lp-hero-panel">
              <Particles />
              <span className="lp-slash" aria-hidden="true" />
              <p className="lp-hero-panel-text">
                Organisez votre cérémonie.
                <br />
                <span>Les relances, on s&apos;en charge.</span>
              </p>
              <div className="lp-example" aria-label="Exemple : suivi d'un mariage dans Here!">
                <p className="lp-example-head">
                  <span>Mariage · Aya &amp; Koffi</span>
                  <span className="live">en direct</span>
                </p>
                <ol className="lp-example-list">
                  <li>
                    <span className="ico">
                      <Icon name="importer" width={16} height={16} />
                    </span>
                    <span className="txt">
                      <b>Liste importée</b>
                      <span>324 invités, 4 numéros corrigés</span>
                    </span>
                    <span className="ok" aria-label="Fait">
                      ✓
                    </span>
                  </li>
                  <li>
                    <span className="ico">
                      <Icon name="invitation" width={16} height={16} />
                    </span>
                    <span className="txt">
                      <b>Cartes prêtes</b>
                      <span>Une carte nominative par invité</span>
                    </span>
                    <span className="ok" aria-label="Fait">
                      ✓
                    </span>
                  </li>
                  <li>
                    <span className="ico">
                      <Icon name="message" width={16} height={16} />
                    </span>
                    <span className="txt">
                      <b>Invitations envoyées</b>
                      <span>324 sur WhatsApp, 254 réponses</span>
                    </span>
                    <span className="ok" aria-label="Fait">
                      ✓
                    </span>
                  </li>
                  <li className="active">
                    <span className="ico">
                      <Icon name="relance" width={16} height={16} />
                    </span>
                    <span className="txt">
                      <b>Relance 1</b>
                      <span>70 invités sans réponse</span>
                    </span>
                    <span className="spin" aria-label="En cours" />
                  </li>
                </ol>
              </div>
            </div>
          </section>
        </div>

        {/* ===== La plateforme ===== */}
        <div className="lp-hub-pin">
          <section className="lp-hub-stage" aria-labelledby="lp-hub-title">
            <div className="lp-hub-text">
              <span className="lp-chip lp-chip--ink">Une seule plateforme</span>
              <h2 id="lp-hub-title">Du fichier Excel à l&apos;entrée de la salle.</h2>
              <p>
                Votre liste, vos cartes, l&apos;envoi, les relances et l&apos;accueil au même endroit. Vos invités, eux, n&apos;installent
                rien.
              </p>
            </div>
            <div className="lp-hub">
              <svg className="lp-hub-lines" viewBox="0 0 640 640" aria-hidden="true">
                <circle cx="320" cy="320" r="256" fill="none" stroke="#E2E2E2" strokeWidth="1.5" strokeDasharray="6 8" />
                {HUB.map((h, i) => {
                  const a = -Math.PI / 2 + (i * Math.PI) / 4;
                  return (
                    <line
                      key={h.label}
                      x1="320"
                      y1="320"
                      x2={(320 + 256 * Math.cos(a)).toFixed(1)}
                      y2={(320 + 256 * Math.sin(a)).toFixed(1)}
                      stroke="#C9C9C9"
                      strokeWidth="1.5"
                    />
                  );
                })}
                {[0, 2, 5, 6].map((i, n) => {
                  const a = -Math.PI / 2 + (i * Math.PI) / 4;
                  const x = (320 + 256 * Math.cos(a)).toFixed(1);
                  const y = (320 + 256 * Math.sin(a)).toFixed(1);
                  return (
                    <circle key={i} r="5" fill={n % 2 ? "#0B0B0B" : "#E10600"}>
                      <animateMotion dur={`${3 + n * 0.7}s`} repeatCount="indefinite" path={`M${x},${y} L320,320`} />
                    </circle>
                  );
                })}
              </svg>
              <div className="lp-hub-center">
                <Image src="/brand/symbole.svg" alt="Here!" width={96} height={96} />
              </div>
              {HUB.map((h, i) => {
                const a = -Math.PI / 2 + (i * Math.PI) / 4;
                return (
                  <span
                    key={h.label}
                    className="lp-hub-tile"
                    style={{ left: `${(50 + 40 * Math.cos(a)).toFixed(2)}%`, top: `${(50 + 40 * Math.sin(a)).toFixed(2)}%` }}
                  >
                    <Icon name={h.icon} width={30} height={30} />
                    <small>{h.label}</small>
                  </span>
                );
              })}
            </div>
          </section>
        </div>

        {/* ===== Trois choses que Here! fait pour vous ===== */}
        <section id="services" className="lp-ways" aria-labelledby="lp-ways-title">
          <div className="lp-ways-head">
            <h2 id="lp-ways-title">Trois choses que Here! fait pour vous.</h2>
            <span className="lp-chip lp-chip--white">Ce que vous obtenez</span>
          </div>
          <div className="lp-stack">
            <article className="lp-way lp-way--white">
              <div>
                <h3>Des cartes à votre image</h3>
                <p className="lp-way-desc">
                  Un modèle pour chaque cérémonie, vos couleurs, vos photos. Chaque invité reçoit sa propre carte, avec son nom et son QR code.
                </p>
                <List items={["Modèles par type d'événement", "Éditeur de cartes et IA", "Nom et QR code sur chaque carte"]} />
              </div>
              <div className="lp-way-vis">
                <InvitationCard model="ceremonie" />
              </div>
            </article>
            <article className="lp-way lp-way--ink">
              <div>
                <h3>Envoi et relances sur WhatsApp</h3>
                <p className="lp-way-desc">
                  Les cartes partent au nom de l&apos;hôte. Ceux qui n&apos;ont pas répondu sont relancés aux dates prévues, les autres ne sont
                  plus dérangés.
                </p>
                <List items={["Envoi au nom de l'hôte", "Relances automatiques", "Réponses suivies en direct"]} />
              </div>
              <div className="lp-chat-vis" aria-hidden="true">
                <span className="lp-bubble lp-bubble--card">
                  <i />
                  Aya &amp; Koffi ont la joie de vous inviter à leur mariage. Votre invitation : here.ci/i/…
                </span>
                <span className="lp-bubble lp-bubble--me">Oui, nous serons là ! On sera 2.</span>
                <span className="lp-bubble lp-bubble--sys">
                  <Icon name="valide" width={16} height={16} /> Réponse enregistrée · 2 personnes
                </span>
              </div>
            </article>
            <article className="lp-way lp-way--red">
              <div>
                <h3>Accueil au QR code</h3>
                <p className="lp-way-desc">
                  Le jour J, vos agents scannent les cartes avec un téléphone. En une seconde, ils savent qui est attendu et combien de personnes
                  entrent.
                </p>
                <List items={["Scan depuis un téléphone", "Plusieurs personnes par invitation", "Arrivées suivies en direct"]} />
              </div>
              <div className="lp-scan-card">
                <p className="lp-scan-state">
                  <Icon name="valide" width={22} height={22} /> Invité attendu
                </p>
                <p className="lp-scan-name">M. et Mme Konan</p>
                <p className="lp-scan-meta">2 personnes · Table 12 · INV-AK26-0142</p>
                <span className="lp-scan-btn">Accueillir le suivant</span>
              </div>
            </article>
          </div>
        </section>

        {/* ===== Citation ===== */}
        <section className="lp-quote" aria-label="La promesse Here!">
          <p>
            <Words text="Vos invités n'ont rien à installer. Vous n'avez plus à" /> <mark>courir après les réponses</mark>
            <Words text=" : Here! relance, suit et vous tient au courant." />
          </p>
        </section>

        {/* ===== Here! au travail ===== */}
        <div className="lp-flow-pin" id="parcours">
          <section className="lp-flow-stage" aria-labelledby="lp-flow-title">
            <div className="lp-flow-head">
              <div>
                <span className="lp-chip lp-chip--glass">Le parcours</span>
                <h2 id="lp-flow-title">De l&apos;envoi des cartes à l&apos;entrée de vos invités.</h2>
              </div>
              <div className="lp-flow-tabs" role="group" aria-label="Choisir une étape">
                {FLOWS.map((f, i) => (
                  <button key={f.tab} type="button" aria-pressed={i === 0}>
                    {f.tab}
                  </button>
                ))}
              </div>
            </div>
            <div className="lp-flow-track">
              {FLOWS.map((f) => (
                <article className="lp-flow" key={f.tab} aria-label={f.tab}>
                  <div className="lp-flow-in">
                    <p className="lp-flow-title">
                      <i>
                        <Icon name={f.inIcon} width={16} height={16} />
                      </i>
                      {f.inTitle}
                    </p>
                    <p className="lp-flow-body">{f.inBody}</p>
                  </div>
                  <div className="lp-flow-mid">
                    <div className="lp-flow-dot">Here!</div>
                    <ol className="lp-flow-steps">
                      {f.steps.map((s, i) => (
                        <li key={s}>
                          <b>{i + 1}</b>
                          {s}
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div className="lp-flow-out">
                    <p className="lp-flow-title">
                      <i>
                        <Icon name={f.outIcon} width={16} height={16} />
                      </i>
                      {f.outTitle}
                    </p>
                    <p className="lp-flow-body">{f.outBody}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>

        {/* ===== Événements ===== */}
        <section id="evenements" className="lp-events" aria-labelledby="lp-events-title">
          <div className="lp-events-head">
            <div>
              <span className="lp-chip lp-chip--red">Événements</span>
              <h2 id="lp-events-title">Pour toutes vos cérémonies, du brunch au festival.</h2>
            </div>
            <p>Un modèle de carte et des formules adaptés à chaque type d&apos;événement.</p>
          </div>
          <div className="lp-event-grid">
            <article className="lp-event-card">
              <div className="lp-event-media">
                <span className="lp-event-badge">Cérémonie</span>
                <Image src="/images/vitrine/mariage.webp" alt="Réception de mariage en plein air au crépuscule" fill sizes="(min-width: 1024px) 48vw, 100vw" />
              </div>
              <div className="lp-event-body">
                <p className="lp-kicker">Mariages et fiançailles</p>
                <h3>Mariage</h3>
                <p>Une carte élégante pour chaque invité, les réponses des deux familles réunies dans un seul tableau de bord.</p>
                <a className="lp-btn lp-btn--ink lp-btn--arrow" href="#compte">
                  Préparer mon mariage <ArrowDot />
                </a>
              </div>
            </article>
            <article className="lp-event-card">
              <div className="lp-event-media">
                <span className="lp-event-badge">Tradition</span>
                <Image src="/images/vitrine/dot.webp" alt="Cérémonie de dot, couple en tenue traditionnelle entouré des familles" fill sizes="(min-width: 1024px) 48vw, 100vw" />
              </div>
              <div className="lp-event-body">
                <p className="lp-kicker">Dot et coutumes</p>
                <h3>Dot</h3>
                <p>Des cartes aux motifs wax ou kente, le dress code et la couleur du jour, et une seule liste pour les deux familles.</p>
                <a className="lp-btn lp-btn--ink lp-btn--arrow" href="#compte">
                  Préparer ma dot <ArrowDot />
                </a>
              </div>
            </article>
          </div>
          <div className="lp-mini-grid">
            {[
              { src: "anniversaire", kicker: "Soirées", title: "Anniversaires et brunchs", text: "Des cartes festives et des relances qui évitent les « je n'avais pas vu le message ».", alt: "Anniversaire sur un rooftop au crépuscule" },
              { src: "seminaire", kicker: "Entreprises", title: "Séminaires et réunions", text: "Importez la liste des participants : chacun reçoit son invitation nominative, scannée à l'entrée.", alt: "Séminaire dans un auditorium" },
              { src: "concert", kicker: "Scènes privées", title: "Concerts et festivals", text: "Un QR code par invitation, vérifié par vos agents même dans une grande salle.", alt: "Concert, faisceaux de lumière rouge et dorée" },
            ].map((e) => (
              <article className="lp-mini" key={e.src}>
                <div className="lp-mini-media">
                  <Image src={`/images/vitrine/${e.src}.webp`} alt={e.alt} fill sizes="(min-width: 1024px) 32vw, 100vw" />
                </div>
                <span className="lp-kicker">{e.kicker}</span>
                <h3>{e.title}</h3>
                <p>{e.text}</p>
              </article>
            ))}
          </div>
          <div className="lp-hommage">
            <Icon name="hommage" width={26} height={26} />
            <p>
              <b>Funérailles et hommages.</b> Un modèle sobre, sans couleur vive, et des formules consacrées. Les relances restent discrètes.
            </p>
          </div>
        </section>

        {/* ===== Bandeau défilant ===== */}
        <section className="lp-marquee" aria-label="Types d'événements">
          <Marquee />
          <Marquee outline reverse />
        </section>

        {/* ===== Les cartes ===== */}
        <section id="cartes" className="lp-cards" aria-labelledby="lp-cards-title">
          <span className="lp-chip lp-chip--ink">Les cartes</span>
          <h2 id="lp-cards-title">Une carte d&apos;invitation pour chaque invité.</h2>
          <p>
            La carte appartient à l&apos;hôte : votre modèle, vos couleurs, vos mots. Here! n&apos;y signe que le sceau, avec le nom de
            l&apos;invité et son QR code.
          </p>
          <div className="lp-card-grid">
            <article className="lp-card-item">
              <InvitationCard model="ceremonie" />
              <span className="lp-kicker">Cérémonie</span>
              <h3>Mariage, dot, baptême</h3>
              <p>Ivoire et or, double filet, une typographie classique.</p>
            </article>
            <article className="lp-card-item">
              <InvitationCard model="rendez-vous" />
              <span className="lp-kicker">Rendez-vous</span>
              <h3>Anniversaire, brunch, retrouvailles</h3>
              <p>Des couleurs franches et de grands titres pour faire la fête.</p>
            </article>
            <article className="lp-card-item">
              <InvitationCard model="hommage" />
              <span className="lp-kicker">Hommage</span>
              <h3>Funérailles, messe de souvenir</h3>
              <p>Des tons pierre, aucune couleur vive, un sceau monochrome.</p>
            </article>
          </div>
        </section>

        {/* ===== Chiffres ===== */}
        <section className="lp-stats" aria-label="Here! en chiffres">
          <span className="lp-chip lp-chip--white">Here! en chiffres</span>
          <div className="lp-stat-grid">
            <div className="lp-stat">
              <strong data-count="12">12</strong>
              <span>types d&apos;événements, chacun avec ses modèles et ses formules</span>
            </div>
            <div className="lp-stat">
              <strong data-count="20">20</strong>
              <span>polices pour composer vos cartes</span>
            </div>
            <div className="lp-stat">
              <strong data-count="41">41</strong>
              <span>couleurs nommées pour votre code couleur</span>
            </div>
            <div className="lp-stat">
              <strong>0</strong>
              <span>application à installer pour vos invités</span>
            </div>
          </div>
        </section>

        {/* ===== En 4 étapes ===== */}
        <section className="lp-how" aria-labelledby="lp-how-title">
          <span className="lp-chip lp-chip--white">Comment ça marche</span>
          <h2 id="lp-how-title">Votre événement prêt en quatre étapes.</h2>
          <ol className="lp-steps">
            <li>
              <span className="num">1</span>
              <h3>L&apos;événement</h3>
              <p>Le type, la date, le lieu, le dress code et votre code couleur.</p>
            </li>
            <li>
              <span className="num">2</span>
              <h3>Les invités</h3>
              <p>Importez votre fichier Excel. Here! signale les numéros à vérifier.</p>
            </li>
            <li>
              <span className="num">3</span>
              <h3>La carte</h3>
              <p>Choisissez un modèle ou créez votre carte avec l&apos;IA, puis validez.</p>
            </li>
            <li>
              <span className="num">4</span>
              <h3>Les relances</h3>
              <p>Here! envoie, relance et vous montre chaque réponse en direct.</p>
            </li>
          </ol>
        </section>

        {/* ===== Confidentialité ===== */}
        <section id="confidentialite" className="lp-privacy">
          <a href="#compte">
            <div>
              <small>
                <Icon name="cadenas" width={16} height={16} /> Liste privée
              </small>
              <p className="lp-privacy-title">Vos invités, vos données.</p>
              <p className="lp-privacy-sub">
                Les réponses ne sont vues que par vous. Dans les listes, les numéros sont masqués : 07 •• •• 34 56.
              </p>
            </div>
            <span className="lp-btn lp-btn--white">Créer mon compte ↗</span>
          </a>
        </section>

        {/* ===== Compte ===== */}
        <section id="compte" className="lp-contact" aria-labelledby="lp-contact-title">
          <div className="lp-contact-grid">
            <div className="lp-contact-left">
              <span className="lp-chip lp-chip--glass">Pour les organisateurs</span>
              <h2 id="lp-contact-title">Créez votre premier événement aujourd&apos;hui.</h2>
              <p>
                Votre compte se crée en une minute avec votre numéro WhatsApp. Ensuite, Here! vous guide : l&apos;événement, la liste, la
                carte, l&apos;envoi.
              </p>
              <ul className="lp-contact-points">
                <li>Aucune application à installer pour vos invités</li>
                <li>Cartes, envoi, relances et accueil au même endroit</li>
                <li>Connexion par téléphone, e-mail ou Google</li>
              </ul>
            </div>
            <Suspense fallback={<div className="lp-form" />}>
              <AuthPanel
                google={
                  <Suspense fallback={null}>
                    <GoogleSignIn searchParams={searchParams} />
                  </Suspense>
                }
              />
            </Suspense>
          </div>
        </section>
      </main>

      <LandingFooter />
      <ChatWidget />
      <LandingEffects />
      <SmoothScroll />
    </div>
  );
}
