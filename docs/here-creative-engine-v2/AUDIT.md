# Creative Engine V2 : audit du dépôt (phase 1)

Audit du 03/12/2026, fait sur `main` (`4f15d13`). Il compare la spécification ([IMPLEMENTATION.md](IMPLEMENTATION.md)) au code réel de `web/frontend`. Les décisions qui en découlent sont dans [ADR-001.md](ADR-001.md).

Base de départ : `npx vitest run` passe (24 fichiers, 288 tests) et `npx tsc --noEmit` passe aussi. Aucun code n'a été modifié pendant l'audit.

## 1. Le pipeline V1 tel qu'il tourne

Deux chemins mènent à une carte, tous deux ouverts depuis `CardStartPanel.tsx` (page Carte).

**« Créer avec l'IA » (image)**
1. Le navigateur envoie la demande de l'organisateur (600 caractères au plus) et 0 à 4 photos à `POST carte/generer` (`app/tableau-de-bord/evenements/[id]/carte/generer/route.ts`).
2. La route recharge l'événement par la session (`getEvent`), calcule les faits (`cardFacts`, `lib/card/proposals.ts`) et assemble le prompt (`cardImagePrompt`, `lib/card/imagePrompt.ts`) : direction artistique tirée de la fiche du type (`lib/card/skills/<type>.md`, partie « Illustration »), demande, thème, couleurs, tenue, lieu, moment, description, et la consigne de composition (zone calme au centre, coin du QR dégagé).
3. `imageGenerationService()` appelle le fournisseur (`IMAGE_*` : OpenRouter, Gemini ou compatible OpenAI). **Un seul appel, synchrone**, dans la requête HTTP. Une seule génération à la fois par serveur (`inFlight`).
4. Le navigateur reçoit l'image et la compose avec `composeOnImage` (`host/proposals/aiCard.ts`) : image plein cadre, **voile blanc à 90 % systématique** et trois mises en page fixes (`centre`, `photos`, `portrait`) aux coordonnées écrites en dur. Les couleurs des textes sont ensuite corrigées pour le contraste sur le voile.

**« Modèles Here! » et propositions (chartes)**
1. `POST carte/propositions` → `proposeCharters` : un LLM (`CARD_AI_*`, Claude Haiku via OpenRouter par défaut) rend trois chartes JSON (direction, composition, palette, polices, textes d'accroche), validées par `charterSchema` (Zod, sortie structurée stricte).
2. Les textes sont vérifiés (`groundedTexts`) : un nom ou un nombre absent des faits fait remplacer le texte par celui des règles. Sans fournisseur ou en cas d'échec, `fallbackCharters` prend le relais.
3. Le navigateur applique la charte à l'un des **6 modèles intégrés** (`COMPOSITIONS`, `compose.ts`).

**Validation et invitations**
- `validateCard` (`host/guestActions.ts`) vérifie le contraste du QR sur le sceau, puis relit le sceau dessiné par Satori (`sealIsScannable`), enregistre, **exporte le décor dans le navigateur** (Konva, PNG 1080 × 1350, sans les champs invité) et l'envoie avec la mise en page (`CardLayout`) à `POST carte/valider`, qui passe à l'API Python.
- Chaque carte d'invité est dessinée ensuite par Satori (`lib/card/render.tsx`) : décor + nom, table, QR. Aucun appel IA.

## 2. Invariants de la spécification : où ils tiennent

| Invariant | État dans le code | Test existant |
|---|---|---|
| Texte exact tiré des données | Faits calculés côté serveur ; l'image est demandée sans texte (`NO_TEXT_INSTRUCTION`) ; textes du LLM filtrés par `groundedTexts` | `proposals.test.ts` (« refusent un nom ou un nombre inventé », « n'écrit rien pour un fait absent ») |
| Une carte validée, N invitations sans IA | Décor figé + `CardLayout` → Satori | Indirect seulement (`composition d'une carte… prête pour Satori`) |
| Document éditable, export 1080 × 1350 | `CreativeDocument` (preset `social-4-5`), export Konva | `factories`, `presets`, `serialize` |
| QR unique et décodable | Contraste ≥ `QR_MIN_CONTRAST` + relecture jsQR du sceau, **dans le navigateur** | `qr.test.ts` : style seulement, **pas de décodage sur la carte complète** |
| Aucun portrait d'hommage envoyé à l'IA | Refus dans la route `generer` si type `funerailles` et fichiers joints ; le portrait est posé par `composeOnImage` | `imagePrompt.test.ts` (prompt) ; **la règle de la route n'est pas testée** |
| Contrôle d'accès | `getEvent` passe par la session (API Python) | Côté API |
| Validation des fichiers | Signature des images (`sniffImageType`), taille, nombre, SVG refusé | `references.test.ts` |

Trois invariants ne sont protégés par aucun test : le refus du portrait d'hommage dans la route, le décodage du QR sur la carte complète, et « aucun appel IA à la validation ». La phase 1 doit les couvrir avant toute refonte.

## 3. Écarts entre la spécification et le code

### 3.1 Rendu raster côté serveur : absent (écart majeur)
La spécification fait composer, prévisualiser, contrôler et critiquer la carte **sur le serveur** (étapes I à L du schéma). Dans le dépôt, le document créatif n'est rendu que **dans le navigateur** (Konva, `export/exportDocument.ts`). Le serveur ne sait dessiner que le sous-ensemble Satori (`CardLayout` : décor plat + 3 champs invité).

Conséquence : un orchestrateur serveur ne peut ni voir la carte complète, ni la donner au critique, ni mesurer le contraste sur le raster réel. C'est la décision structurante de la V2 (voir ADR, décision 3).

### 3.2 Jobs durables : rien côté Next
Tout est synchrone dans la requête HTTP aujourd'hui. Le seul worker durable est `api/app/worker.py` (Python, file WhatsApp en base). Le Next tourne en conteneur long (Dokploy, sortie standalone) : une promesse en arrière-plan survivrait à la requête, mais pas à un redémarrage. La spécification interdit de s'y fier.

### 3.3 Contrats : la spécification ne colle pas au document réel
- `DesignSpec` utilise des coordonnées normalisées et ses propres primitives. Le `CreativeDocument` réel travaille en px du document (1080 × 1350), avec `text`, `image` (crop, mask `rect|rounded|ellipse|arch`, réglages photo, teinte SVG) et `shape` (dégradé linéaire à deux couleurs, ombre, contour). Le compilateur devra produire ce format, pas l'inverse.
- Le dépôt a déjà Zod **4.6** et un précédent de sortie structurée stricte (`z.toJSONSchema(proposalsSchema)`). On suit ce modèle.
- `Field` de la spécification inclut `eyebrow`, `category`. Le document réel connaît trois emplacements invité (`guest-name`, `guest-table`, `guest-qr`) ; les autres textes sont des `TextElement` ordinaires. À aligner.

### 3.4 Types d'événements
L'application en compte 12 (`lib/event-types.ts`). Les skills V2 n'en couvrent que 6, dont deux noms différents : `hommage` (= `funerailles`) et `concert` (= `concert_prive`). `gala` n'existe pas comme type. Il faut une table de correspondance et un repli pour baptême, brunch, retrouvailles, réunion, séminaire, festival, autre. Les fiches V1 (`lib/card/skills/*.md`, 12 types) restent utilisables pour ce repli.

### 3.5 Polices
- Éditeur : 23 familles (`editor/fontCatalog.ts`).
- Satori : Poppins, Playfair Display, Great Vibes, Inter (`lib/card/fonts.ts`). Le nom de l'invité est limité à trois de ces polices (`GUEST_FONTS`).
- La spécification demande un registre avec métriques, couverture des caractères et compatibilité Satori. Rien de tel n'existe ; `opentype.js` est déjà en dépendance pour la mesure (`lib/card/measure.ts`).

### 3.6 Mises en page
La V1 a 3 mises en page codées en dur pour l'image IA et 6 modèles fixes pour les chartes. La spécification demande 6 familles **paramétriques** (centered, editorial, split, asymmetric, full-bleed, type-first). Rien n'est réutilisable tel quel ; `domain/document/placement.ts` et `editor/layoutAids.ts` peuvent servir de briques.

### 3.7 Critique multimodale et vision
Aucun appel vision dans le dépôt. `CARD_AI_*` sert à du texte seulement. Les capacités réelles du modèle (vision, JSON strict, coût) restent à vérifier avec une clé.

### 3.8 Budget et concurrence
Le seul garde-fou est `inFlight` (une génération à la fois **par serveur**, tous utilisateurs confondus). Pas de quota par utilisateur, pas de compteur de coût. La V2, avec 3 à 6 images par carte, ne peut pas garder ce verrou global.

### 3.9 Ce qui existe et se réutilise
- Adaptateurs d'image (`server/imageGeneration/`), avec timeout, annulation, codes d'erreur, validation des références.
- Mise en forme des faits (`cardFacts`) et vérification des textes (`groundedTexts`).
- Contraste (`editor/colors.ts` : `readableColor`, `backgroundBehind`, `contrastRatio`).
- Schéma, validation et migrations du document (`domain/schema/`).
- Pipeline de validation + Satori : inchangé en V2, comme le veut la spécification.

## 4. Risques relevés en passant

- **Verrou global `inFlight`** : avec deux organisateurs actifs, le second reçoit « busy ». Sans gravité aujourd'hui (peu d'utilisateurs), bloquant pour la V2.
- **Voile systématique** : la V1 pose toujours un voile blanc à 90 % sur l'image. La spécification veut le supprimer seulement en V2.
- **Hommage** : la règle « pas de portrait à l'IA » est vérifiée dans la route, pas dans le service d'image. Un futur appelant (agent, critique) pourrait la contourner. En V2, la politique doit vivre dans `policy.ts` et être appelée par chaque port qui sort une image.
- **Relecture du QR** dans le navigateur seulement : une carte générée côté serveur devra avoir son propre contrôle (jsQR est déjà en dépendance).

## 5. Fin de la phase 1 (03/12)

- ADR-001 accepté.
- Tests ajoutés pour les trois invariants qui n'en avaient pas :
  - `app/tableau-de-bord/evenements/[id]/carte/generer/route.test.ts` : hommage, une photo jointe est refusée sans appeler le fournisseur ; avec un portrait, aucune image ne part et le prompt réserve le médaillon.
  - `lib/card/render.test.tsx` : le QR d'une carte d'invité rendue par Satori sur un décor chargé se relit sur la carte entière, puis après réduction à 720 px et JPEG qualité 60 (QR classique et stylisé).
  - `lib/card/invitations-sans-ia.test.ts` : la validation n'appelle que l'API Here!, et trois cartes d'invités sont dessinées sans aucun appel réseau sortant.
- Flag `CARD_STUDIO_ENABLED` (`creative-engine/server/studio/config.ts`, faux par défaut), documenté dans `web/.env.example` et `web/docker-compose.yml`. Rien ne le lit encore : aucun changement visible.
- `sharp` ajouté en dépendance de dev (déjà présent via Next) pour lire les PNG dans les tests.
- Résultat : 28 fichiers, 298 tests ; `tsc --noEmit` passe.

Prochaine étape : phase 2, en commençant par le spike du rendu Konva dans Node.
