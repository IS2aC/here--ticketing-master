# TODO

On commence simple (parcours de `Parcours.excalidraw`), les fonctionnalités s'ajoutent au fur et à mesure.

Le MVP est fonctionnel (05/11). Priorités : la section **Urgent** d'abord ; tout le reste passe en moins urgent.

## Urgent

- [x] **Améliorer la page de garde** (fait le 07/11) : `/` mène à la connexion (ou au tableau de bord si l'on est connecté). Connexion, inscription et mot de passe oublié en deux panneaux : formulaire à gauche, univers Here! sur fond noir avec le visuel de l'invitation à droite (écrans larges). « Se souvenir de moi » décoché : session effacée à la fermeture du navigateur. Pas de choix de langue. Connexion avec Google ajoutée le 20/11 (voir plus bas).
- [x] **Support : chatbot relié à un agent IA déployé dans Hermes** (en service le 08/11 : « Une question ? » répond avec l'agent `here-support`).
  - L'agent répond aux utilisateurs par API.
  - Il peut **interpeller l'administrateur par API** quand il ne sait pas répondre ou qu'une action humaine est nécessaire.
  - Base existante : « Une question ? » (`ASSISTANT_PROVIDER` : none, compatible OpenAI, webhook) et Messages › Questions du portail admin.
  - Décidé le 07/11 : un vrai chat, hébergé dans Hermes (profil `here-support`, Nemotron via OpenRouter), branché en `ASSISTANT_PROVIDER=openai` sans changer le code ; l'agent transmet à l'équipe avec `[EQUIPE]`. Procédure dans `web/README.md` (« Agent hébergé dans Hermes »).
  - Fait le 07/11 : profil configuré sur le VPS (passerelle propre, port 8652 non publié, mémoire coupée), réponse testée depuis le conteneur `here-api`.
  - Suites : confirmer par `GET /v1/toolsets` que terminal, fichiers, code et navigateur sont coupés côté API ; alléger le prompt d'Hermes (17 000 tokens par question) ; passer au modèle payant avant l'ouverture ; **alerter l'administrateur** (WhatsApp) quand une question lui est transmise, aujourd'hui seulement visible dans le portail.
- [x] **Lien « Carte d'invitation » grisé une fois les invitations parties** (fait le 08/11 : bouton grisé avec un cadenas dès que la carte est figée ; l'écran « La carte est figée » renvoie à l'événement) : quand les cartes sont prêtes et déjà envoyées, le lien vers la carte (page de l'événement) est grisé et inactif, pour montrer qu'aucune action n'est plus possible. Aujourd'hui, il mène à l'écran « La carte est figée » (`frontend/src/app/tableau-de-bord/evenements/[id]/carte/page.tsx`), qui est une impasse.
- [x] **Agrandir la palette de couleurs** (code couleur choisi à la création de l'événement, tous types) (fait le 09/11 : 41 couleurs nommées en 6 familles, cliquer une pastille l'ajoute ou la retire ; le nom s'affiche aussi sur la page de l'événement).
- [x] **Agrandir le choix de polices** (fait le 09/11 : 20 polices OFL au lieu de 8, rangées en Calligraphies, Serifs, Linéales et Affiche dans l'éditeur ; ajout de Parisienne, Alex Brush, Allura, Dancing Script, EB Garamond, Bodoni Moda, Marcellus, Italiana, Raleway, Josefin Sans, Anton, Abril Fatface, proposées aussi à l'IA des cartes. Le nom de l'invité reste en Playfair Display, Poppins ou Great Vibes, les trois polices du rendu serveur).
- [x] **Améliorer le pré-prompt de génération des cartes** (`frontend/src/lib/card/imagePrompt.ts`) (fait le 19/11) :
  - **Cadre de la cérémonie** : l'illustration reçoit le lieu (nom et adresse, sans l'écrire sur la carte), le moment (matin, après-midi ou soirée, d'après l'heure de début) et la description de l'événement (300 caractères au plus).
  - **Hommage** : le portrait du défunt n'est plus envoyé à l'IA (refusé par l'API s'il l'était). L'éditeur le pose tel quel en haut de la carte, dans un médaillon en arche, en noir et blanc ; le prompt lui réserve sa place et interdit tout personnage ou visage.
  - Reste : essayer avec une vraie clé (`IMAGE_*`) sur un mariage en église, un anniversaire en soirée et un hommage avec portrait.
- [x] **Skills de génération de cartes** (fait le 19/11) : une fiche par type dans `web/frontend/src/lib/card/skills/` (voir son README), relue par Codex (`docs/avis-codex-skills-cartes.md`) puis corrigée.
  - La partie « Illustration » remplace la direction artistique du type dans le prompt de l'image ; la partie « Propositions » s'ajoute au prompt des chartes, avec les textes que chaque composition affiche.
  - Titre de la carte : seulement des mots du titre saisi ; un prénom mal écrit en tête de ligne n'échappe plus à la vérification. Une charte par direction, complétée par les règles.
  - Reste : essayer avec de vraies clés (`IMAGE_*`, `CARD_AI_*`) sur un mariage aux noms longs, une dot avec tenue, des funérailles avec et sans portrait, un concert de jour, une palette claire ; faire relire les formules de deuil et de dot par des organisateurs ivoiriens ; des compositions dédiées pour brunch, réunion, retrouvailles, concert et funérailles.
- [ ] **Refonte du générateur de cartes (Creative Engine V2)** (ajouté le 02/12) : objectif, un vrai outil agentique qui génère des cartes efficacement, au lieu d'empiler des prompts. Spécification et skills dans [docs/here-creative-engine-v2/](docs/here-creative-engine-v2/IMPLEMENTATION.md).
  - Approche : un orchestrateur déterministe (machine à états) qui enchaîne des agents spécialisés à sorties JSON validées (Art Director, Design Planner, Prompt Architect, critique multimodale). La composition, le rendu et les contrôles restent du code, pas des agents. Corrections en nombre limité, puis la carte devient un document éditable.
  - Skills par domaine : types d'événements, direction artistique, composition, couleur, typographie, qualité.
  - À garder de la V1 : textes exacts tirés des données (rien d'inventé), une carte validée puis N invitations sans nouvel appel IA, export 1080×1350, rendu invité Satori, QR unique et lisible, aucun portrait d'hommage envoyé à l'IA. V2 derrière un feature flag, avec retour à la V1 possible.
  - **Phase 1 faite le 03/12** : [AUDIT.md](docs/here-creative-engine-v2/AUDIT.md) et [ADR-001.md](docs/here-creative-engine-v2/ADR-001.md) (accepté : rendu Konva dans Node après un spike, jobs en table Postgres avec un worker Node). Tests des invariants V1 ajoutés (portrait d'hommage, QR lisible sur la carte Satori, invitations sans IA) et flag `CARD_STUDIO_ENABLED` (coupé).
  - **Phase 2 faite le 03/12** ([ADR-002](docs/here-creative-engine-v2/ADR-002.md), [planche](docs/here-creative-engine-v2/captures/phase2-familles.jpg)) : rendu de la carte dans Node (Konva + skia-canvas), contrats Zod de la DesignSpec, registre des 20 polices, six familles de mise en page, compilateur vers le document de l'éditeur, contraste mesuré sur le rendu (plus de voile systématique). Rien n'est branché dans l'interface. Limite : le nom de l'invité reste centré (Satori), à traiter en phase 5.
  - **Phase 3 faite le 04/12** ([ADR-003](docs/here-creative-engine-v2/ADR-003.md), [captures](docs/here-creative-engine-v2/captures/phase3-chaine.jpg)) : skills dans le code (registre fermé), politique et budgets (express 1 concept, studio 3), sorties structurées avec une réparation, Art Director, Design Planner, Prompt Architect, chaîne complète jusqu'à l'aperçu PNG. Testée avec des fournisseurs simulés, puis un essai réel le 04/12 ([carte](docs/here-creative-engine-v2/captures/phase3-essai-reel.jpg) : 30 s, 3 appels Haiku 5.5 + 1 image, aucune réparation). Rien n'est branché dans l'interface. À faire : choisir le modèle (`CARD_STUDIO_LLM_MODEL`).
  - **Phase 4 faite le 04/12** ([ADR-004](docs/here-creative-engine-v2/ADR-004.md)) : contrôles techniques bloquants (contraste mesuré, QR lu aussi après compression WhatsApp), Art Critic sur l'aperçu (7 notes, score pondéré par le code, seuil 8), corrections bornées sur la spec (pas de nouvelle image pour un défaut typographique), meilleure version gardée, classement et doublons écartés. Calligraphie interdite pour les petites formules (défaut de l'essai réel). Essai réel du critique le 04/12 ([carte](docs/here-creative-engine-v2/captures/phase4-essai-reel.jpg)) : 41 s, 4 appels + 1 image, score 6,8 (critique plutôt sévère, seuil 8 à calibrer sur le benchmark de 24 briefs). Défauts du compilateur vus puis corrigés : bord visible du voile « centered » (remplacé par une bande fondue), « 1ER » en Cinzel (polices tout en capitales refusées pour les petites formules). Ensuite : phase 5 (jobs, StudioPanel, document natif).
  - Ordre (section 14 de la spécification) : audit du dépôt et feature flag ; contrats, layouts et compilateur ; agents ; critique et classement ; jobs et panneau Studio ; références visuelles ; mise en service progressive.
  - Remplace à terme les compléments prévus pour la V1 (essais des cartes IA ci-dessus, modèles par type, 1min.ai) : à revoir une fois l'audit fait.
- [ ] **Modèle économique**, à partir des coûts d'exploitation et des prix du marché.
  - Coûts : OpenRouter et Gemini (textes et images), WasenderAPI (numéros), hébergement (Dokploy, base, stockage des images), support humain (conseillère).
  - Marché : prix des faire-part et invitations numériques, des wedding planners et des services de confirmation de présence, en Côte d'Ivoire et en Afrique de l'Ouest.
  - À trancher : offre gratuite, prix par événement ou par invité, options payantes (relances à la demande, rappel la veille, cartes IA, numéros dédiés).
- [ ] **Retirer les tournures typiques de l'IA** dans les textes produits avec Claude Code : interface, messages WhatsApp, documentation et commentaires Interface, messages WhatsApp et documentation faits le 01/12 ; reste : les commentaires du code.
- [ ] **Audit de sécurité** : authentification et sessions, droits (organisateur, support, admin), jetons publics (`/i/`, `/scan/`), webhooks, fichiers importés (Excel, images, SVG), clés et secrets, en-têtes HTTP, dépendances.
- [x] **Landing page de la solution** (fait du 29 au 30/11 : `/` mène à la landing pour les visiteurs, au tableau de bord une fois connecté ; inscription et connexion sur la page) : page publique qui présente Here! aux organisateurs, distincte de la connexion.
  - Contenu : la promesse (« Vous invitez, Here! s'occupe du reste »), le parcours en étapes (créer, importer, la carte, WhatsApp, relances et appels, accueil au QR code), les types d'événements, la confidentialité, un appel à l'action vers l'inscription.
  - Dans l'identité Here! (`uiux/visual-identity/DESIGN.md`), maquettes et cartes existantes réutilisées comme visuels.
  - Sans prix tant que le **modèle économique** n'est pas tranché ; le statut des appels de la conseillère (inclus ou option) est à fixer avant d'en faire un argument.
  - Emplacement prévu pour la vidéo de présentation en motion design.
- [ ] **Motion design et publicités Facebook** : vidéos et visuels animés pour lancer la solution (formats Facebook et Instagram), dans l'identité Here!. Après la landing page : la vidéo de présentation y sera intégrée.
- [ ] **Support et appels de relance** (en dernier, mini-projet) :
  - **Améliorer les réponses du support** : qualité et justesse des réponses de l'agent `here-support` (Hermes), connaissance du produit, transmission à l'équipe (`[EQUIPE]`) quand il ne sait pas.
  - **Agent d'appels de relance** : un second agent qui reprend les appels programmés dans le système (table `calls`, invités en « Appel prévu », `events.call_reminders_enabled`) et appelle les invités au nom de l'hôte pour obtenir leur réponse, puis enregistre le résultat (joint, confirmé, décliné, à rappeler, injoignable) et la note.
  - À trancher : prestataire de téléphonie et de voix, langue et voix, annonce claire à l'invité qu'il parle à un assistant de Here!, horaires d'appel, nombre de tentatives, passage à un humain. La marque promet aujourd'hui « une vraie équipe qui appelle » (Mariam) : décider comment l'agent s'articule avec la conseillère.

## Moins urgent (le MVP fonctionne déjà)

### Plus tard

- [ ] **Optimisation de la landing page** (checklist du 02/12, à traiter **après la mise en service** : on rend d'abord Here! opérationnel). Liste complète, ordre de traitement et dépendances dans [docs/landing-optimisation.md](docs/landing-optimisation.md). Ordre :
  1. Galerie publique de cartes premium (acquisition).
  2. Démonstration sans inscription (conversion).
  3. Transparence tarifaire (décision d'achat) : attend le **modèle économique**.
  4. Témoignages et références clients (confiance) : viendront des premiers vrais clients, rien d'inventé.
  5. Offre dédiée aux professionnels (revenus récurrents).
- [ ] **Authentification OTP WhatsApp** à l'inscription et à la connexion. Pour l'instant : téléphone ou email + mot de passe. Prévoir une table `otp_codes` (code haché, expiration, nombre d'essais).
- [ ] **Scan à l'entrée, compléments** : mode hors connexion (liste sur l'appareil, synchronisation au retour du réseau, maquette `mobile-scan-hors-connexion`) ; code PIN en plus du lien ; « Appeler le responsable » (numéro de l'organisateur) ; entrée partielle quand une invitation compte plusieurs personnes.
- [x] **Limiter les tentatives de connexion** (fait le 29/10) : 5 échecs sur un compte ou 20 depuis une adresse IP en 15 minutes : suspension 15 minutes (aussi pour le « mot de passe actuel » du profil). Table `login_attempts`, gardée 24 h. Le frontend transmet l'adresse IP et le navigateur du visiteur à l'API.
- [x] **Mot de passe oublié** (fait le 29/10) : code à 6 chiffres par WhatsApp, valable 15 minutes, 5 essais, 3 codes par heure et par compte, 10 demandes par heure et par adresse IP ; tous les appareils déconnectés ensuite. Table `otp_codes`, réutilisable pour l'OTP à l'inscription. Pas d'envoi par e-mail (aucun service d'e-mail sur la plateforme).
- [ ] **Plusieurs lieux par événement** (Cérémonie, Réception… comme dans la maquette `backoffice-creation`) : aujourd'hui un seul lieu.
- [ ] **Fuseau horaire par événement** (Cotonou, Lomé…) : aujourd'hui tout est à l'heure d'Abidjan.
- [x] **Corriger une ligne dans l'aperçu d'import** et **ajouter, modifier ou retirer un invité à la main** (fait le 29/10) : lien « Corriger » sur chaque ligne de l'aperçu (vérifiée à nouveau, ou retirée) ; « Ajouter un invité » et « Modifier » sur la liste de l'événement, avec « Retirer de la liste » (confirmation). Numéro valide ou vide, doublons refusés ; un invité ajouté après la préparation des cartes reçoit la sienne.
- [x] **Nombre de personnes par invité** (fait le 30/10) : colonne « Nb pers. » à l'import (1 par défaut, 20 au plus, aussi dans le modèle Excel), champ dans le formulaire d'invité et la correction de l'aperçu, affiché dans la liste. L'invité indique sur sa page combien viendront ; **au scan, toutes les personnes confirmées entrent en une fois** (décision du 30/10), l'agent voit « 3 personnes entrent ».
- [x] **Personnaliser la carte** (fait le 30/10) : cartes automatiques avec **intitulé** et **palette** au choix ; **« Mon propre modèle »** : fond importé (recadré en 1080 × 1350), nom de l'invité et table / catégorie placés au doigt (taille, couleur, police), QR code à l'un des 5 emplacements, sceau Here! compact ; carte figée une fois les invitations parties. Reste : carte par catégorie (VIP…).
- [ ] **Modèles de cartes par type d'événement** (en cours, cahier des charges du 30/10) : données, définition JSON et moteur de rendu faits (4 formats, palettes, polices, ajustement du texte, alertes de contraste) ; **5 modèles avec photo** présentés en exemples dans la bibliothèque (31/10 : dot wax, anniversaire, festival, réunion, séminaire, photos de `uiux/assets/models-cards/`), catalogue dans `web/api/app/card_catalog`. Reste : choisir un modèle pour son événement et l'éditeur (photo, textes, couleurs), exports PNG / PDF, gestion des modèles dans le portail admin, visuels définitifs des fonds.
- [ ] **Éditeur de cartes (Creative Engine)** : intégré le 02/11, étape A, dans `web/frontend/src/creative-engine`. Voir son README.
  - **Fait.** La page Carte est l'éditeur (fusion du 02/11 : plus de carte automatique, de « Mon propre modèle » ni de bibliothèque à part). Valider la carte prépare aussi les cartes des invités.
    - Modèles 4:5, textes, formes, images, ornements.
    - Génération d'images par IA (`IMAGE_*`, désactivée par défaut).
    - Champs invité : nom, table, QR code avec le sceau Here!.
    - Sauvegarde sur le serveur, images retrouvées sur tout appareil.
    - « Valider la carte » : le décor et la mise en page passent à Satori pour la carte de chaque invité.
  - **Reste.**
    - Étape B, les recommandations de rendu graphique (`here--creative-engine/docs/10_recommandations.md`).
      - **Fait le 02/11 :**
        - **Effets** : ombre, contour et dégradé (or, or rose, argent, nuit) sur les textes, les formes et les images.
        - **Ajustement** de la taille d'un texte à la largeur de son cadre.
        - **20 polices** (OFL, 8 au départ, 12 ajoutées le 09/11), dont des calligraphies. Le nom de l'invité peut s'écrire en Great Vibes (Satori et API).
        - **Lisibilité** : contraste WCAG avec un bouton « Rendre lisible », et des couleurs proposées (palette du document et harmonies OKLCH).
      - **QR stylisé (fait le 02/11)** : points carrés, arrondis ou ronds, coins arrondis, couleur au choix. Le sceau reste blanc. La couleur doit atteindre un contraste de 4,5:1, vérifié aussi par l'API. Le sceau dessiné par Satori est relu avec jsQR en direct et avant la validation. Panneau « QR code » dans l'éditeur.
      - **SVG (fait le 02/11)** :
        - les ornements du catalogue et des modèles sont vectoriels, et les anciens WebP restent servis pour les cartes existantes ;
        - SVG importables, nettoyés par DOMPurify dans le navigateur et revérifiés par l'API, servis avec une CSP ;
        - « Teinte » d'une image SVG, avec une recoloration en OKLCH qui garde le modelé, à l'écran comme à l'export.
      - **Photo, côté navigateur (fait le 02/11)** :
        - cadrage avec « Cadrer sur le sujet » (smartcrop.js), zoom et position ;
        - médaillon (cadre, arrondi, ovale, arche) avec un fondu des bords ;
        - réglages (luminosité, contraste, couleurs, flou) et 6 ambiances, avec les filtres Konva ;
        - couleurs des photos proposées sous les champs couleur et dans le panneau QR.
      - **Reste, côté serveur, à décider** : détourage (rembg + BiRefNet) et agrandissement (Real-ESRGAN). Hébergement, mémoire et temps de calcul à valider dans une ADR.
    - Étape C, « sortir de l'ordinaire » : cartes proposées par l'IA (C1), aide à la mise en page (C3) ; la carte animée pour WhatsApp (C2) est mise de côté (décision du 02/11).
      - **C1 (fait le 02/11)** : bouton « Propositions » dans l'éditeur. L'IA (`CARD_AI_*`, OpenRouter ou compatible OpenAI) rend 3 chartes en JSON validé, composées par le moteur dans les modèles ; sans fournisseur, 3 chartes par type d'événement. Les noms et les nombres inventés sont refusés ; date, lieu, invité et QR viennent de Here!. Reste : connecteur 1min.ai direct (clé et documentation à fournir), essai avec une vraie clé.
      - **C3 (fait le 02/11)** : magnétisme au déplacement et au redimensionnement (bords et milieu de la page, marge de 44 px, autres éléments), guides affichés, Alt pour s'en passer ; section « Disposition » : aligner (sur la page pour un élément seul) et répartir à espaces égaux.
    - Ajustements du 02/11 (lots D) : D1 fait (thème, code couleur de 1 à 3 couleurs, « Dress code Libre » par défaut, à la création et à la modification ; repris par les cartes proposées). D2 fait (accueil de la carte : « Créer avec l'IA » d'abord, demande + données de l'événement → illustration sans texte (`IMAGE_*`), textes exacts posés par le moteur, sceau en bas à droite ; ou « Modèles Here! » gratuits remplis avec l'événement). D3 fait (pré-prompt par type d'événement dans `lib/card/imagePrompt.ts` ; 1 à 4 photos de référence dans le chat IA, réduites dans le navigateur, transmises à OpenRouter (`input_references`) ou Gemini ; avec photos, les personnes occupent la moitié haute et les textes passent en bas). D4 fait (sceau toujours en bas à droite : éditeur, modèles Douceur et Feuillage doré, rendu Satori ; nom de l'invité mesuré avec sa police et réduit pour tenir en entier dans la largeur réservée ; « Voir » ouvre la carte personnelle de l'invité, vérifiée).
    - **Modèles (fait le 02/11)** : les 6 modèles sont au format 4:5 et prévoient la place du nom de l'invité, de sa table et du sceau QR (à un emplacement de Satori). Un test vérifie qu'aucun texte ne les recouvre. Vignettes refaites depuis le rendu réel.
    - Tests d'interface et du canevas, restés dans le dépôt du moteur.
- [ ] **Cartes proposées et modifiées par IA** (à commencer simple, avec **1min.ai**) :
  - **génération** : à partir du type d'événement, des informations et des photos des hôtes (mariés, famille, organisateur), l'IA propose 2 ou 3 cartes ;
  - **modification** : retouches demandées en langage courant (« plus sobre », « texte plus court », « couleurs plus chaudes ») et ajustements directs (textes, palette, cadrage de la photo) avec aperçu immédiat ;
  - principe à garder : l'IA propose les réglages de la carte (modèle, palette, formule, textes, cadrage, éventuellement un fond décoratif), et le rendu actuel (Satori, `lib/card/render.tsx`) dessine la carte. Les noms, les dates, le QR code et le sceau Here! ne sont jamais dessinés par l'IA ;
  - un fond décoratif généré l'est une fois par événement et réutilisé pour tous les invités ;
  - garde-fous : pas de visages générés ni modifiés, portrait du défunt seulement recadré et en noir et blanc pour un hommage, photos utilisées uniquement pour la carte et supprimées avec l'événement ;
  - à vérifier avec 1min.ai : accès par API, modèles d'image et de texte disponibles, prix, conditions d'utilisation des photos envoyées ;
  - plus tard : nombre de propositions limité par événement, ou option payante.
- [x] **Page invité** (fait le 30/10) : **date limite de réponse** choisie par l'organisateur (formulaire de l'événement ; sinon jusqu'au début), affichée sur la page invité, respectée par les relances et « Relancer maintenant » ; **invitation ouverte** : première visite de la page notée (« Ouverte le … » dans la liste, « N ouvertes » dans Relances), sans compter les aperçus de lien de WhatsApp ou Facebook. Pas de limite d'appels sur `/i/<jeton>` : le jeton (24 octets aléatoires) ne se devine pas.
- [x] **Étape 4 « Les relances » : envoi WhatsApp avec WasenderAPI** (fait le 28/10) : envoi des cartes (image + lien ; sondage « Oui / Non » retiré le 29/10), relances automatiques, appels programmés pour la conseillère, webhooks (statuts, votes, messages des invités), worker avec cadence anti-blocage. Voir docs/SPECIFICATIONS.md.
- [ ] **Indicatifs pays** : aujourd'hui, un numéro local à 10 chiffres commençant par 0 est considéré comme ivoirien (+225), partout (`api/app/phone.py`) ; l'affichage et le masquage ne savent formater que le +225 (`frontend/src/lib/phone.ts`). À faire :
  - **inscription** : choix de l'indicatif (Côte d'Ivoire par défaut, puis Sénégal +221, Mali +223, Burkina Faso +226, Niger +227, Togo +228, Bénin +229, Guinée +224, Cameroun +237, France +33…) ;
  - **événement** : un pays par défaut pour l'import de la liste (un mariage à Dakar : numéros locaux en +221) ; colonne « Indicatif » facultative dans le fichier et le modèle Excel ;
  - **validation par pays** (longueur et format propres à chaque pays, par exemple avec la bibliothèque `phonenumbers`) au lieu de la seule règle ivoirienne ; garder le cas d'Excel qui supprime le 0 initial ;
  - **affichage et masquage** des numéros de tous les pays (« +221 77 •• •• 45 67 ») ;
  - **WhatsApp** : vérifier l'envoi WasenderAPI vers des numéros hors +225, et le rattachement des messages reçus (`cleanedSenderPn`) pour ces numéros ;
  - lier ce choix au **fuseau horaire par événement** (déjà dans la liste).
- [ ] **Relances à la demande, option payante** (« Relancer maintenant ») : déjà codée mais désactivée (`WHATSAPP_ON_DEMAND_REMINDERS=false`, bouton masqué, API en 403). Non incluse dans la phase de test. À faire :
  - **portail admin** : activer ou désactiver l'option par compte (ou par événement), au lieu de la variable globale ;
  - facturation de l'option (tarif, paiement, suivi des relances consommées).
- [ ] **Fréquence des relances par événement** : aujourd'hui, le calendrier est global (`WHATSAPP_REMINDER_DAYS_BEFORE`, standard offert : 7 jours avant). Plus tard : le régler depuis le portail admin, et proposer des relances supplémentaires en option.
- [ ] **WhatsApp, suite** :
  - plusieurs numéros d'envoi (un worker par numéro) pour aller plus vite ;
  - ~~écran de la conseillère~~ (fait le 30/10 : « Messages » du portail admin, rôle `support` ou admin ; file d'appels avec numéro, script et résultat qui met à jour la réponse de l'invité ; messages des invités à traiter) ;
  - lien d'un message libre (« On sera 3 ») vers la fiche de l'invité ;
  - surveiller la session WasenderAPI (webhook `session.status`) et prévenir si le numéro est déconnecté ;
  - ~~rappel la veille avec le QR code d'entrée~~ (fait le 30/10, **option payante** : activée compte par compte dans le portail admin, coupable par événement sur la page Relances ; la carte et le QR code renvoyés la veille à 10 h aux invités confirmés).

### Ajustements

- [x] **Choix de la carte** (fait le 30/10) : palettes de couleurs et intitulé modifiable ; import de son propre modèle (voir « Personnaliser la carte »).
- [x] **Retour vers l'événement** (fait le 29/10 : lien rouge « Retour à l'événement » sur la carte, l'import, l'aperçu de l'import, la modification, le contrôle d'accès et les relances) depuis les étapes (carte, import, modification) : un bouton retour simple, ou un lien plus visible (par exemple en rouge) vers l'événement.
- [x] **Encadré « L'événement » de la vue événement** (fait le 29/10 : grille de deux colonnes, valeurs sur une ligne, texte complet au survol) : rubriques **Type, Date, Heure de début, Durée, Lieu, Invités prévus, Dress code**.
  - Aucune valeur ne doit passer à la ligne.
  - L'encadré garde ses dimensions actuelles : il ne doit pas s'allonger.
  - Les données doivent y tenir de façon lisible. Une disposition des rubriques de gauche à droite convient.
- [x] **Supprimer un événement** (fait le 29/10, depuis la liste « Mes événements » du tableau de bord ; les envois en file sont supprimés avec l'événement) : supprime aussi tout ce qui lui appartient (catégories, invités, imports, cartes, invitations, liens de scan, entrées, messages et appels).
  - Action irréversible : boîte de dialogue de confirmation, selon DESIGN.md (« Supprimer l'événement Mariage Aya & Koffi ? », conséquence en une phrase, « Garder l'événement » à gauche, bouton rouge « Supprimer l'événement » à droite).
  - Point technique : `invitations.event_card_id` est en `ON DELETE RESTRICT`. Il faut vérifier que la suppression en cascade passe, ou supprimer explicitement dans le bon ordre.
- [x] **Bouton « Lancer les invitations » en bas de la liste des invités** (fait le 29/10) (vue de l'événement) : aujourd'hui, l'envoi WhatsApp se lance seulement depuis la page « Relances ». Le bouton doit apparaître quand des cartes sont prêtes, et mettre en file l'envoi des invitations (même action que « Envoyer N invitations » de la page Relances).
- [x] **Dates de relance choisies par l'organisateur** (fait le 29/10 : page Relances, jusqu'à 5 dates gratuites pendant la phase de test, retour au calendrier proposé ; le worker relance à ces dates, dès 8 h, seulement les invités sans réponse) : sur chaque événement, ajouter, modifier et retirer des dates de relance.
  - Si l'événement a lieu dans moins de 7 jours, la relance offerte (J-7) n'est plus possible : la page le dit et propose de choisir une autre date.
  - Reste à décider : faire payer les dates au-delà de la relance offerte (voir « Relances à la demande, option payante » et le portail admin).
- [x] **Vue « Mon profil »** (fait le 29/10 : coordonnées, structure, ville et pays, facturation, changement de mot de passe) (organisateur) : consulter et modifier ses informations (prénom, nom, téléphone, e-mail, mot de passe), et renseigner les informations du client utiles à la facturation et au support (par exemple : nom de l'entreprise ou de la famille, ville, adresse, informations de facturation, à préciser). Accès depuis le bloc du compte en bas de la barre latérale.
- [ ] **Portail admin** (équipe Here!, rôle `admin`) : côté serveur fait le 29/10 (API `/v1/admin`, commande `python -m app.admin`), tableau de bord fait le 29/10 (`/admin`, maquette de l'équipe) ; écrans Utilisateurs (liste, fiche, option « relances à la demande »), Événements et Réglages faits le 29/10 ; écran Messages (appels et messages des invités) fait le 30/10 ; reste Cartes (« Bientôt ») :
  - suivre les **utilisateurs** (comptes, date d'inscription, nombre d'événements, activité) ;
  - suivre les **événements** (statut, invités, cartes, invitations envoyées, réponses, entrées) ;
  - choisir le **prestataire d'envoi WhatsApp** sans redéployer : WasenderAPI, Diffuz ou l'API officielle Meta. Aujourd'hui, c'est la variable `WHATSAPP_PROVIDER` ; le connecteur est déjà interchangeable ;
  - y regrouper les réglages prévus pour le portail : options payantes par compte (relances à la demande), calendrier des relances, cadence d'envoi.
- [x] **Règles d'entrée au scan** (décidées et faites le 29/10) : seuls les invités qui ont **confirmé** entrent. Un invité qui a répondu **non** est refusé (écran rouge « Entrée refusée ») ; un invité **sans réponse** est compté absent et refusé de la même façon ; les « attendus » de l'écran de scan ne comptent que les confirmés. Le scan fonctionne **dès la création du lien**. **Événement annulé** : le scan est bloqué. Plusieurs personnes sur une invitation : toutes entrent au même scan (pas d'entrée partielle).
- [x] **« Une question ? »** (fait le 30/10) : discussion de l'organisateur (fenêtre sur la page floutée) avec un assistant branchable (`ASSISTANT_PROVIDER` : none, openai compatible, webhook), qui transmet à l'équipe s'il ne sait pas ; l'équipe répond dans le portail admin (Messages › Questions ?). Reste : brancher l'agent (Hermes / Nemotron) ou 1min.ai (connecteur à écrire avec sa documentation).
- [x] **Gérer les entrées et sorties** (décidé et fait le 30/10) : option de l'événement, **désactivée par défaut**, sur la page de l'événement. Désactivée : le scan dit seulement que l'invité fait partie de l'événement, à chaque scan (pas de « Déjà entré » ; le premier scan reste compté dans « arrivés / attendus »). Activée : chaque entrée est enregistrée, « Déjà entré » au 2e scan. Les règles d'entrée (confirmés seulement) valent dans les deux cas.
- [x] **Retours de navigation identiques** (fait le 29/10) : un seul style, celui de « Retour à l'événement » (lien rouge avec flèche, au-dessus du titre). « Retour au tableau de bord » sur la page de l'événement, la création d'un événement, la bibliothèque de cartes et le profil ; « Retour à l'événement » sur les étapes d'un événement. À garder pour tout nouvel écran (`components/back-link.tsx`).
- [ ] **Ajustement complet du branding de la solution**.
- [x] **Premier ajout d'invités : liste ou invité seul** (noté le 19/11, fait le 20/11) : une liste vide propose « Importer une liste » et « Ajouter un invité » côte à côte. L'ajout à la main demande prénoms, nom et numéro ; catégorie, position et nombre de personnes sont repliés avec leurs valeurs par défaut. « Ajouter et saisir un autre » enchaîne sur un formulaire vide et confirme l'invité précédent.

- [ ] **Connexion avec Google** (codée le 20/11, branche `connexion-google`) : « Continuer avec Google » sur la connexion et l'inscription (OpenID Connect, code + PKCE + nonce ; l'API échange le code et vérifie l'identité). Un compte Google retrouve son compte par son identifiant Google, sinon par la même adresse e-mail confirmée par Google, sinon il est créé. Numéro WhatsApp **facultatif** : proposé à la première connexion (« Plus tard »), modifiable dans « Mon profil » ; pas de mot de passe pour un compte Google.
  - Reste : renseigner `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` sur Dokploy, vérifier que `PUBLIC_APP_URL` vaut `https://web-here-ticketing.labis2ac.com`, puis essayer pour de vrai (nouveau compte, compte existant avec la même adresse, annulation).
  - **À décider : rattachement par e-mail.** Here! ne vérifie pas l'adresse e-mail à l'inscription. Quelqu'un pourrait créer un compte avec l'adresse d'une autre personne, puis le jour où celle-ci se connecte avec Google, elle arriverait dans ce compte dont l'auteur connaît le mot de passe. Parades : ne rattacher qu'après une connexion par mot de passe (« Relier Google » dans « Mon profil »), ou vérifier les adresses e-mail.
  - Tests de l'API avec base (`tests/test_google_login.py`) pas encore lancés (pas de PostgreSQL sur le poste).

### Point du 20/11 (remarques du 19/11)

- [ ] **Un nouvel import remplacerait l'ancienne liste** (constaté par l'organisateur) : à reproduire avec le fichier en cause. D'après le code, la confirmation **ajoute** les invités et écarte les doublons (même numéro, ou même nom sans numéro) ; seul l'aperçu non confirmé est remplacé. Un test le vérifie dans `api/tests/test_imports.py`, pas encore lancé (pas de PostgreSQL sur le poste). Pistes : une seconde liste qui reprend les mêmes personnes (doublons écartés, rien ne change), ou la version déployée.
- [x] **Aucun envoi en soirée, verrouillé** (fait le 20/11) : les envois s'arrêtent à 20 h au plus tard (`LATEST_SEND_HOUR`, `api/app/config.py`), même si l'environnement règle plus tard. Le portail admin refuse une fin après 20 h et un rappel la veille hors des heures d'envoi (il partirait sinon le jour de l'événement).
- [x] **Suivi d'une diffusion** (fait le 20/11) : la page Relances dit « Envoi en cours » ou « En attente du matin » avec le nombre de messages en file et l'heure de départ (« demain à partir de 8 h ») ; même indication sous « En file » et dans le message affiché après « Lancer les invitations » le soir.
- [x] **Logs du frontend** (fait le 20/11) : les fetch interrompus par Next.js à la fin d'un pré-rendu (`HANGING_PROMISE_REJECTION`) ne sont plus écrits comme « API injoignable » (`unstable_rethrow` dans `lib/api.ts`). Les vraies pannes de l'API restent tracées.
