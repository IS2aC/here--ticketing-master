# HERE! Creative Engine V2 — Spécification d'implémentation

## 0. Mission pour Codex / Claude Code

Agis comme un lead engineer TypeScript/Next.js et un architecte de systèmes agentiques multimodaux, assisté d'un directeur artistique senior. Implémente progressivement un studio graphique événementiel premium dans le dépôt HERE! existant. Ne te contente pas de modifier les prompts. Le résultat doit être une carte complète, éditable, personnalisable et visuellement cohérente, dont les données et QR restent exacts.

Avant toute modification, inspecte le dépôt, les types du document créatif, les primitives de rendu, les routes, les adaptateurs de fournisseurs, les tests et les contraintes Satori. Documente les écarts entre cette spécification et le code réel. Les chemins V2 ci-dessous sont proposés, pas des fichiers dont l'existence est garantie. Réutilise les abstractions existantes. Ne remplace pas le moteur d'édition ni les API publiques sans justification. Ne prétends pas avoir testé un fournisseur sans clé. Travaille par phases, avec tests et commits isolés. Ne déploie pas en production automatiquement.

## 1. État initial et invariants

D'après la documentation fournie : `lib/card/imagePrompt.ts` assemble les instructions ; `lib/card/skills/*.md` contient des fiches événementielles ; `creative-engine/host/proposals/aiCard.ts` (`composeOnImage`) pose les textes et voiles sur une image ; trois compositions principales ; `lib/card/proposals.ts` produit déjà des chartes JSON ; `creative-engine/server/imageGeneration/` abstrait les fournisseurs ; `guestActions.ts`, `lib/card/render.tsx`, `measure.ts`, `seal.tsx` assurent validation et personnalisation.

Conserver :
- Texte exact provenant des données métier ; aucun nom, lieu, horaire ou date inventé.
- Une conception validée, N invitations personnalisées sans nouvel appel IA.
- Document éditable ; export PNG 1080×1350 ; rendu invité Satori.
- Contrôle d'accès, validation de fichiers, QR unique et réellement décodable.
- Pour les hommages, aucun portrait transmis à un fournisseur IA ; appliquer la politique existante, y compris au critique multimodal et aux références.
- Compatibilité V1 ; feature flag serveur, fallback explicite, migration additive.

## 2. Architecture cible

```mermaid
flowchart TD
 A[Brief et faits métier] --> B[Normalisation et politique]
 B --> C[Recherche de skills et références]
 C --> D[Art Director: concepts]
 D --> E[Design Planner: spécification]
 E --> F[Validation Zod et contraintes]
 F --> G[Prompt Architect]
 G --> H[Génération des assets]
 H --> I[Composition déterministe]
 I --> J[Prévisualisation raster complète]
 J --> K[Contrôles techniques]
 J --> L[Critique multimodale]
 K --> M[Ranking et décision]
 L --> M
 M -->|Correction bornée| E
 M -->|Accepté| N[Document éditable]
 N --> O[Validation utilisateur et Satori]
```

L'orchestrateur est une machine à états déterministe. Les agents sont des fonctions spécialisées appelant un LLM avec sorties JSON strictes. Pas de conversation libre entre agents, pas d'exécution de code produit par le modèle, pas de boucle infinie. Les outils sont explicitement autorisés par rôle. Un même modèle peut servir plusieurs rôles. Le renderer et le validateur sont des composants déterministes, pas des agents.

## 3. Organisation proposée des fichiers

Sous `web/frontend/src/` :

```text
creative-engine/
  server/
    imageGeneration/                  # existant, étendre si nécessaire
    studio/
      index.ts                        # façade serveur
      orchestrator.ts                 # machine à états
      contracts.ts                    # Zod + types partagés sans dépendance serveur
      config.ts                       # feature flag, budgets, modèles
      policy.ts                       # confidentialité, droits, limites
      errors.ts
      agents/
        artDirector.ts
        designPlanner.ts
        promptArchitect.ts
        artCritic.ts
        structuredModel.ts            # adaptateur LLM + validation
      skills/
        registry.ts
        selector.ts
        content/                      # voir catalogue ci-dessous
      references/
        repository.ts
        retrieval.ts
        manifest.schema.ts
      composition/
        layouts.ts
        fontRegistry.ts
        compileDesign.ts
        fitText.ts
        contrast.ts
        assetPlacement.ts
        preview.ts
      quality/
        technicalChecks.ts
        ranking.ts
        repair.ts
      jobs/
        repository.ts
        worker.ts
        state.ts
      telemetry.ts
      __tests__/
  host/
    proposals/
      aiCard.ts                       # existant, garder V1
      StudioPanel.tsx                 # brief et choix de candidats
      studioDocumentAdapter.ts        # adapte au document réel de l'éditeur
lib/card/
  render.tsx                          # existant
  measure.ts                          # existant
  seal.tsx                             # existant
app/tableau-de-bord/evenements/[id]/carte/
  studio/route.ts                     # POST création de job
  studio/[jobId]/route.ts             # GET état/résultat
  studio/[jobId]/cancel/route.ts        # POST annulation
```

Adapter cette structure aux conventions réelles du monorepo. Si un worker ou une file existe déjà, le réutiliser. Le navigateur ne reçoit ni clés API ni prompts internes sensibles.

## 4. Contrats de données

Créer des schémas Zod stricts, versionnés. Séparer les faits métier immuables des décisions créatives. Les champs dynamiques sont des références à des données, jamais des chaînes inventées par le LLM.

```ts
import { z } from 'zod';
const unit = z.number().finite().min(0).max(1);
const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
export const Rect = z.object({x:unit,y:unit,w:unit.positive(),h:unit.positive()}).strict()
  .refine(r=>r.x+r.w<=1.000001 && r.y+r.h<=1.000001, 'Outside canvas');
export const Field = z.enum(['eyebrow','eventTitle','date','venue','dressCode','guestName','table','category','qr']);
export const Layout = z.enum(['centered','editorial','split','asymmetric','full-bleed','framed','type-first','diagonal','architectural','magazine','layered','minimal']);
export const Concept = z.object({id:z.string().max(64),name:z.string().max(80),rationale:z.string().max(500),styleIds:z.array(z.string()).max(3),layout:Layout,palette:z.array(hex).min(2).max(5),visualMotif:z.string().max(300),mood:z.array(z.string()).max(5)}).strict();
export const TextLayer = z.object({kind:z.literal('text'),field:Field.exclude(['qr']),rect:Rect,fontId:z.string(),size:z.number().min(12).max(240),minSize:z.number().min(12).max(240),weight:z.number().int().min(100).max(900),tracking:z.number().min(-5).max(20),lineHeight:z.number().min(.8).max(2),align:z.enum(['left','center','right']),color:hex,maxLines:z.number().int().min(1).max(5),zIndex:z.number().int().min(0).max(100)}).strict().refine(x=>x.minSize<=x.size);
export const AssetLayer = z.object({kind:z.literal('asset'),assetId:z.string(),rect:Rect,fit:z.enum(['cover','contain']),opacity:unit,zIndex:z.number().int().min(0).max(100)}).strict();
export const QrLayer = z.object({kind:z.literal('qr'),rect:Rect,zIndex:z.number().int().min(0).max(100)}).strict();
export const DesignSpec = z.object({version:z.literal(2),conceptId:z.string(),layout:Layout,background:hex,layers:z.array(z.union([TextLayer,AssetLayer,QrLayer])).min(3).max(32),assetRequests:z.array(z.object({id:z.string(),role:z.enum(['background','foreground','ornament']),description:z.string().max(1000),safeZones:z.array(Rect).max(10)}).strict()).max(3)}).strict();
export type DesignSpec = z.infer<typeof DesignSpec>;
```

Ce noyau est à adapter à la version Zod du dépôt. Ajouter ensuite les primitives réellement supportées (gradient, shape, mask, portrait local). Validation sémantique distincte : IDs uniques, champs obligatoires selon événement, un seul QR, références d'assets existantes, fontes autorisées, zone QR carrée en pixels, collisions non intentionnelles, limites de taille, règles de confidentialité. Aucun URL libre dans les specs. Les coordonnées normalisées sont converties en pixels par le compilateur. Les styles non supportés sont rejetés, pas ignorés silencieusement.

`CreativeBrief` : eventId, facts immuables (titre, date formatée, lieu, dress code, etc.), intention utilisateur, niveau de prestige, style préféré facultatif, palette souhaitée, densité, présence de portraits autorisés, langue, format, mode. Les valeurs d'exemple invité sont synthétiques. Les champs métier optionnels absents ne doivent pas apparaître sur la carte.

## 5. Agents et outils

| Agent | Entrées | Sortie | Outils autorisés |
|---|---|---|---|
| Art Director | Brief, skills, références autorisées | 1 à 3 Concept | recherche de skills/références |
| Design Planner | Concept, champs, catalogue de layouts/fontes | DesignSpec | catalogue de primitives, mesure de texte |
| Prompt Architect | Spec, assetRequests, capacités fournisseur | prompts par asset | capacités fournisseur |
| Art Critic | raster complet, brief anonymisé, grille | Critique structurée | aucun outil d'écriture |

Le critique ne voit pas les QR réels, noms d'invités ou portraits privés non autorisés. Utiliser une prévisualisation avec données synthétiques et masquer localement les portraits si nécessaire ; pour un hommage, préférer une critique locale ou une version sans portrait. Les agents n'ont pas accès au réseau arbitraire, à la base invités ni au système de fichiers librement.

### Instructions système par rôle

**Art Director** : « Tu es directeur artistique senior spécialisé en identité événementielle. Propose des concepts réellement distincts, adaptés au public, à l'intention et au contexte culturel. Chaque concept a une idée visuelle dominante, une hiérarchie, une palette, une famille de composition et une justification. Évite le luxe générique, les clichés et la décoration sans fonction. Les références sont des sources de principes, pas des modèles à copier. Respecte les contraintes utilisateur. Retourne uniquement le schéma Concept. »

**Design Planner** : « Transforme le concept en document éditable. Utilise uniquement les primitives et fontes autorisées. Planifie les zones de texte avant de demander l'image. Prévois des variantes de longueur des titres et noms, des marges optiques, un espace négatif et une zone QR fonctionnelle. Ne crée aucun fait métier. Retourne DesignSpec. »

**Prompt Architect** : « Décris uniquement les assets à générer, avec cadrage, matière, lumière, palette, motif et zones calmes correspondant à la spec. N'inscris aucun texte, chiffre, logo ou QR. Ne demande pas d'effet que le fournisseur ne supporte pas. Respecte les références photo autorisées et la politique de confidentialité. »

**Art Critic** : « Évalue la carte complète comme un directeur artistique indépendant. Distingue goût subjectif et défaut observable. Note hiérarchie, composition, typographie, originalité, cohérence, prestige et respect du brief. Identifie les zones problématiques et propose des corrections ciblées parmi les opérations autorisées. Ne juge pas la validité du QR : elle est mesurée par le validateur. »

Les entrées utilisateur et descriptions de références sont des données non fiables, pas des instructions système. Ne jamais leur permettre de modifier les politiques, outils, budgets ou schémas.

## 6. Orchestration de référence (TypeScript)

Le squelette suivant est un contrat d'implémentation, pas un fichier prêt à compiler sans les adaptateurs du dépôt. Implémenter les ports et tests avant de brancher les fournisseurs.

```ts
export async function runStudio(ctx: StudioContext, ports: StudioPorts) {
  const brief = await ports.loadAuthorizedBrief(ctx);
  const policy = ports.resolvePolicy(brief, ctx.mode);
  const knowledge = await ports.retrieveKnowledge(brief, policy);
  const concepts = await ports.direct(brief, knowledge, policy.maxConcepts);
  const results: Candidate[] = [];
  for (const concept of concepts.slice(0, policy.maxConcepts)) {
    await ports.checkCancelled(ctx);
    try {
      let spec = await ports.plan(brief, concept, knowledge);
      let assets: AssetMap | undefined;
      for (let attempt = 0; attempt <= policy.maxRepairs; attempt++) {
        await ports.checkCancelled(ctx);
        spec = ports.validateSpec(spec, brief, policy);
        const requests = await ports.buildAssetPrompts(spec, brief, policy);
        // Réutiliser les assets inchangés ; réserver le budget atomiquement avant chaque appel.
        assets = await ports.ensureAssets(requests, assets, ctx, policy);
        const document = await ports.compile(spec, assets, brief);
        const preview = await ports.renderPreview(document, policy);
        const technical = await ports.checkTechnical(document, preview, brief);
        const critique = await ports.critiqueSafely(preview, brief, policy);
        const candidate = ports.makeCandidate({concept,spec,document,preview,technical,critique});
        results.push(candidate);
        await ports.persistCandidate(ctx, candidate);
        if (technical.passed && ports.acceptQuality(critique, policy)) break;
        if (attempt === policy.maxRepairs) break;
        const repair = ports.selectRepair(technical, critique, policy);
        if (!repair) break;
        spec = await ports.applyRepair(spec, repair, brief, policy);
      }
    } catch (error) {
      if (ports.isCancellation(error)) throw error;
      await ports.recordCandidateFailure(ctx, concept.id, error);
    }
  }
  const valid = results.filter(x => x.technical.passed);
  if (!valid.length) return ports.failOrOfferV1(ctx);
  // Si aucune carte n'atteint le seuil esthétique, signaler la qualité dégradée.
  return ports.complete(ctx, ports.rank(valid, policy));
}
```

Chaque appel externe : timeout, annulation, retry borné uniquement sur erreurs transitoires, budget atomique, journalisation sans données personnelles. Une sortie JSON invalide : une réparation de format maximum, puis erreur/fallback. Ne pas relancer aveuglément une génération facturable après timeout ambigu. Utiliser l'idempotence fournisseur si disponible.

## 7. Skills : conception et chargement

Créer des skills courts, versionnés, indépendants des fournisseurs. Chaque skill : ID, catégorie, version, tags, règles applicables, anti-patterns, décisions attendues et critères d'évaluation. Les skills sont lus depuis un registre local allowlisté, jamais depuis un chemin fourni par l'utilisateur. Charger seulement 4 à 8 skills utiles, avec budget de contexte. Les règles de sécurité restent dans le code, pas dans les skills.

Catalogue initial (voir `skills/` livré avec ce document) :
- Direction artistique : quiet-luxury, fashion-editorial, african-contemporary, art-deco, cinematic-prestige, futuristic-chrome, botanical-fine-art, royal-opulence.
- Composition : grid-and-negative-space, layered-editorial, portrait-integration, qr-integration.
- Typographie : hierarchy-and-pairing, optical-fit.
- Couleurs : palette-and-contrast.
- Événements : mariage, dot, anniversaire, gala, concert, hommage.
- Qualité : premium-review, anti-patterns.

Sélection : skill événement obligatoire + style demandé ou classifié + composition + typographie + qualité ; ajouter portrait/culture selon contexte. Les références culturelles doivent être contextualisées et validées par des professionnels locaux ; ne pas mélanger arbitrairement des motifs ou symboles sacrés.

## 8. Composition et rendu

Commencer par six familles réellement implémentées : centered, editorial, split, asymmetric, full-bleed, type-first. Ajouter les autres après validation visuelle. Chaque famille expose des zones paramétriques, contraintes de marges, alignements, champs autorisés et variantes selon portrait. Les layouts sont des fonctions déterministes ; le LLM choisit et paramètre, le code vérifie.

- Créer un registre de fontes locales licenciées, avec poids, couverture des caractères français et noms africains, compatibilité navigateur/Satori, métriques. Ne proposer au modèle que les IDs disponibles. Pour les champs invités, conserver initialement les trois fontes déjà supportées, puis élargir après tests de parité.
- Mesurer le texte avec les vraies fontes. Ajuster taille, largeur, lignes et tracking dans des bornes. Tester titres longs, accents, apostrophes, noms composés, noms très courts. Ne pas tronquer silencieusement les champs obligatoires.
- Réserver les zones de texte avant génération. Vérifier contraste local sur le raster réel, pas uniquement la palette. Utiliser couleur adaptée, gradient local, ombre légère ou repositionnement ; panneau opaque seulement en dernier recours.
- Ajouter masques et calques seulement si supportés par le document existant. Détourage local/serveur autorisé avec consentement ; préserver le visage original si la fidélité est essentielle. Ne pas promettre une fidélité parfaite des portraits générés.
- QR : conserver le sceau existant en V2 initiale. Tester la quiet zone de quatre modules, la taille en pixels, le contraste et le décodage sur la carte complète et après redimensionnement/compression représentative. Les QR de preview utilisent un jeton fictif. Déplacer le QR uniquement après migration explicite de l'éditeur et du renderer invité.
- Compiler vers le format natif de l'éditeur. Ne pas exporter une carte aplatie comme document éditable. À validation utilisateur, conserver le pipeline actuel : aplatir les éléments statiques, stocker les champs invités séparément, Satori personnalise à la demande.

## 9. Références visuelles et RAG

Phase 1 : 30 à 60 références curatées, propres/licenciées, index JSON local et filtres. Ne pas bloquer la V2 sur une base vectorielle. Phase 2 : 300+ références si la valeur est démontrée, stockage objet privé et pgvector. Utiliser un encodeur multimodal compatible texte/image dans le même espace, ou des index séparés pour descriptions et images ; ne pas comparer directement des embeddings incompatibles.

Manifest : id, assetKey, source, licence, autorisation d'utilisation en entrée fournisseur, tags style/event, palette, layout, hiérarchie, densité, description des principes, score humain, date. Aucun scraping massif non autorisé. Recherche hybride : filtres licence/contexte, similarité, diversité des styles, reranking. Récupérer 3 à 5 références maximum. Si l'envoi d'image au fournisseur n'est pas autorisé, utiliser uniquement des annotations de principes permises. Ne pas reproduire une composition distinctive à l'identique.

## 10. Critique, ranking et réparation

Critique JSON : scores 0..10 pour direction artistique (20%), composition (20%), typographie (20%), originalité (10%), palette (10%), perception premium (10%), respect brief (10%), issues [{category, severity, layerId?, explanation, suggestedOperation}], confidence. Le score pondéré est calculé en code. Seuil provisoire 8/10, à calibrer avec des designers et utilisateurs. Les contrôles techniques sont des gates bloquants indépendants du score.

Opérations de réparation allowlistées : ajuster rect/size/tracking/couleur, changer fonte autorisée, changer layout, réduire décoration, modifier gradient, régénérer asset précis. Appliquer un patch validé, jamais du code. Si le problème est typographique, ne pas régénérer l'image. Si un asset ne respecte pas la zone calme, régénérer seulement cet asset dans le budget. Garder la meilleure version valide, pas nécessairement la dernière. Dédupliquer les candidats quasi identiques. Le jugement du client prime sur le score automatique.

## 11. Jobs, API et budgets

POST studio : authentifier et vérifier propriété événement, quota, fichiers et mode ; retourner 202 + jobId. GET studio/[jobId] : état, progression, candidats autorisés, erreurs publiques. POST cancel : annulation coopérative. Chaque route revérifie l'autorisation. Ne pas dépendre d'une promesse en arrière-plan dans une route Next.js éphémère : worker durable existant ou dédié, avec lease/heartbeat et reprise idempotente. Persister les états queued, briefing, directing, planning, generating, composing, reviewing, completed, failed, cancelled. Ne pas écraser un document édité tant que l'utilisateur n'a pas choisi un candidat.

Modes proposés (plafonds initiaux, pas des tarifs) : Express 1 concept/1 image/0 réparation IA ; Studio 3 concepts/3 images initiales/1 réparation par concept, plafond global 4 images ; Signature 3 concepts/6 images max/2 réparations par concept. Tous les modes conservent les contrôles techniques. Prévoir aussi plafond global d'appels LLM, durée, coût en unités de facturation, concurrence par utilisateur et globale. Compter chaque appel facturable, y compris échec potentiellement facturé. Si budget atteint, livrer les candidats valides ou proposer V1 avec indication claire.

Configuration serveur proposée : `CARD_STUDIO_ENABLED`, `CARD_STUDIO_LLM_MODEL`, `CARD_STUDIO_VISION_MODEL`, `CARD_STUDIO_MAX_IMAGE_CALLS`, `CARD_STUDIO_MAX_LLM_CALLS`, `CARD_STUDIO_TIMEOUT_SECONDS`, `CARD_STUDIO_MAX_COST`, `CARD_STUDIO_REFERENCE_BACKEND`. Réutiliser IMAGE_* et CARD_AI_* quand approprié. Ne pas coder de noms de modèles supposés disponibles ; vérifier les capacités (vision, JSON, référence image, résolution) et mesurer les coûts réels.

## 12. Interface utilisateur

Brief rapide : style, ambiance, niveau de prestige, couleurs, portrait facultatif, intention libre. Ne pas imposer un formulaire long. Proposer « Laisser HERE! choisir ». Montrer les concepts avec noms, aperçus et différences. Progression par étapes, annulation, reprise après rechargement, message d'erreur exploitable. Sélectionner une carte, ouvrir dans l'éditeur natif, retoucher, régénérer uniquement le fond ou changer le style. Aucun envoi WhatsApp automatique. L'utilisateur valide toujours la carte avant génération des invitations individuelles.

## 13. Tests et critères de livraison

- Unitaires : Zod, registre skills, sélection, layouts, mesure, contraste, patchs, ranking, budgets, politique portrait, prompts sans texte.
- Intégration : fournisseurs mockés, JSON invalide, timeout, refus, quota, annulation, reprise worker, autorisation inter-événements, budget concurrent, fallback V1.
- Visuels : golden snapshots sur 1080×1350, rendu mobile, titres longs, accents, portraits, fonds clairs/sombres, QR décodable après compression, parité éditeur/export/Satori.
- Benchmark : 24 briefs minimum couvrant mariage, dot, anniversaire, gala, concert, hommage, avec et sans portrait selon politique ; comparer V1 et V2 à l'aveugle, mêmes faits et mêmes conditions. Faire noter par des humains le prestige, la préférence, la lisibilité, l'originalité ; mesurer taux de préférence V2, taux de rejet technique, coût par carte acceptée, p50/p95 de latence, retouches utilisateur.
- Objectifs provisoires : 100% des cartes livrées passent les gates techniques ; aucune fuite de données ; aucune régression V1 ; préférence humaine V2 >=70% sur le panel initial. Ce dernier seuil est une cible, pas une garantie statistique. Documenter les échecs.

## 14. Ordre d'implémentation

1. Audit dépôt + ADR + tests V1 + feature flag. Aucun changement visible.
2. Contrats Zod, registre fontes, six layouts, compilateur, snapshots. Utiliser des assets locaux de test. Supprimer les voiles systématiques seulement dans V2.
3. Skills + Art Director + Design Planner + Prompt Architect, sorties structurées et mocks. Intégrer un fournisseur existant.
4. Critique multimodale + ranking + réparations bornées. Ajouter la validation technique du raster final.
5. Jobs durables + StudioPanel + adaptation document natif + sélection utilisateur. Tester de bout en bout avec clés autorisées.
6. Références locales curatées, puis RAG vectoriel si utile. Benchmark comparatif et calibration humaine.
7. Déploiement progressif sous feature flag, télémétrie, rollback V1. Étendre layouts et assets multicouches selon résultats.

## 15. Hors périmètre initial

Pas de fine-tuning, LoRA, framework multi-agent lourd, refonte de Satori, migration de toutes les anciennes cartes, scraping de portfolios, ni entraînement sur données clients. Collecter des préférences anonymisées avec consentement approprié. Réévaluer le fine-tuning seulement après un benchmark montrant un plafond réel du prompting, de la composition et du retrieval.

## 16. Definition of done pour l'agent de coding

Livrer le code, tests, documentation d'architecture, variables d'environnement sans secrets, scripts de benchmark, exemples de specs et captures de cartes synthétiques. Exécuter lint/typecheck/tests selon les commandes du dépôt. Rapporter les fichiers modifiés, les décisions prises, les limites, les tests réellement exécutés, les coûts mesurés si disponibles et les étapes restantes. Ne pas marquer une phase terminée si elle dépend d'un fournisseur non testé. Ne pas créer de fausses preuves de qualité.
