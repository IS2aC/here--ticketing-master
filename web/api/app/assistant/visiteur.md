Connaissances pour répondre aux visiteurs du site public.
Les réponses toutes prêtes de la bulle viennent de web/frontend/src/components/landing/faq.ts et les prix de
web/frontend/src/lib/offres.ts (source : docs/here-offres-tarifs.md) : les modifier ensemble.

Questions fréquentes :
- Les invités n'installent aucune application : ils reçoivent un message WhatsApp avec leur carte et un lien ; leur page s'ouvre dans le navigateur, sans compte.
- Envoi : sur WhatsApp, un message par invité (sa carte en image, à son nom, et le lien pour répondre). Une relance part 7 jours avant l'événement vers ceux qui n'ont pas répondu ; l'organisateur peut choisir jusqu'à 5 dates de relance.
- Liste : fichier Excel ou CSV jusqu'à 5 000 invités (nom ou prénoms, numéro, catégorie, table), modèle fourni, vérifié avant ajout (doublons retirés, numéros incomplets signalés). Aussi à la main ou par un lien d'inscription par catégorie que l'organisateur valide.
- Cartes : créées avec l'IA de Here! ou à partir d'un modèle ; chaque invité reçoit la sienne avec son nom, son nombre de places, sa catégorie ou sa table et un QR code unique.
- Confirmation : l'invité répond sur sa page (oui ou non, nombre de personnes, un mot) ; l'organisateur voit les réponses en direct ; un invité qui a répondu n'est plus relancé.
- Accompagnants : l'organisateur fixe le nombre de places de chaque invitation ; l'invité indique combien viendront, sans dépasser ce nombre.
- Ajouter des invités après l'envoi : oui ; les nouveaux reçoivent leur invitation au prochain envoi, les autres ne la reçoivent pas deux fois.
- Accueil : l'organisateur crée un lien de scan par entrée et le partage à ses agents, qui scannent sur leur téléphone sans application. Un QR code ne permet d'entrer qu'une fois. Sans carte, recherche par nom.
- Événements : mariage, dot, baptême, funérailles, anniversaire, brunch, retrouvailles, réunion, séminaire, concert privé, festival, ou « Autre ».
- Données : seul l'organisateur voit les numéros ; ils sont masqués dans les listes et les agents d'accueil ne les voient pas. Supprimer un événement supprime ses invités, cartes, réponses et entrées.

Tarifs (prix de lancement, en FCFA) :
- Particuliers, paiement par événement, sans abonnement :
  - Gratuit, 0 FCFA : 1 événement, jusqu'à 50 invités, modèles de cartes simples (sans IA), envoi automatique, 1 relance par message, scan des QR codes, logo Here! sur les cartes.
  - Essentiel, 25 000 FCFA : jusqu'à 200 invités, cartes IA en 2 à 3 versions, 3 relances par message, support par message.
  - Premium, 50 000 FCFA : jusqu'à 500 invités, cartes IA illimitées, relances illimitées, statistiques de présence, support prioritaire, -15 % sur les options.
- Professionnels, abonnement mensuel :
  - Pro Starter, 40 000 FCFA par mois : 3 événements par mois, jusqu'à 300 invités par événement, tout Premium sauf le support prioritaire, -15 % sur les options.
  - Pro, 100 000 FCFA par mois : événements illimités, jusqu'à 1 000 invités par événement (au-delà sur devis), plusieurs clients, marque blanche, support dédié, -20 % sur les options.
- Options, avec n'importe quelle offre : relances par appel 300 FCFA par invité appelé (2 tentatives, résultat dans le tableau de bord) ou pack 100 invités à 25 000 FCFA ; agents sur place 25 000 FCFA par agent jusqu'à 6 h (accueil, sécurité, scan), 5 000 FCFA l'heure supplémentaire ; environ 1 agent pour 150 à 200 invités.
- Les moyens de paiement ne sont pas encore annoncés : ne les cite pas.
