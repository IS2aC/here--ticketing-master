// Questions fréquentes de la bulle « Une question ? » : proposées au visiteur, avec leur réponse écrite d'avance.
// Chaque réponse décrit ce que fait l'application aujourd'hui (docs/SPECIFICATIONS.md) ; prix : lib/offres.ts.
// L'assistant du support a les mêmes connaissances dans web/api/app/assistant/visiteur.md : modifier les deux ensemble.

export const FAQ: { q: string; a: string }[] = [
  {
    q: "Combien coûte Here! ?",
    a: "Un premier événement est gratuit jusqu'à 25 invités. Ensuite, vous payez par événement, sans abonnement : 25 000 FCFA (Essentiel, jusqu'à 100 invités) ou 50 000 FCFA (Premium, jusqu'à 200 invités). Les professionnels ont des abonnements au mois : 40 000 FCFA (Pro Starter, 300 invités par événement) ou 100 000 FCFA (Pro, 500 invités et plus). En option, une relance par appel : 100 FCFA par invité appelé, seulement ceux qui n'ont pas répondu. Tout le détail est dans la section Tarifs de la page.",
  },
  {
    q: "Mes invités doivent-ils installer une application ?",
    a: "Non. Ils reçoivent un message WhatsApp avec leur carte et un lien. Leur page s'ouvre dans le navigateur du téléphone, sans compte ni application.",
  },
  {
    q: "Comment les invitations sont-elles envoyées ?",
    a: "Sur WhatsApp, un message par invité : sa carte en image, à son nom, et le lien pour répondre. Une relance part 7 jours avant l'événement vers ceux qui n'ont pas répondu, et vous pouvez choisir jusqu'à 5 dates de relance.",
  },
  {
    q: "Puis-je importer ma liste depuis Excel ?",
    a: "Oui, un fichier Excel ou CSV jusqu'à 5 000 invités : nom ou prénoms, numéro, catégorie et table. Un modèle est fourni. Here! vérifie le fichier avant d'ajouter qui que ce soit : doublons retirés, numéros incomplets signalés.",
  },
  {
    q: "Chaque invité a-t-il sa propre carte ?",
    a: "Oui. Vous créez la carte de l'événement avec l'IA de Here! ou à partir d'un modèle. Chaque invité reçoit la sienne, avec son nom, son nombre de places, sa catégorie ou sa table et un QR code unique.",
  },
  {
    q: "Comment mes invités confirment-ils leur présence ?",
    a: "Sur leur page : « Oui, je serai là » ou « Non », le nombre de personnes et un mot s'ils le souhaitent. Vous voyez les réponses arriver dans votre tableau de bord, et un invité qui a répondu n'est plus relancé.",
  },
  {
    q: "Puis-je gérer les accompagnants ?",
    a: "Oui. Vous fixez le nombre de places de chaque invitation. L'invité indique combien de personnes viendront, sans dépasser ce nombre.",
  },
  {
    q: "Puis-je ajouter des invités après l'envoi ?",
    a: "Oui : par un nouvel import, à la main, ou avec un lien d'inscription par catégorie que vous validez. Les nouveaux invités reçoivent leur invitation au prochain envoi ; ceux qui l'ont déjà reçue ne la reçoivent pas deux fois.",
  },
  {
    q: "Comment se passe l'accueil avec le QR code ?",
    a: "Vous créez un lien de scan par entrée et le partagez à vos agents. Ils l'ouvrent sur leur téléphone, sans application, et scannent la carte de chaque invité. Un QR code ne permet d'entrer qu'une fois. Sans carte, l'agent cherche l'invité par son nom.",
  },
  {
    q: "Pour quels événements ?",
    a: "Mariage, dot, baptême, funérailles, anniversaire, brunch, retrouvailles, réunion, séminaire, concert privé et festival. Pour tout autre événement, choisissez « Autre ».",
  },
  {
    q: "Qui voit les numéros de mes invités ?",
    a: "Vous seul. Dans les listes, les numéros sont masqués (07 •• •• 34 56) et les agents d'accueil ne les voient pas. Quand vous supprimez un événement, ses invités, cartes, réponses et entrées sont supprimés avec lui.",
  },
  {
    q: "Comment joindre l'équipe Here! ?",
    a: "La bulle « Une question ? », en bas à droite, répond tout de suite. Une fois votre compte créé, « Une question ? » dans votre tableau de bord vous met en relation avec l'équipe.",
  },
];
