# Landing page : plan unique (04/12/2026)

Fusion de deux documents, gardés comme sources :
- [here-mise-a-jour-landing.md](here-mise-a-jour-landing.md) : corrections et restructuration avant la campagne Facebook (page plus courte, plus rassurante) ;
- [landing-optimisation.md](landing-optimisation.md) : checklist de conversion du 02/12 (19 sections, galerie, démo, SEO, analytics).

**Quand :** après la mise en service du moteur de cartes V2. Seul le lot 1 peut se faire avant, il ne dépend de rien.

État relevé dans le code le 04/12 (`web/frontend/src/app/page.tsx`, `components/landing/`). Le site déployé peut être en retard sur le code : vérifier les deux.

## Principes (communs aux deux documents)

- Garder la signature « Vous invitez. Here! s'occupe du reste. », l'identité graphique, le ton chaleureux et local, le français.
- Ne rien inventer : ni témoignage, ni partenaire, ni chiffre, ni fonctionnalité absente du produit.
- Mobile d'abord ; parler de bénéfices plutôt que de technologie ; ne pas limiter Here! aux mariages.
- Page courte : chaque section doit faire avancer vers l'inscription. Une section qui répète le parcours est supprimée.

## Décisions (contradictions entre les deux documents)

Propositions validées par l'utilisateur le 04/12/2026.

| Question | Mise à jour (Facebook) | Optimisation (02/12) | Décision |
|---|---|---|---|
| « Comment ça marche » (4 étapes) | supprimer, doublon du parcours | garder | **Supprimer.** « Le parcours » raconte déjà les étapes ; la note « Liste privée » va dans la FAQ. |
| « Here! en chiffres » (12 types, 20 polices…) | supprimer, chiffres sur le produit | garder, avec des chiffres d'usage réels | **Supprimer maintenant**, revenir avec de vrais chiffres (événements, invités accueillis, taux de réponse) dans le bloc Témoignages. |
| Longueur | 9 sections | 19 sections | **11 sections** (structure ci-dessous) : problèmes, IA, expérience invité et contrôle d'accès vont dans les sections existantes au lieu d'en créer. |
| Section problèmes / solutions | absente | section dédiée | Dans « Ce que vous obtenez » : chaque bloc part du problème (Excel, envois un par un, relances, désordre à l'entrée) puis donne la réponse. |
| Professionnels | absent | pages dédiées, offre, démo | Un bloc court sur la landing ; les pages dédiées attendent l'offre pro (lot 7). |
| Carrousel de cartes dans le hero | absent | demandé | Plutôt la maquette actuelle du hero + la vitrine des billets dans « Les cartes ». À revoir quand la galerie existe. |

Autres choix :
- **À trancher :** types d'événements de la checklist absents du produit (baby shower, soirée privée, conférence, gala) : les ajouter au produit, ou s'en tenir aux types existants (`lib/event-types.ts`).
- « Créé avec Here! » sur les cartes gratuites : déjà couvert par la ligne « vérifiée par Here! » du billet (ADR-007), conforme à la règle de marque. **Décidé :** ne rien ajouter sur la carte elle-même.
- **Décidé le 04/12 :** « Appels » (conseillère) est inclus dans une des offres ; à rédiger dans le détail des offres (lot 7). On le garde dans la maquette.

## Structure cible (11 sections)

1. **Header** : Le parcours, Les cartes, Événements, Tarifs, FAQ, Se connecter, Créer mon événement.
2. **Hero** : la signature, puis « Du fichier Excel à l'entrée de la salle » (section « Une seule plateforme » fusionnée), « 0 application pour vos invités » près du bouton, bouton « Créer mon événement », second bouton « Voir la démonstration » quand la démo existe (lot 5). Vidéo de 30 à 60 s ici quand elle existe.
3. **Ce que vous obtenez** : 3 blocs, du problème à la réponse.
4. **Le parcours** : timeline, avec de vraies captures du produit (invitation, réponse, relance, scan, tableau de bord).
5. **Les cartes** : vitrine des billets générés (faite), idée de l'organisateur et résultat, personnalisation par invité ; lien « Voir tous les modèles » quand la galerie existe.
6. **Les événements** : grille compacte des types réellement gérés, 2 ou 3 photos, aucune en double.
7. **Professionnels** : wedding planners, agences, entreprises ; formulaire « Demander une démo ».
8. **Tarifs** : en FCFA, particuliers et pros.
9. **Témoignages** : vrais clients, et chiffres d'usage réels quand ils existent.
10. **FAQ**.
11. **Appel final** (« Pour les organisateurs ») et **footer**.

Sections retirées : « Comment ça marche », « Here! en chiffres », « Une seule plateforme » (fusionnée), carrousel « Événements » (remplacé par la grille), bandeau « Liste privée » (texte dans la FAQ).

## Lots, dans l'ordre

### Lot 1 : corrections immédiates (fait le 04/12)

- [x] **Lien « Confidentialité »** retiré du header et du footer, remplacé par **« Apporteurs d'affaires »** : page `/apporteurs-affaires` avec le logo Here! et « Bientôt. » (futur programme des apporteurs d'affaires). La politique de confidentialité arrivera au lot 3.
- [x] Ancres du header, du footer et des boutons vérifiées.
- [x] **J-28 / J-30** : aucun J-28 dans le code (le parcours dit J-30). L'incohérence réelle était dans la maquette du hero : 254 réponses et 70 sans réponse au moment de la relance 1, contre 180 réponses dans le parcours. Alignée : 180 réponses, 144 sans réponse.
- [x] **Photos** de la vitrine des événements : la photo de dot en double est remplacée par une scène d'accueil au QR code ; mariage, anniversaire et séminaire (personnes et décors européens) remplacés par des photos ivoiriennes, générées par Codex (`~/branding-project/here!/landing-photos/`).
- [x] **« Appels »** : gardé (inclus dans une offre, voir les décisions).
- [x] **Libellé du hero** « Mariage · Aya & Koffi » + « en direct » : gardé tel quel (décision du 04/12).
- [x] **Titres « Une carte… » répétés** : un seul reste (diapositive Mariage) ; la section des cartes devient « Une idée en une phrase. Here! compose la carte. ».
- [x] **Points d'exclamation** des maquettes (« Table 12! ») : le « ! » du sceau Here! passe en CSS, il ne se lit plus dans le texte de la page ; le dessin ne change pas.
- [x] Champ identifiant du formulaire de connexion : laissé tel quel (campagnes WhatsApp ciblées plus tard).
- [x] **Section « Les cartes »** : une seule vue, un carrousel de cinq cartes créées par l'IA (mariage, dot, anniversaire, concert, gala) ; les trois modèles standard ne sont plus montrés.

### Lot 2 : restructuration (fait le 04/12, sans toucher au style)

- [x] Supprimé « Comment ça marche » et « Here! en chiffres ». La note « Liste privée » reste dans son bandeau jusqu'à la FAQ (lot 3).
- [x] « Une seule plateforme » fusionnée dans le hero : « Du fichier Excel à l'entrée de la salle. » sous le titre, et « 0 application à installer pour vos invités » près des boutons. Le schéma animé autour de Here! est retiré.
- [x] « Ce que vous obtenez » réécrit du problème à la réponse (« Avant : … » puis ce que fait Here!).
- [x] Carrousel « Événements » **gardé** (décision du 04/12), avec les nouvelles photos ; le bandeau défilant des types reste.
- [x] Cartes créées par l'IA mises en avant : la carte de mariage dans « Ce que vous obtenez » et à côté du parcours (« J-30 · la carte envoyée »), la carte de dot dans le téléphone WhatsApp (messages et relance réécrits pour cette dot). Les maquettes de cartes standard (`invitation-card.tsx`) ne servent plus et sont supprimées.
- [ ] **Vraies captures du produit** (tableau de bord, scan) : demandent l'application lancée avec un événement de démonstration (Docker non actif dans WSL, pas de PostgreSQL local) ou un compte de démonstration sur le site déployé.
- [x] Ordre : hero, ce que vous obtenez, citation, le parcours, les cartes, les événements, bandeau, « Liste privée », appel final.
- [x] **Témoignages** : bande défilante prête et masquée (04/12, option choisie par l'utilisateur). Elle s'affiche dès qu'un avis réel est ajouté dans `web/frontend/src/components/landing/testimonials.ts` (prénom, événement, citation, photo facultative fournie par la personne). Aucun avis ni photo inventés.

### Lot 3 : FAQ, contact, footer, pages légales (en partie fait le 05/12)

- [x] **FAQ** (05/12) : 12 questions dans `src/components/landing/faq.ts`. Décision du 05/12 : pas de section sur la page, ce sont les questions proposées par la bulle « Une question ? », avec leur réponse toute prête ; l'assistant du support a les mêmes connaissances (`web/api/app/assistant/visiteur.md`), à tenir à jour ensemble. Pas de données structurées FAQPage (le contenu n'est plus visible sur la page).
- [ ] **Contact visible** : la colonne « Une question ? » du pied de page a été retirée le 05/12 (la bulle reste en bas à droite). Numéro WhatsApp et e-mail de support : emplacement à décider quand ils seront fournis.
- [x] **Footer** : « © 2026 Here! » et lien vers la FAQ faits le 05/12 ; liens mentions légales, confidentialité et conditions générales ajoutés le 06/12.
- [ ] **Pages légales** (rédigées le 06/12) : `/mentions-legales`, `/confidentialite`, `/conditions` (CGU et CGV), mention sous les formulaires d'inscription et de demande d'invitation. Données des invités gardées jusqu'à leur suppression par l'organisateur (décision du 06/12). Restent :
  - remplir `src/lib/legal.ts` (société, forme, RCCM, NCC, siège, directeur de la publication, e-mail, hébergeur) : la page affiche « à compléter » en rouge tant qu'un champ manque ;
  - faire relire les trois pages par un juriste ;
  - déclaration à l'ARTCI et autorisation des transferts hors de Côte d'Ivoire (WasenderAPI, Google, OpenRouter) ;
  - valider les règles de remboursement écrites par défaut (article 8 des conditions).

### Lot 4 : technique (en partie fait le 05/12)

- [x] `robots.txt` (pages privées et à jeton exclues), `sitemap.xml` (accueil, inscription, connexion, apporteurs d'affaires), URL canoniques. L'adresse vient de `PUBLIC_APP_URL`, **figée au build** (argument du Dockerfile) : reconstruire le frontend après un changement de domaine.
- [x] Open Graph et image de partage : `src/app/opengraph-image.jpg` (1200 × 630, 108 Ko, sous la limite de 300 Ko de WhatsApp), signature et deux billets générés ; à refaire avec `node scripts/og-image.mjs` si la vitrine change.
- [x] Données structurées Organization et WebSite. FAQPage retirée le 05/12 avec la section FAQ (questions passées dans la bulle).
- [ ] Images WebP ou AVIF et chargement différé partout : fait (toutes les images de la landing passent par `next/image`). Restent : Core Web Vitals mesurés sur le site déployé, JavaScript inutile retiré.
- [x] Mesure d'audience respectueuse de la vie privée (05/12) : Umami auto-hébergé dans le docker-compose, sans cookie ; clics sur les boutons « Créer… », inscriptions, créations d'événements, sources UTM. Mise en service et réglages dans `web/README.md` (« Mesure d'audience »).
- [ ] Google Search Console ; nom de domaine commercial dédié (aujourd'hui `web-here-ticketing.labis2ac.com`).
- [ ] Mouvement réduit : fait (titre lettre à lettre, bandeau défilant, téléphone WhatsApp, cartes flottantes, point « en direct » s'arrêtent). Contrastes : aide et graduations du parcours remontées au-dessus de 4,5:1. Reste : bouton fixe sur mobile, à décider.

### Lot 5 : démonstration sans inscription

- [ ] Événement fictif public, isolé des vraies données : carte, vue de l'invité sur mobile, confirmation de présence, tableau de bord, scan du QR.
- [ ] Personnalisation d'une carte possible ; inscription demandée seulement pour enregistrer.
- [ ] Bouton « Voir la démonstration » dans le hero.

### Lot 6 : galerie publique

- [ ] 30 à 50 cartes finies, produites avec le studio V2 (coût en crédits à prévoir), par type d'événement et par direction (les 9 directions de la planche).
- [ ] Filtres par type, aperçu de chaque carte, bouton « Utiliser ce modèle ».
- [ ] Dépend du moteur V2 en service et de la décision sur les types d'événements.

### Lot 7 : bloqué par des contenus ou des décisions

- [x] **Tarifs** (05/12) : offres fixées dans [here-offres-tarifs.md](here-offres-tarifs.md), reprises dans `src/lib/offres.ts`. Section « Tarifs » de l'accueil (pas de page séparée, décision du 05/12) : citation « Ne payez plus pour des invités qui ne viennent pas. », interrupteur particuliers / professionnels (l'offre Gratuit reste affichée), bouton « Détails des offres » qui ouvre le comparatif dans une fenêtre. Option affichée : relance par appel à 100 FCFA par invité appelé (agents sur place en pause). Tableau groupé particuliers / professionnels, prix par événement ou par mois. Onglet « Tarifs » du menu vers `#tarifs`. Restent côté application : quotas par offre, paiement (moyens à fixer), filigrane de l'offre Gratuit, marque blanche ; les boutons des offres mènent à la création de compte.
- [ ] **Témoignages** : 2 ou 3 (prénom, type d'événement, nombre d'invités, une phrase), des bêta-testeurs suffisent. À fournir par IS2AC.
- [ ] **Chiffres d'usage réels, photos d'événements, logos de partenaires** : quand ils existent.
- [ ] **Offre professionnels** : pages wedding planners, agences, entreprises ; gestion multi-événements seulement si elle existe (aujourd'hui : plusieurs événements, pas d'équipe ni de compte agence).

### Lot 8 : acquisition, plus tard

- [ ] Vidéo de 30 à 60 s (sous-titrée, chargement léger) : les 5 vidéos courtes existent hors dépôt (`~/branding-project/here!/ads/`).
- [ ] Pages SEO : /mariage, /dot, /anniversaire, /bapteme, /seminaire, /invitation-whatsapp, /invitation-ia, /invitation-qr-code, /gestion-invites, /modeles, /professionnels, /tarifs (titre, description, exemples de cartes, liens internes, bouton). /baby-shower et /conference selon la décision sur les types.
- [ ] Blog et ressources : guides, checklist d'événement, études de cas.
- [ ] Parrainage, partage des modèles publics, lien discret « Créer mon événement » sur la page invité.
