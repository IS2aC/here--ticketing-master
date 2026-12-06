import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL } from "@/lib/legal";
import { Fill, Section, Title } from "../prose";

export const metadata: Metadata = {
  title: "Politique de confidentialité · Here!",
  description: "Les données que Here! traite pour les organisateurs et leurs invités, pourquoi, avec qui, combien de temps, et vos droits.",
  alternates: { canonical: "/confidentialite" },
};

export default function Confidentialite() {
  return (
    <>
      <Title intro="Here! envoie des invitations sur WhatsApp, suit les réponses et accueille les invités au QR code. Pour cela, nous traitons des données sur les organisateurs et sur leurs invités. Cette page dit lesquelles, pourquoi, avec qui, combien de temps, et comment exercer vos droits, conformément à la loi ivoirienne n° 2013-450 du 19 juin 2013 relative à la protection des données à caractère personnel.">
        Politique de confidentialité
      </Title>

      <Section title="Qui est responsable">
        <p>
          <strong>Pour les comptes des organisateurs</strong>, le responsable du traitement est l&apos;éditeur de Here! (
          <Link href="/mentions-legales">mentions légales</Link>).
        </p>
        <p>
          <strong>Pour les listes d&apos;invités</strong>, c&apos;est l&apos;organisateur qui décide qui inviter et qui fournit les noms et
          les numéros. Il est responsable de ces données ; Here! les traite pour son compte, seulement pour son événement.
        </p>
        <p>
          Contact pour toute question sur vos données : <Fill value={LEGAL.email} what="e-mail" />.
        </p>
      </Section>

      <Section title="Les données des organisateurs">
        <ul>
          <li>Identité et contact : prénom, nom, numéro de téléphone, e-mail.</li>
          <li>
            Connexion : mot de passe, stocké chiffré (nous ne pouvons pas le lire), ou l&apos;identifiant de votre compte Google si vous
            vous connectez avec Google.
          </li>
          <li>Si vous les renseignez : organisation, ville, pays, adresse de facturation, numéro de contribuable.</li>
          <li>Vos événements : titre, date, lieu, programme, cartes d&apos;invitation, réglages des relances.</li>
          <li>Vos messages dans « Une question ? ».</li>
          <li>
            Vos offres : offre de chaque événement, abonnement, événements achetés et référence du paiement Mobile Money. Nous ne
            recevons ni votre code secret ni vos coordonnées bancaires.
          </li>
        </ul>
      </Section>

      <Section title="Les données des invités">
        <ul>
          <li>Nom, prénoms et numéro WhatsApp, saisis par l&apos;organisateur ou importés depuis un fichier Excel.</li>
          <li>Catégorie (famille, amis…), table et nombre de places.</li>
          <li>Réponse à l&apos;invitation : présence, nombre de personnes, message éventuel.</li>
          <li>Suivi des envois : invitation et relances envoyées, reçues ou en échec.</li>
          <li>Arrivée le jour J : le passage du QR code à l&apos;accueil.</li>
        </ul>
        <p>
          Avec un lien d&apos;inscription, c&apos;est l&apos;invité qui saisit lui-même son nom et son numéro ; l&apos;organisateur valide
          ensuite sa demande.
        </p>
      </Section>

      <Section title="Pourquoi nous les utilisons">
        <ul>
          <li>Fournir le service : créer l&apos;événement, composer les cartes, envoyer les invitations et les relances, suivre les réponses, accueillir les invités.</li>
          <li>Vous répondre dans « Une question ? » et activer les offres que vous payez.</li>
          <li>Sécuriser les comptes : connexion, réinitialisation du mot de passe par WhatsApp, prévention des abus.</li>
          <li>Mesurer la fréquentation du site, sans cookie publicitaire et sans vous identifier.</li>
        </ul>
        <p>
          Les données des invités ne servent qu&apos;à l&apos;événement de l&apos;organisateur. Nous ne les utilisons pas pour notre propre
          publicité, et nous ne vendons aucune donnée.
        </p>
      </Section>

      <Section title="Avec qui nous les partageons">
        <p>Seulement avec les prestataires sans lesquels le service ne fonctionne pas, chacun pour ce qui le concerne :</p>
        <ul>
          <li>
            <strong>WasenderAPI</strong>, qui envoie les messages WhatsApp : nom et numéro de l&apos;invité, carte et texte du message. Les
            messages passent ensuite par WhatsApp (Meta).
          </li>
          <li>
            <strong>Google</strong>, si vous choisissez « Continuer avec Google » : Google nous confirme votre identité et votre e-mail.
          </li>
          <li>
            <strong>Le fournisseur d&apos;images par IA</strong> (OpenRouter et Google Gemini), quand vous créez une carte avec l&apos;IA : il
            reçoit la description de la carte. Il ne reçoit jamais les noms ni les numéros des invités, ni vos photos ; l&apos;aperçu
            utilise un invité fictif.
          </li>
          <li>
            <strong>L&apos;assistant de « Une question ? »</strong>, s&apos;il est activé : il reçoit votre question pour proposer une
            réponse.
          </li>
          <li>
            <strong>L&apos;hébergeur</strong> du site et de la base de données : <Fill value={LEGAL.host} what="hébergeur" />.
          </li>
        </ul>
        <p>
          Certains de ces prestataires sont situés hors de Côte d&apos;Ivoire. Les données ne leur sont transmises que pour la tâche
          décrite ci-dessus.
        </p>
      </Section>

      <Section title="Combien de temps nous les gardons">
        <ul>
          <li>
            <strong>Les données d&apos;un compte</strong> sont gardées tant que le compte existe. Pour le supprimer, écrivez-nous : nous
            effaçons le compte, ses événements et leurs listes d&apos;invités.
          </li>
          <li>
            <strong>Les données des invités</strong> sont gardées jusqu&apos;à ce que l&apos;organisateur supprime l&apos;invité,
            l&apos;événement ou son compte. Supprimer un événement efface aussitôt sa liste d&apos;invités et leurs réponses.
          </li>
          <li>
            <strong>Les références de paiement</strong> et l&apos;historique des offres peuvent être gardés plus longtemps, le temps
            imposé par les obligations comptables.
          </li>
        </ul>
      </Section>

      <Section title="Cookies">
        <p>Here! n&apos;utilise aucun cookie publicitaire. Les seuls cookies sont nécessaires au service :</p>
        <ul>
          <li>
            <strong>here_session</strong> : vous garde connecté à votre espace.
          </li>
          <li>
            <strong>here_google</strong> : sécurise la connexion avec Google, le temps de l&apos;aller-retour chez Google.
          </li>
          <li>
            <strong>here_suivi</strong> : signale une seule fois une inscription ou une création d&apos;événement à notre mesure
            d&apos;audience, puis s&apos;efface.
          </li>
        </ul>
        <p>La mesure d&apos;audience (Umami, hébergée par nous) ne dépose pas de cookie et ne vous suit pas d&apos;un site à l&apos;autre.</p>
      </Section>

      <Section title="Sécurité">
        <p>
          Les échanges avec le site sont chiffrés (HTTPS), les mots de passe sont stockés chiffrés, et seuls l&apos;organisateur et
          l&apos;équipe Here! habilitée ont accès à une liste d&apos;invités. Les liens des invitations et de l&apos;accueil sont
          personnels et difficiles à deviner.
        </p>
      </Section>

      <Section title="Vos droits">
        <p>
          Vous pouvez demander à accéder à vos données, à les corriger, à les supprimer, ou vous opposer à leur utilisation.
        </p>
        <ul>
          <li>
            <strong>Organisateur</strong> : la plupart des corrections se font dans votre espace ; pour le reste, écrivez à{" "}
            <Fill value={LEGAL.email} what="e-mail" />.
          </li>
          <li>
            <strong>Invité</strong> : adressez-vous d&apos;abord à l&apos;organisateur qui vous a invité. Vous pouvez aussi nous écrire,
            avec votre numéro WhatsApp, pour ne plus recevoir de messages d&apos;un événement : nous transmettons à l&apos;organisateur
            et arrêtons les relances.
          </li>
        </ul>
        <p>
          Nous répondons dans un délai d&apos;un mois. Si la réponse ne vous satisfait pas, vous pouvez saisir l&apos;Autorité de
          Régulation des Télécommunications/TIC de Côte d&apos;Ivoire (ARTCI).
        </p>
      </Section>

      <Section title="Modifications">
        <p>
          Si cette politique change, la date en bas de page change aussi. Un changement important vous sera signalé dans votre espace
          ou sur WhatsApp.
        </p>
      </Section>
    </>
  );
}
