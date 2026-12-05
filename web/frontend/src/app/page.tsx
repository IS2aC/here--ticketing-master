import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { Analytics } from "@/components/analytics/analytics";
import { CardCarousel } from "@/components/landing/card-carousel";
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { AuthPanel } from "@/components/landing/auth-panel";
import { ChatWidget, OpenChatButton } from "@/components/landing/chat-widget";
import { FAQ } from "@/components/landing/faq";
import { LandingFooter } from "@/components/landing/footer";
import { LandingHeader } from "@/components/landing/header";
import { LandingEffects } from "@/components/landing/landing-effects";
import { HeroWall } from "@/components/landing/hero-wall";
import { PathChart } from "@/components/landing/path-chart";
import { SmoothScroll } from "@/components/landing/smooth-scroll";
import { TestimonialBand } from "@/components/landing/testimonial-band";
import { TESTIMONIALS } from "@/components/landing/testimonials";
import { WhatsAppPhone } from "@/components/landing/whatsapp-phone";
import { PRIX_MIN, fcfa } from "@/lib/offres";
import { SITE_URL } from "@/lib/site";
import "./landing.css";

// Page publique de présentation (visiteur non connecté ; un organisateur connecté va au tableau de bord, voir src/proxy.ts).

const TITLE = "Here! · Vous invitez, Here! s'occupe du reste";
const DESCRIPTION =
  "Cartes d'invitation personnalisées avec QR code, envoi et relances sur WhatsApp, accueil des invités au QR code. Pour vos mariages, dots, anniversaires, séminaires et funérailles.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  // Remplace en entier l'openGraph du layout : siteName, locale et type sont donc répétés.
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/", siteName: "Here!", locale: "fr_FR", type: "website" },
};

// Données structurées (schema.org) pour les moteurs de recherche ; FAQPage reprend les questions de la section FAQ.
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Here!",
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/brand/logo-principal.svg`,
      slogan: "Vous invitez. Here! s'occupe du reste.",
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "Here!",
      url: `${SITE_URL}/`,
      inLanguage: "fr",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      mainEntity: FAQ.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ],
};

const HERO = "Vous invitez. Here! s'occupe du reste.";

const ACCENT = "du reste.";

/** Titre de l'accueil : les lettres montent l'une après l'autre au chargement ; « du reste. » est une image (lettrage rouge souligné au pinceau). */
function Letters({ text }: { text: string }) {
  let i = 0;
  const word = (w: string, red: boolean) => (
    <span className={`wd${red ? " red" : ""}`}>
      {[...w].map((c) => (
        <span key={i} className="ch" style={{ "--i": i++ } as React.CSSProperties}>
          {c}
        </span>
      ))}
    </span>
  );
  const head = text.slice(0, -ACCENT.length).trim().split(" ");
  return (
    <>
      {head.map((w, k) => (
        <span key={k} aria-hidden="true">
          {word(w, false)}{" "}
        </span>
      ))}
      <Image
        className="lp-accent"
        src="/images/du-reste.webp"
        alt=""
        width={1200}
        height={350}
        priority
        sizes="(max-width: 760px) 92vw, 560px"
      />
    </>
  );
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

const MARQUEE = ["Mariage", "Dot", "Baptême", "Anniversaire", "Brunch", "Retrouvailles", "Séminaire", "Concert privé", "Festival", "Autres"];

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

/** Cartes générées par le studio Here! (briefs du banc, invités fictifs), rendues comme la carte envoyée. */
const TICKETS = [
  {
    src: "/images/billets/mariage-grace-junior-fondu.webp",
    event: "Mariage",
    idea: "Glamour, classe et chic : les mariés frais et détendus, veste crème et robe légère, dans un fondu champagne et rose poudré.",
    alt: "Carte du mariage de Grâce et Junior : le couple souriant se tient la main à droite, lui en veste crème, elle en robe de mariée épaules dégagées, dans un fondu crème ; billet brun au nom d'Aya Kouamé avec le QR code.",
  },
  {
    src: "/images/billets/mariage-bordeaux.webp",
    event: "Mariage",
    idea: "Bordeaux et crème, très élégant, un peu comme un billet de cinéma.",
    alt: "Carte de mariage de Mariam et Serge : rideau de velours bordeaux, texte sur fond crème, billet bordeaux au nom d'Aya Kouamé avec le QR code.",
  },
  {
    src: "/images/billets/dot-aicha-yao-billet.webp",
    event: "Dot",
    idea: "Terre et héritage : la photo du couple en tenue traditionnelle, encadrée comme un tirage.",
    alt: "Carte de la dot d'Aïcha et Yao : photo du couple en pagne dans un cadre fin, fond brun terre, bord rayé pêche, billet crème au nom de Camille N'Guessan avec le QR code.",
  },
  {
    src: "/images/billets/anniv-30-awa-glamour.webp",
    event: "Anniversaire",
    idea: "Glamour, façon couverture de magazine : le chiffre 30 en très grand, rose, et un portrait studio d'Awa.",
    alt: "Carte des 30 ans d'Awa : grand chiffre 30 rose sur fond bordeaux, portrait studio d'Awa, souriante, chignon et boucles dorées, robe rouge drapée, billet rose pâle au nom de Serge et Nadia Yao avec le QR code.",
  },
  {
    src: "/images/billets/concert-jazz.webp",
    event: "Concert privé",
    idea: "Jazz club feutré, années 50, cuivres et bleu nuit.",
    alt: "Carte de la soirée jazz du Quartet Lagune : saxophone sous un projecteur, billet ivoire au nom de Fatou Diabaté avec le QR code.",
  },
  {
    src: "/images/billets/anniv-50-ans.webp",
    event: "Gala d'anniversaire",
    idea: "Gala doré, champagne, élégant pour mes 50 ans.",
    alt: "Carte des 50 ans de Marie-Christine : fond bleu nuit et filets dorés, billet ivoire au nom de Serge et Nadia Yao avec le QR code.",
  },
  // Modèles Here! (sans IA), rendus avec le billet à souche.
  {
    src: "/images/billets/v1-festival.webp",
    event: "Festival",
    note: "Modèle Here! Soirée, palette or et noir.",
    alt: "Carte de la Nuit de l'Afrobeat : grand titre blanc sur fond noir, bandes dorées, billet crème au nom d'Ange Kouassi avec le QR code.",
  },
  {
    src: "/images/billets/v1-bapteme.webp",
    event: "Baptême",
    note: "Modèle Here! Cérémonie, palette vert sauge.",
    alt: "Carte du baptême de la petite Grâce : fond vert sauge pâle, titre en serif, billet noir au nom de la famille Kouadio avec le QR code.",
  },
  {
    src: "/images/billets/v1-anniversaire.webp",
    event: "Anniversaire",
    note: "Modèle Here! Rendez-vous, palette corail.",
    alt: "Carte des 40 ans de Yasmine : gâteau dessiné et grand aplat corail, billet blanc au nom de Kevin Bamba avec le QR code.",
  },
  {
    src: "/images/billets/v1-seminaire.webp",
    event: "Séminaire",
    note: "Modèle Here! Officiel, palette bleu marine.",
    alt: "Carte du séminaire annuel des ventes : fond blanc, titre bleu marine, billet bleu marine au nom de Mme Aminata Koné avec le QR code.",
  },
] as const;

export default function Landing({ searchParams }: PageProps<"/">) {
  return (
    <div className="lp" id="top">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c") }} />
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
                  Créez des invitations élégantes, envoyez-les sur WhatsApp, suivez les réponses et accueillez vos invités en toute
                  simplicité.
                </p>
                <div className="lp-hero-actions">
                  <a className="lp-btn lp-btn--red lp-btn--lg lp-btn--arrow" href="#compte" data-umami-event="cta-hero">
                    Créer mon événement <ArrowDot />
                  </a>
                </div>
              </div>
            </div>
            <div className="lp-hero-panel">
              <HeroWall />
              <p className="lp-hero-panel-text">
                Organisez votre cérémonie,
                <br />
                <span>sans stress.</span>
              </p>
              <div className="lp-example" aria-label="Exemple : suivi d'un mariage dans Here!">
                <p className="lp-example-head">
                  <span>Mariage · Aya &amp; Koffi</span>
                  <span className="live">Live</span>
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
                      <span>Chaque invité a la sienne, à son nom</span>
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
                      <span>324 sur WhatsApp, 180 réponses</span>
                    </span>
                    <span className="ok" aria-label="Fait">
                      ✓
                    </span>
                  </li>
                  <li>
                    <span className="ico">
                      <Icon name="relance" width={16} height={16} />
                    </span>
                    <span className="txt">
                      <b>Relance 1</b>
                      <span>144 relancés, 132 réponses</span>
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
                      <b>Relance 2</b>
                      <span>12 invités sans réponse</span>
                    </span>
                    <span className="spin" aria-label="En cours" />
                  </li>
                  <li>
                    <span className="ico">
                      <Icon name="qr-code" width={16} height={16} />
                    </span>
                    <span className="txt">
                      <b>QR codes prêts</b>
                      <span>Pour l&apos;accueil, le jour J</span>
                    </span>
                    <span className="ok" aria-label="Fait">
                      ✓
                    </span>
                  </li>
                </ol>
              </div>
            </div>
          </section>
        </div>

        {/* ===== Trois choses que Here! fait pour vous ===== */}
        <section id="services" className="lp-ways" aria-labelledby="lp-ways-title">
          <div className="lp-ways-head">
            <h2 id="lp-ways-title">
              <span className="lp-hl">Trois</span> choses que Here! fait pour vous.
            </h2>
          </div>
          <div className="lp-stack">
            <article className="lp-way lp-way--white">
              <div>
                <p className="lp-way-pb lp-way-pb--red">
                  Zéro stress pour créer des cartes d&apos;invitation stylées, chic et professionnelles.
                </p>
                <h3>
                  Chaque invité, une <span className="lp-hl">carte personnelle</span>
                </h3>
                <p className="lp-way-desc">
                  Importez votre liste d&apos;amis, créez une carte professionnelle avec l&apos;IA ou à la main : chaque invité reçoit la
                  sienne, avec son QR code pour votre événement.
                </p>
                <List items={["Import de la liste d'invités", "Modèles et création par l'IA", "Nom et QR code sur chaque carte"]} />
              </div>
              <div className="lp-way-vis">
                <Image
                  src="/images/billets/mariage-grace-junior-fondu.webp"
                  alt="Carte du mariage de Grâce et Junior créée avec l'IA de Here! : le couple souriant dans un fondu crème, billet au nom d'Aya Kouamé avec son QR code"
                  width={720}
                  height={900}
                  sizes="(max-width: 767px) 80vw, 420px"
                />
              </div>
            </article>
            <article className="lp-way lp-way--ink">
              <div>
                <p className="lp-way-pb lp-way-pb--red">Des centaines de messages envoyés un par un, puis des relances à la main.</p>
                <h3>Envoi automatique des invitations</h3>
                <p className="lp-way-desc">
                  Les cartes partent sur WhatsApp au nom de l&apos;hôte. Ceux qui n&apos;ont pas répondu sont{" "}
                  <strong className="lp-hl">relancés</strong> aux dates prévues, les autres ne sont plus dérangés.
                </p>
                <List items={["Envoi au nom de l'invité", "Relances automatiques", "Réponses suivies en direct"]} />
              </div>
              <WhatsAppPhone />
            </article>
            <article className="lp-way lp-way--red">
              <div>
                <p className="lp-way-pb">Avant : une liste papier à l&apos;entrée et des invités qui attendent.</p>
                <h3>On reste dans le budget</h3>
                <p className="lp-way-desc">
                  Le jour J, vos agents scannent les cartes avec un téléphone. En une seconde, ils savent qui est attendu et combien de personnes
                  entrent.
                </p>
                <List items={["0 imprévu", "0 liste papier", "0 dépense inutile", "Arrivées suivies en direct"]} />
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
        <section className="lp-path-section" id="parcours" aria-labelledby="lp-path-title">
          <div className="lp-path-head">
            <div>
              <span className="lp-chip lp-chip--glass">Le parcours</span>
              <h2 id="lp-path-title">Du premier envoi au jour J.</h2>
            </div>
            <p>Les réponses de vos invités arrivent au fil des relances. Exemple d&apos;un mariage de 324 invités.</p>
          </div>
          <PathChart />
        </section>

        {/* ===== Les cartes ===== */}
        <section id="cartes" className="lp-cards" aria-labelledby="lp-cards-title">
          <span className="lp-chip lp-chip--ink">Les cartes</span>
          <h2 id="lp-cards-title">Une idée en une phrase. Here! compose la carte.</h2>
          <p>
            Vous décrivez l&apos;ambiance, l&apos;IA de Here! crée l&apos;image et pose les textes exacts de l&apos;événement. En bas, le
            billet de l&apos;invité, avec son nom et son QR code, à présenter à l&apos;accueil.
          </p>
          <CardCarousel cards={TICKETS} />
        </section>

        {/* ===== Témoignages (masqués tant qu'il n'y a pas d'avis réels) ===== */}
        <TestimonialBand items={TESTIMONIALS} />

        {/* ===== Bandeau défilant ===== */}
        <section id="evenements" className="lp-marquee" aria-label="Types d'événements">
          <Marquee />
          <Marquee outline reverse />
        </section>

        {/* ===== Tarifs (détail sur /tarifs) ===== */}
        <section id="tarifs" className="lp-pricing" aria-labelledby="lp-pricing-title">
          <div>
            <div>
              <span className="lp-chip lp-chip--red">Tarifs</span>
              <h2 id="lp-pricing-title">
                Gratuit pour commencer, puis à partir de <span>{fcfa(PRIX_MIN)}</span> par événement.
              </h2>
              <p>
                Sans abonnement pour un mariage ou un anniversaire. Abonnements au mois pour les professionnels. Relances par appel et
                agents d&apos;accueil en option.
              </p>
            </div>
            <Link className="lp-btn lp-btn--ink lp-btn--arrow" href="/tarifs" data-umami-event="voir-tarifs">
              Voir les tarifs
              <span className="lp-arrow-dot">
                <Icon name="fleche-droite" width={18} height={18} />
              </span>
            </Link>
          </div>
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

        {/* ===== Questions fréquentes ===== */}
        <section id="faq" className="lp-faq" aria-labelledby="lp-faq-title">
          <div className="lp-faq-head">
            <h2 id="lp-faq-title">Questions fréquentes</h2>
            <p>Vous ne trouvez pas votre réponse ? Posez votre question, Here! vous répond tout de suite.</p>
            <OpenChatButton className="lp-btn lp-btn--ink">Poser une question</OpenChatButton>
          </div>
          <div className="lp-faq-list">
            {FAQ.map(({ q, a }) => (
              <details key={q}>
                <summary>
                  {q}
                  <span className="lp-faq-plus" aria-hidden="true" />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ===== Compte ===== */}
        <section id="compte" className="lp-contact" aria-labelledby="lp-contact-title">
          <div className="lp-contact-grid">
            <div className="lp-contact-left">
              <h2 id="lp-contact-title">Créez votre premier événement aujourd&apos;hui.</h2>
              <p>
                Votre compte se crée en une minute avec votre numéro WhatsApp. Ensuite, Here! vous guide : l&apos;événement, la liste, la
                carte, l&apos;envoi.
              </p>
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
      <Suspense fallback={null}>
        <Analytics />
      </Suspense>
      <LandingEffects />
      <SmoothScroll />
    </div>
  );
}
