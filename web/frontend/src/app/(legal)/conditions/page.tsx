import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL } from "@/lib/legal";
import { Fill, Section, Title } from "../prose";

export const metadata: Metadata = {
  title: "Conditions générales · Here!",
  description: "Les conditions d'utilisation et de vente de Here! : compte, invitations WhatsApp, offres, paiement et responsabilités.",
  alternates: { canonical: "/conditions" },
};

export default function Conditions() {
  return (
    <>
      <Title intro="Les règles d'utilisation de Here! et les conditions de vente des offres. En créant un compte, vous les acceptez.">
        Conditions générales d&apos;utilisation et de vente
      </Title>

      <Section title="1. Le service">
        <p>
          Here! permet à un organisateur de créer un événement, de composer ses cartes d&apos;invitation, de les envoyer sur WhatsApp à
          ses invités, de relancer ceux qui n&apos;ont pas répondu, de suivre les réponses et d&apos;accueillir les invités au QR code le
          jour J. Le service est édité par <Fill value={LEGAL.company} what="raison sociale" /> (
          <Link href="/mentions-legales">mentions légales</Link>).
        </p>
      </Section>

      <Section title="2. Votre compte">
        <ul>
          <li>Vous donnez des informations exactes et gardez votre mot de passe secret. Ce qui est fait depuis votre compte est fait en votre nom.</li>
          <li>
            Chaque compte a droit à un seul événement gratuit. Créer plusieurs comptes pour contourner les limites des offres est
            interdit.
          </li>
          <li>Vous pouvez demander la suppression de votre compte à tout moment, dans « Une question ? » ou par e-mail.</li>
        </ul>
      </Section>

      <Section title="3. Vos invités">
        <p>Les invitations partent en votre nom. Vous vous engagez à :</p>
        <ul>
          <li>n&apos;inviter que des personnes qui vous connaissent ou qui s&apos;attendent à votre invitation, et dont vous avez obtenu le numéro de façon légitime ;</li>
          <li>informer vos invités que leurs coordonnées sont utilisées pour l&apos;invitation et les relances ;</li>
          <li>supprimer un invité qui demande à ne plus recevoir de messages ;</li>
          <li>
            ne pas utiliser Here! pour de la publicité, de la prospection commerciale en masse ou des messages sans lien avec un
            événement.
          </li>
        </ul>
        <p>
          Vous êtes responsable de votre liste d&apos;invités. Ce que Here! fait de ces données est décrit dans la{" "}
          <Link href="/confidentialite">politique de confidentialité</Link>.
        </p>
      </Section>

      <Section title="4. Les contenus">
        <ul>
          <li>
            Vous êtes responsable des textes, images et informations de vos événements et de vos cartes. Ils ne doivent pas être
            illicites, haineux, trompeurs ou porter atteinte aux droits d&apos;autrui.
          </li>
          <li>
            Les images créées par l&apos;IA peuvent comporter des imperfections. Relisez l&apos;aperçu de la carte avant l&apos;envoi :
            ce qui part est ce que vous avez validé.
          </li>
          <li>
            Vous gardez la propriété de vos contenus. Vous autorisez Here! à les utiliser seulement pour faire fonctionner le service.
            Nous ne montrons jamais vos cartes ailleurs, sur notre site par exemple, sans votre accord.
          </li>
        </ul>
      </Section>

      <Section title="5. Les envois sur WhatsApp">
        <ul>
          <li>
            Les messages passent par WhatsApp, via un prestataire. Here! ne peut pas garantir qu&apos;un message arrive : numéro
            invalide, invité qui n&apos;a pas WhatsApp ou vous a bloqué, panne ou restriction de WhatsApp.
          </li>
          <li>
            Pour protéger les numéros d&apos;envoi, les messages partent à un rythme limité : un envoi important peut prendre du temps.
            L&apos;état de chaque envoi est visible dans votre espace.
          </li>
        </ul>
      </Section>

      <Section title="6. Les offres">
        <p>
          Les offres, leurs limites et leurs prix en FCFA sont présentés dans la <Link href="/#tarifs">section Tarifs</Link> de
          l&apos;accueil. Le prix applicable est celui affiché le jour de la demande.
        </p>
        <ul>
          <li>
            <strong>Gratuit</strong> : un événement par compte, dans les limites de l&apos;offre.
          </li>
          <li>
            <strong>Essentiel et Premium</strong> : payés par événement. Un achat donne droit à un événement, avec les limites de
            l&apos;offre (invités, cartes IA, relances).
          </li>
          <li>
            <strong>Pro Starter et Pro</strong> : abonnement mensuel du compte. Les événements créés pendant l&apos;abonnement prennent
            l&apos;offre de l&apos;abonnement.
          </li>
          <li>
            Au-delà des limites, l&apos;application refuse l&apos;ajout et indique l&apos;offre qui convient. Un invité retiré après
            l&apos;envoi de son invitation reste compté.
          </li>
        </ul>
      </Section>

      <Section title="7. Paiement et activation">
        <ul>
          <li>Vous demandez une offre depuis l&apos;application, dans « Une question ? ». L&apos;équipe vous envoie les informations de paiement.</li>
          <li>Le paiement se fait par Mobile Money. L&apos;offre est activée dès que l&apos;équipe a reçu le paiement.</li>
          <li>
            Un abonnement court jusqu&apos;au dernier jour payé inclus. Il n&apos;est pas reconduit automatiquement : pour le
            prolonger, il faut le renouveler.
          </li>
        </ul>
      </Section>

      <Section title="8. Remboursement">
        <ul>
          <li>Un événement acheté qui n&apos;a pas encore servi est remboursé sur simple demande.</li>
          <li>
            Une fois l&apos;événement créé avec l&apos;offre, ou une fois l&apos;offre appliquée à un événement existant, l&apos;achat
            n&apos;est plus remboursable.
          </li>
          <li>Un abonnement commencé n&apos;est pas remboursé : il reste actif jusqu&apos;à la fin de la période payée.</li>
          <li>Si Here! ne peut pas fournir le service par sa faute, nous vous remboursons la part non fournie.</li>
        </ul>
      </Section>

      <Section title="9. Responsabilité">
        <ul>
          <li>
            Here! fait de son mieux pour que le service soit disponible et fiable, sans pouvoir garantir l&apos;absence de panne,
            notamment de WhatsApp ou des autres prestataires.
          </li>
          <li>
            Here! n&apos;est pas responsable du déroulement de votre événement, ni des réponses ou de la présence de vos invités.
          </li>
          <li>
            Si notre responsabilité est engagée, elle est limitée au montant payé pour l&apos;événement ou le mois d&apos;abonnement
            concerné.
          </li>
        </ul>
      </Section>

      <Section title="10. Suspension">
        <p>
          En cas d&apos;usage contraire à ces conditions, notamment d&apos;envois abusifs, Here! peut suspendre les envois ou le compte,
          après vous avoir prévenu sauf urgence. Les sommes payées pour un usage abusif ne sont pas remboursées.
        </p>
      </Section>

      <Section title="11. Modifications">
        <p>
          Ces conditions peuvent évoluer. La nouvelle version s&apos;applique dès sa publication ; un changement important vous sera
          signalé dans votre espace. Une offre déjà payée garde les conditions en vigueur au moment du paiement.
        </p>
      </Section>

      <Section title="12. Droit applicable et litiges">
        <p>
          Ces conditions sont soumises au droit ivoirien. En cas de désaccord, écrivez-nous d&apos;abord (
          <Fill value={LEGAL.email} what="e-mail" />) : nous cherchons une solution amiable. À défaut, les tribunaux d&apos;Abidjan sont
          compétents.
        </p>
      </Section>
    </>
  );
}
