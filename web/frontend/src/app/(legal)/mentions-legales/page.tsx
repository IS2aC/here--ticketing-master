import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL } from "@/lib/legal";
import { Fill, Row, Section, Title } from "../prose";

export const metadata: Metadata = {
  title: "Mentions légales · Here!",
  description: "Éditeur, hébergeur et contact du site Here!.",
  alternates: { canonical: "/mentions-legales" },
};

export default function MentionsLegales() {
  return (
    <>
      <Title intro="Les informations sur l'éditeur et l'hébergeur du site Here!, conformément à la loi ivoirienne n° 2013-546 du 30 juillet 2013 relative aux transactions électroniques.">
        Mentions légales
      </Title>

      <Section title="Éditeur">
        <dl>
          <Row label="Nom">
            <Fill value={LEGAL.company} what="raison sociale" />
          </Row>
          <Row label="Forme et capital">
            <Fill value={LEGAL.form} what="forme juridique et capital" />
          </Row>
          <Row label="RCCM">
            <Fill value={LEGAL.rccm} what="numéro RCCM" />
          </Row>
          <Row label="Compte contribuable">
            <Fill value={LEGAL.ncc} what="NCC" />
          </Row>
          <Row label="Siège">
            <Fill value={LEGAL.address} what="adresse" />
          </Row>
          <Row label="Directeur de la publication">
            <Fill value={LEGAL.director} what="nom et fonction" />
          </Row>
          <Row label="Contact">
            <Fill value={LEGAL.email} what="e-mail" />, ou la bulle « Une question ? » en bas de chaque page.
          </Row>
        </dl>
      </Section>

      <Section title="Hébergement">
        <p>
          Le site et les données sont hébergés par <Fill value={LEGAL.host} what="nom, adresse et pays de l'hébergeur" />.
        </p>
      </Section>

      <Section title="Propriété intellectuelle">
        <p>
          La marque Here!, son logo, les textes, les modèles de cartes et le code du site appartiennent à l&apos;éditeur. Les reproduire
          sans son accord écrit est interdit.
        </p>
        <p>
          Les contenus ajoutés par les organisateurs (textes, images, listes d&apos;invités) restent leur propriété. Les conditions
          d&apos;utilisation de ces contenus sont dans les <Link href="/conditions">conditions générales</Link>.
        </p>
      </Section>

      <Section title="Données personnelles">
        <p>
          Ce que Here! fait des données des organisateurs et de leurs invités est expliqué dans la{" "}
          <Link href="/confidentialite">politique de confidentialité</Link>.
        </p>
      </Section>
    </>
  );
}
