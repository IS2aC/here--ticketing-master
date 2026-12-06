# Appliquer les offres dans l'application (plan, 05/12/2026)

Les offres et leurs limites sont affichées sur la landing ([here-offres-tarifs.md](here-offres-tarifs.md), `web/frontend/src/lib/offres.ts`), mais l'application ne les applique pas : un compte peut tout faire sans payer. Ce plan les fait respecter, avec un **paiement manuel** (Mobile Money encaissé par l'équipe, offre activée dans le portail admin) en attendant le paiement en ligne.

## Décisions (05/12, IS2AC)

- **Événements existants** : passent en **Premium**, offert. Les nouveaux comptes démarrent en Gratuit.
- **Gratuit = 1 événement** : un compte qui a déjà son événement gratuit **ne peut pas en créer un autre** sans offre payante.
- **Passage à une offre payante** : l'organisateur fait une **demande** depuis l'application ; elle arrive à l'équipe dans « Une question ? » ; l'équipe encaisse puis **active l'offre dans le portail admin**.

Conséquence : pour créer un 2ᵉ événement, il faut l'avoir acheté avant. D'où les **crédits d'événement** : l'équipe ajoute au compte un crédit Essentiel ou Premium (« 1 par achat » dans le tableau des offres), consommé à la création de l'événement.

Choix validés au debrief de l'étape 2 (05/12) :
- un invité = une ligne de la liste (un couple sur une ligne avec 2 places compte pour 1) ;
- une carte IA est comptée au lancement, même si la génération échoue ;
- une demande au studio = 1 carte IA, quel que soit le nombre de versions proposées ;
- un invité retiré **après l'envoi de son invitation** reste compté dans la limite (`events.removed_invited`).

## Les limites appliquées

| | Gratuit | Essentiel | Premium | Pro Starter | Pro |
|---|---|---|---|---|---|
| Où vit l'offre | l'événement | l'événement | l'événement | le compte (abonnement) | le compte (abonnement) |
| Créer un événement | 1 par compte | 1 crédit | 1 crédit | 3 par mois | illimité |
| Invités par événement | 25 | 100 | 200 | 300 | 500 (au-delà : l'équipe relève la limite, sur devis) |
| Cartes IA (générations par événement) | 0 : modèles seulement | 3 | illimitées | illimitées | illimitées |
| Dates de relance | 1 | 3 | 5 (plafond technique actuel) | 5 | 5 |

Les invités comptent dans **toutes** les façons d'en ajouter : import Excel (à la confirmation), ajout à la main, validation d'une demande du lien d'inscription. Un import qui dépasse est refusé en entier, avec le nombre de places restantes, pour ne pas importer une liste à moitié.

## Étapes

### 1. Socle (API + base)
- Migration :
  - `events.plan` (gratuit, essentiel, premium, pro_starter, pro), les événements existants en `premium` ;
  - `users.subscription_plan` + `users.subscription_until` pour les pros ;
  - table `event_credits` (compte, offre, ajouté par, date, événement qui l'a consommé) ;
  - `events.guest_limit_override` pour un devis au-delà de 500 ;
  - compteur des générations IA par événement.
- `app/plans.py` : les limites de chaque offre, à un seul endroit côté API.
- Création d'événement : choisit l'offre automatiquement. Ce sera l'abonnement pro actif, sinon un crédit disponible (le plus élevé), sinon Gratuit si le compte n'en a pas encore. Sinon refus (409) avec un message qui propose d'acheter un événement.

### 2. Quotas (API)
- Plafond d'invités sur l'import, l'ajout manuel et la validation d'une inscription.
- Plafond des dates de relance.
- Cartes IA : refus en Gratuit, compteur en Essentiel. Deux points d'entrée : le studio (`/card/studio/jobs`) et la génération d'image de l'éditeur (`carte/generer`, côté Next).
- Pro Starter : 3 événements créés par mois civil.
- Messages d'erreur en français, avec l'offre qui lève la limite. Tests pour chaque quota.

### 3. Côté organisateur (frontend)
- Offre affichée sur l'événement, avec ce qui est consommé : « 18 / 25 invités », « 1 / 3 cartes IA ».
- Au blocage : explication et bouton « Passer à Essentiel / Premium » ou « Acheter un événement ». Le bouton envoie une demande toute rédigée à l'équipe dans « Une question ? ».
- Création d'événement : indique quelle offre sera utilisée (crédit, abonnement, gratuit) ou pourquoi c'est bloqué.

### 4. Portail admin (fait le 06/12, fiche du compte › « Offres »)
- Sur un compte : ajouter un crédit Essentiel ou Premium, activer ou prolonger un abonnement Pro Starter ou Pro (date de fin).
- Sur un événement : changer l'offre, relever la limite d'invités (devis).
- Historique : qui a activé quoi et quand (table `plan_changes`).

### Plus tard (hors de ce plan)
- Paiement en ligne (prestataire Mobile Money à choisir) ;
- statistiques de présence (Premium et plus) ;
- retrait du logo Here! (Pro Starter) et marque blanche (Pro) ;
- espace par client (Pro) ;
- option relance par appel.

## Points à surveiller
- Fin d'abonnement pro : les événements déjà créés gardent leurs limites jusqu'à leur date ; seule la création de nouveaux événements est bloquée.
- Les limites existent à deux endroits : `app/plans.py` (application) et `lib/offres.ts` (landing). Un test vérifiera qu'ils annoncent les mêmes chiffres.
- Une étape à la fois, chacune avec ses tests et son PR.
