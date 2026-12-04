# Landing page : optimisation (checklist du 02/12/2026)

> **Fusionné le 04/12/2026 dans [landing-plan.md](landing-plan.md)**, le plan à suivre. Ce document reste comme source.

**Statut : à traiter après la mise en service.** On rend d'abord Here! opérationnel, puis on reprend cette liste. L'entrée correspondante est dans [TODO.md](../TODO.md).

## Ordre de traitement

| Priorité | Élément | Impact attendu |
|---|---|---|
| 1 | Galerie publique de cartes premium | Acquisition |
| 2 | Démonstration sans inscription | Conversion |
| 3 | Transparence tarifaire | Décision d'achat |
| 4 | Témoignages et références clients | Confiance |
| 5 | Offre dédiée aux professionnels | Revenus récurrents |

## Ce qui dépend d'autres chantiers

Relevé en confrontant la liste au produit et aux décisions déjà prises :

- **Tarifs (priorité 3)** : bloqué par le **modèle économique**, qui n'est pas tranché (TODO). La landing est aujourd'hui volontairement sans prix. Il faut aussi connaître les moyens de paiement retenus et le coût des envois WhatsApp.
- **Témoignages, statistiques, logos de partenaires (priorité 4)** : il n'en existe pas encore. Ils viendront des premiers vrais clients ; rien ne doit être inventé, comme la liste le rappelle.
- **Types d'événements** : la liste cite baby shower, soirée privée, conférence et gala, qui ne sont pas des types du produit aujourd'hui (`web/frontend/src/lib/event-types.ts` : mariage, dot, baptême, funérailles, anniversaire, brunch, retrouvailles, réunion, séminaire, concert privé, festival, autre). Soit on les ajoute au produit, soit la galerie et les pages SEO s'en tiennent aux types existants.
- **Galerie de 30 à 50 modèles (priorité 1)** : l'éditeur et la bibliothèque existent, mais le nombre de modèles finis est loin de 30. Il faut produire des modèles, et des visuels de fond définitifs (TODO : « visuels définitifs des fonds »).
- **Démonstration sans inscription (priorité 2)** : l'éditeur, la page invité et le scan existent ; il faut un événement fictif public, isolé des vraies données, et l'inscription demandée seulement au moment d'enregistrer.
- **Gestion multi-événements pour les professionnels (priorité 5)** : un organisateur peut déjà avoir plusieurs événements, mais pas d'équipe ni de compte agence. À vérifier avant d'en faire un argument.
- **« Créé avec HERE! » sur les invitations gratuites** : à confronter à la règle de marque « la carte appartient à l'hôte, Here! n'y apparaît que dans le sceau » (`uiux/visual-identity/DESIGN.md`). La mention pourrait aller dans le sceau plutôt que sur la carte.
- **Appels de la conseillère** : toujours pas un argument tant que leur statut (inclus ou option) n'est pas fixé.
- **Vidéo promotionnelle** : les 5 vidéos courtes du chantier publicité existent (hors dépôt, `~/branding-project/here!/ads/`) ; une vidéo de 30 à 60 s pour la landing reste à faire.
- **Pages légales** (confidentialité, CGU, mentions légales) : à rédiger, idéalement avec un juriste ; elles comptent aussi pour l'ouverture, pas seulement pour la landing.

---

## La checklist complète (telle que reçue)

# HERE! — Optimisation de la landing page

## Objectif

Améliorer la conversion des visiteurs en utilisateurs,
renforcer la crédibilité de HERE! et construire une
identité premium autour de l'expérience événementielle.

Conserver la signature :
« Vous invitez. HERE! s'occupe du reste. »

## P0 — Éléments prioritaires

### 1. Hero section

- [ ] Renforcer l'impact émotionnel du titre principal.
- [ ] Clarifier immédiatement la proposition de valeur.
- [ ] Ajouter un carrousel de cartes d'invitation premium.
- [ ] Présenter plusieurs types d'événements.
- [ ] Ajouter un CTA principal : « Créer mon invitation ».
- [ ] Ajouter un CTA secondaire : « Voir la démonstration ».
- [ ] Montrer un aperçu concret du résultat final.
- [ ] Éviter de centrer la communication sur les mariages.

### 2. Galerie publique de cartes

- [ ] Créer une galerie accessible sans inscription.
- [ ] Présenter entre 30 et 50 modèles premium.
- [ ] Ajouter des filtres par catégorie :
  - Mariage
  - Dot et mariage traditionnel
  - Anniversaire
  - Baptême
  - Baby shower
  - Soirée privée
  - Conférence
  - Séminaire
  - Gala
  - Concert et festival
- [ ] Ajouter des collections par direction artistique.
- [ ] Permettre de prévisualiser chaque carte.
- [ ] Ajouter un bouton « Utiliser ce modèle ».
- [ ] Présenter les capacités de personnalisation par IA.

### 3. Démonstration interactive

- [ ] Permettre de découvrir HERE! sans inscription.
- [ ] Proposer un événement fictif de démonstration.
- [ ] Simuler la création d'une invitation.
- [ ] Montrer l'expérience du destinataire sur mobile.
- [ ] Simuler une confirmation de présence (RSVP).
- [ ] Montrer le tableau de bord de l'organisateur.
- [ ] Simuler la validation d'un QR code.
- [ ] Permettre de tester la personnalisation d'une carte.
- [ ] Demander l'inscription uniquement au moment
      de sauvegarder ou d'utiliser la création.

### 4. Tarification

- [ ] Ajouter une section tarifaire transparente.
- [ ] Distinguer les offres particuliers et professionnels.
- [ ] Afficher les prix en FCFA.
- [ ] Présenter les fonctionnalités de chaque formule.
- [ ] Préciser les limites du nombre d'invités.
- [ ] Préciser les crédits de génération IA.
- [ ] Préciser les coûts d'envoi WhatsApp.
- [ ] Présenter les éventuels frais supplémentaires.
- [ ] Afficher les moyens de paiement disponibles.
- [ ] Ajouter un CTA pour chaque offre.

### 5. Preuves sociales et crédibilité

- [ ] Ajouter des témoignages de véritables clients.
- [ ] Présenter des événements réalisés avec HERE!.
- [ ] Ajouter des photographies d'événements réels.
- [ ] Présenter des retours de wedding planners.
- [ ] Présenter des retours d'agences événementielles.
- [ ] Afficher les statistiques réelles de la plateforme :
  - Nombre d'événements organisés.
  - Nombre d'invitations envoyées.
  - Nombre de confirmations reçues.
  - Nombre d'organisateurs.
- [ ] Ajouter les logos des véritables partenaires.

Ne jamais inventer de témoignages, de partenaires
ou de statistiques.

## P1 — Renforcement marketing

### 6. Section problèmes / solutions

Présenter les difficultés rencontrées par les
organisateurs et les réponses apportées par HERE!.

- [ ] Gestion manuelle des invités avec Excel.
- [ ] Envoi individuel des invitations sur WhatsApp.
- [ ] Absence de confirmation de présence.
- [ ] Relances manuelles chronophages.
- [ ] Difficultés de gestion des accompagnants.
- [ ] Confusion à l'entrée des événements.
- [ ] Difficultés de personnalisation des invitations.

Mettre en avant les bénéfices :
gain de temps, sérénité, élégance et contrôle.

### 7. Section expérience complète

Présenter visuellement le parcours de bout en bout.

- [ ] Création de l'événement.
- [ ] Création de la carte d'invitation.
- [ ] Importation de la liste des invités.
- [ ] Personnalisation nominative des invitations.
- [ ] Distribution des invitations.
- [ ] Confirmation de présence.
- [ ] Relances automatiques.
- [ ] Contrôle des accès le jour J.
- [ ] Consultation des statistiques.

Utiliser des captures réelles du produit plutôt
que de simples illustrations génériques.

### 8. Section intelligence artificielle

- [ ] Présenter le moteur de création de cartes.
- [ ] Montrer des exemples de prompts et leurs résultats.
- [ ] Présenter plusieurs styles graphiques.
- [ ] Montrer la personnalisation nominative.
- [ ] Montrer des créations avant/après personnalisation.
- [ ] Ajouter un CTA « Créer avec l'IA ».

### 9. Section dédiée aux professionnels

- [ ] Créer une page dédiée aux wedding planners.
- [ ] Créer une page dédiée aux agences événementielles.
- [ ] Créer une page dédiée aux entreprises.
- [ ] Présenter les avantages de la gestion multi-événements,
      si cette fonctionnalité est disponible.
- [ ] Présenter les offres professionnelles.
- [ ] Ajouter un formulaire de demande de démonstration.
- [ ] Ajouter un CTA « Devenir partenaire HERE! ».

### 10. Vidéo promotionnelle

- [ ] Intégrer une vidéo publicitaire de 30 à 60 secondes.
- [ ] Présenter les difficultés de l'organisateur.
- [ ] Montrer la découverte de HERE!.
- [ ] Mettre en avant les invitations personnalisées.
- [ ] Montrer les confirmations automatiques.
- [ ] Montrer la fluidité de l'accueil des invités.
- [ ] Terminer sur l'émotion de l'événement.
- [ ] Utiliser plusieurs contextes événementiels.
- [ ] Ajouter des sous-titres.
- [ ] Optimiser le chargement de la vidéo.

### 11. Section FAQ

Répondre notamment aux questions suivantes :

- [ ] Combien coûte HERE! ?
- [ ] Puis-je tester gratuitement la plateforme ?
- [ ] Les invités doivent-ils installer une application ?
- [ ] Comment sont envoyées les invitations ?
- [ ] Puis-je importer un fichier Excel ?
- [ ] Puis-je personnaliser chaque invitation ?
- [ ] Comment fonctionne la confirmation de présence ?
- [ ] Comment fonctionne le QR code ?
- [ ] Puis-je gérer les accompagnants ?
- [ ] Quels types d'événements sont compatibles ?
- [ ] Comment mes données sont-elles protégées ?
- [ ] Quels moyens de paiement sont acceptés ?
- [ ] Comment contacter le support ?

## P2 — Acquisition et référencement

### 12. Pages SEO spécialisées

- [ ] /mariage
- [ ] /dot
- [ ] /anniversaire
- [ ] /bapteme
- [ ] /baby-shower
- [ ] /conference
- [ ] /seminaire
- [ ] /invitation-whatsapp
- [ ] /invitation-ia
- [ ] /invitation-qr-code
- [ ] /gestion-invites
- [ ] /modeles
- [ ] /professionnels
- [ ] /tarifs

Chaque page doit disposer de :
- [ ] Un titre SEO unique.
- [ ] Une meta description.
- [ ] Un contenu adapté au cas d'usage.
- [ ] Des exemples de cartes correspondantes.
- [ ] Des liens internes.
- [ ] Un CTA de conversion.

### 13. Blog et ressources

- [ ] Guides d'organisation événementielle.
- [ ] Conseils pour créer des invitations.
- [ ] Conseils pour gérer les invités.
- [ ] Checklist de préparation d'événements.
- [ ] Tendances graphiques.
- [ ] Modèles gratuits téléchargeables.
- [ ] Études de cas clients.

### 14. Acquisition virale

- [ ] Ajouter la mention « Créé avec HERE! »
      sur les invitations des offres gratuites.
- [ ] Ajouter un lien discret « Créer mon événement ».
- [ ] Mettre en place un programme de parrainage.
- [ ] Permettre le partage des modèles publics.
- [ ] Optimiser les aperçus de liens sur WhatsApp.
- [ ] Créer des visuels Open Graph adaptés.

## P3 — UX/UI et qualité technique

### 15. Design et expérience utilisateur

- [ ] Conserver une identité visuelle cohérente.
- [ ] Adopter une direction artistique premium.
- [ ] Améliorer la hiérarchie typographique.
- [ ] Harmoniser les espacements.
- [ ] Éviter la surcharge visuelle.
- [ ] Utiliser des animations fluides et subtiles.
- [ ] Présenter des captures réalistes du produit.
- [ ] Optimiser intégralement la version mobile.
- [ ] Respecter les préférences de mouvement réduit.
- [ ] Vérifier les contrastes et l'accessibilité.
- [ ] Ajouter un CTA fixe sur mobile si pertinent.

### 16. Navigation

- [ ] Accueil.
- [ ] Fonctionnalités.
- [ ] Modèles.
- [ ] Comment ça marche.
- [ ] Professionnels.
- [ ] Tarifs.
- [ ] Ressources.
- [ ] Connexion.
- [ ] Créer mon événement.

### 17. Confiance et sécurité

- [ ] Politique de confidentialité.
- [ ] Conditions générales d'utilisation.
- [ ] Mentions légales.
- [ ] Informations de contact.
- [ ] Gestion du consentement.
- [ ] Explication du traitement des données des invités.
- [ ] Informations sur la conservation des données.
- [ ] Informations sur la sécurité des paiements.
- [ ] Contact du support via WhatsApp ou formulaire.

### 18. Performance et référencement technique

- [ ] Optimiser les images en WebP ou AVIF.
- [ ] Mettre en place le lazy loading.
- [ ] Réduire les ressources JavaScript inutiles.
- [ ] Optimiser les Core Web Vitals.
- [ ] Ajouter sitemap.xml.
- [ ] Ajouter robots.txt.
- [ ] Configurer les URL canoniques.
- [ ] Ajouter les métadonnées Open Graph.
- [ ] Ajouter les données structurées pertinentes.
- [ ] Configurer Google Search Console.
- [ ] Utiliser un nom de domaine commercial dédié.

### 19. Analytics et suivi des conversions

- [ ] Installer un outil d'analyse d'audience.
- [ ] Mesurer les clics sur les CTA.
- [ ] Mesurer les consultations de modèles.
- [ ] Mesurer les démarrages de démonstration.
- [ ] Mesurer les inscriptions.
- [ ] Mesurer les créations d'événements.
- [ ] Mesurer les conversions payantes.
- [ ] Mesurer les abandons du tunnel.
- [ ] Identifier les sources d'acquisition.
- [ ] Configurer les campagnes avec des paramètres UTM.
- [ ] Respecter les exigences de confidentialité.

## Structure cible de la landing page

1. Header / Navigation
2. Hero section avec carrousel de cartes
3. Réassurance et chiffres clés réels
4. Problématiques des organisateurs
5. Proposition de valeur HERE!
6. Galerie de cartes premium
7. Démonstration de création par IA
8. Comment ça marche
9. Expérience des invités
10. Gestion et automatisation des invitations
11. Contrôle des accès et tableau de bord
12. Cas d'usage événementiels
13. Vidéo promotionnelle
14. Offre destinée aux professionnels
15. Témoignages et études de cas
16. Tarification
17. FAQ
18. CTA final
19. Footer

## Contraintes générales

- Conserver la charte graphique existante.
- Réutiliser les composants existants lorsque possible.
- Ne pas casser les fonctionnalités actuelles.
- Ne pas inventer de fonctionnalités disponibles.
- Ne pas inventer de données commerciales.
- Privilégier les bénéfices plutôt que la technologie.
- Concevoir une expérience mobile-first.
- Adapter la communication au marché africain.
- Ne pas limiter HERE! aux mariages.
- Maintenir un rendu premium et professionnel.
- Éviter une landing page inutilement longue.
- Prioriser la conversion et la simplicité du parcours.
