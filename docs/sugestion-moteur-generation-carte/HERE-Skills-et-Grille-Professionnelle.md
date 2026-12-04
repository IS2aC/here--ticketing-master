# HERE! — Standard créatif pour les invitations

## Ce que j’ai pu auditer

`noter.html` est le formulaire de notation à l’aveugle, pas le fichier des images : 22 duels, 44 références JPG de 1080 × 1350, via `aveugle/1-a.jpg` à `aveugle/22-b.jpg`. Je peux juger le protocole, pas attribuer de notes aux visuels originaux sans le dossier. Le contrôle « l’enverriez-vous telle quelle ? » est à conserver : une invitation peut séduire et rester pénible à utiliser. Ajoute une note de lisibilité sur téléphone, sépare adéquation au brief et sophistication visuelle, puis mesure le scan dans un contrôle technique indépendant.

## 01 — Neuf modèles pour démarrer

| Événement | Direction de la collection | Place de l’image | Traitement de l’accès |
|---|---|---|---|
| Mariage | Lumière d’ivoire | Les mariés au premier plan, arche en haut, noms sur le bord du portrait | Cartouche ivoire aligné aux informations |
| Dot | Terre & Héritage | Portrait distinct des deux personnes, familles mises en avant ; motif géométrique générique de démonstration | Sceau à double filet, contrasté |
| Anniversaire | Chapitre 30 | Portrait asymétrique façon couverture de magazine ; âge en grand | Souche claire à effet perforé |
| Séminaire | Forum Horizon | Typographie franche ; zone graphique à remplacer par le logo validé si demandé | Badge d’accréditation bordé |
| Autre / Gala | La Nuit des possibles | Composition noir et ivoire, arc en filigrane, titre centré | Cartel sombre en pied |
| Concert privé | Fréquence Privée | Onde sonore et titre façon affiche ; prévoir une variante photo d’artiste | Souche visible comme sur un billet |
| Festival | Échos d’Abidjan | Typographie et formes signalétiques ; cycle de couleurs par jour possible | Pass journée dans un bandeau cobalt |
| Funérailles | En mémoire de Jean-Marc | Priorité au nom ; portrait réel possible si la famille le souhaite | Rien par défaut ; accès séparé si requis |
| Baptême | Une lumière nouvelle | Motif doux et espace négatif ; photo facultative | Rien par défaut ; accès séparé si requis |

La galerie est un fichier HTML autonome : les trois portraits sont fictifs et remplaçables localement. Le QR encode uniquement `HERE-DEMO-01` à `HERE-DEMO-07` selon le modèle ; il ne confirme aucune présence et ne donne accès à aucun événement. Sur la carte d’un invité, « À présenter à l’accueil » est une instruction différente de « Confirmer ma présence ». Ne jamais employer un libellé pour l’autre.

## 02 — Skills à donner à l’agent

| Skill | Décision attendue | Rejet ou repli |
|---|---|---|
| `01-event-art-direction` | Extraire l’ambiance, le public et le degré de formalité. Proposer des silhouettes de composition différentes, pas seulement des recolorations. Traiter les références comme des indications de style. | Refuser le « prestige » automatique dorures + paillettes. Choisir une direction et l’expliquer en une phrase. |
| `02-photo-editorial` | Priorité à la photo fournie avec permission. Enregistrer le cadrage et vérifier tous les visages. Utiliser une zone séparée pour le texte si le fond est chargé. | Ne pas régénérer le visage d’un invité ou hôte. Si résolution/cadrage insuffisant : photo encadrée plus petite, autre photo ou variante sans photo. Pas de portrait fictif en production. |
| `03-cultural-specificity` | Pour une dot, confirmer la tradition, noms et ordre des familles, les motifs ou tissus précis avec l’organisateur. | Ne pas mélanger des traditions ni présenter un motif générique comme authentique. Sans référence : palette sobre, géométrie neutre. |
| `04-typography-and-copy` | Un titre dominant, puis date et lieu, puis accès. Prévoir accents, apostrophes, caractères manquants, nom long et tronquage interdit pour les champs obligatoires. | Résoudre par recomposition, largeur ou variante, pas en réduisant tout indéfiniment. Données incertaines = demander ou signaler, jamais inventer. |
| `05-ticket-composition` | Réserver dès la maquette le bloc assigné à `none`, `checkin` ou `rsvp`. Choisir cartouche, sceau, badge ou souche en fonction du style et du rôle. | Pas de QR sur visage, texture, timbre opaque ou motif. Sur mobile, si le lien et le code sont tous deux utiles, séparer l’action cliquable et le titre d’accès. |
| `06-mobile-and-export` | Composer en 4:5 et valider à 360 px, avec un export cible 1080 × 1350 pour ce format. Tester lisibilité sur le fichier effectivement partagé, pas seulement dans l’éditeur. | Si composition ou QR échoue au petit format, retoucher ou passer à une autre variante avant envoi. |
| `07-visual-critique` | Noter une petite sélection à partir des rendus complets, citer le défaut et proposer une seule correction prioritaire par itération. | Maximum deux retouches automatiques par carte ; si un contrôle bloquant persiste, demander une validation humaine. |

### Contrat minimal et ordre du pipeline

1. Valider `EventBrief` : catégorie, titre, noms, date, heure, fuseau, lieu, message, référence visuelle, photo autorisée, mode d’accès. Garder les textes utilisateur séparés des consignes de l’agent.
2. Produire deux `DesignSpec` avec compositions réellement différentes ; pour les événements à portrait, prévoir un repli sans photo et un cadrage par variante. Garder la photo, les textes et l’accès dans trois calques éditables séparés.
3. Le moteur de composition, pas le LLM, place les textes structurés, génère les QR et contrôle débordements, valeurs obligatoires et cohérence numérique. Les tâches d’art direction et de critique peuvent commencer sous forme de deux appels structurés, sans ajouter un agent pour chaque skill.
4. Noter les rendus valides, sélectionner une direction, puis personnaliser et exporter **par invité**. Revalider les cas extrêmes de longueur, d’accents et de cadrage avant le lot.
5. Associer l’export à l’invitation et au résultat QA. Bloquer l’envoi si le QR attendu ne correspond pas ou si le rendu masque une information essentielle.

```json
{
  "eventType": "wedding",
  "layout": "portrait_arch",
  "fallbackLayout": "monogram_arch",
  "photo": { "source": "user_asset", "focus": [0.5, 0.35], "keepAllFacesVisible": true },
  "layers": ["photo", "event_fields", "personalized_access"],
  "access": { "mode": "checkin", "carrier": "ivory_cartouche", "payloadSource": "server" },
  "exports": [{ "format": "jpeg", "width": 1080, "height": 1350 }]
}
```

Pour une version sans contrôle d’accès, l’agent doit pouvoir choisir `access.mode = none` et rendre un autre pied de carte, pas laisser un trou. Pour le vrai contrôle d’accès, produire côté serveur un identifiant opaque lié à l’invitation ; ne pas encoder nom ou numéro de téléphone. Vérifier côté serveur si l’entrée est admissible, déjà enregistrée ou révoquée. Dans WhatsApp, proposer aussi un lien cliquable au besoin : un QR d’accès visible sur le téléphone n’est pas un remplacement de ce lien.

### QR : décorer le cadre, pas le code

- Matrice foncée, fond clair opaque, sans rotation ni logos sur les modules. Réserver une bordure blanche d’au moins **quatre modules sur les quatre côtés**. Le filet, la perforation et le monogramme restent en dehors de cette bordure.
- Générer la matrice avec une bibliothèque dédiée, de préférence en SVG, puis veiller à ce que l’export raster ne déforme pas les modules. Pas de QR généré par le modèle d’image.
- Décoder le fichier entier, pas seulement le carré original avant export. Faire des essais terrain après envoi WhatsApp, sur Android et iPhone, avec les appareils d’accueil et, si nécessaire, sur papier. Le test local de cette collection utilise un JPEG réduit et recompressé ; il ne remplace pas ces essais terrain.
- Si le scan échoue, augmenter l’espace utile, raccourcir l’identifiant si possible, simplifier le cadre ou déplacer l’accès sur une souche distincte. Ne jamais faire un compromis sur la lecture pour gagner un effet visuel.
- Source : [DENSO WAVE — zone de marge QR](https://www.qrcode.com/en/howto/code.html/index.html).

## 03 — Grille de notation professionnelle

**Bloquant, oui/non** : les données obligatoires sont exactes et lisibles, aucune coupe de visage ou de texte, la photo et les éléments culturels sont validés, le code attendu est décodé après export et correspond à la bonne invitation. Si un blocage est présent, l’état est « non envoyable », quel que soit le score esthétique.

| Critère | Pondération | Ce que j’attends d’un 5/5 |
|---|---:|---|
| Direction artistique / fidélité au brief | 25 % | L’événement et son ton se reconnaissent immédiatement, sans effets génériques. |
| Hiérarchie et typographie | 25 % | À 360 px, on trouve les noms, la date et le lieu sans zoom ni hésitation. |
| Photo ou composition sans photo | 20 % | Le regard sait où aller ; cadrage intentionnel, personne masquée, visuel non interchangeable. |
| Intégration fonctionnelle | 20 % | Accès lisible et intégré au rythme de la carte ; ou absence d’accès assumée. |
| Finition et cohérence | 10 % | Alignements, respiration, orthographe, retours à la ligne et espaces cohérents. |

Pour chaque duel : noter A puis B à l’aveugle, relever **un défaut concret par carte**, cocher « je l’enverrais telle quelle », choisir A/B/égalité. Une note de 3 signifie « acceptable à retoucher », et 1 « défaut évident ». Comparer les versions sur les mêmes données, avec la même photo, le même canal et les mêmes dimensions.

### Mon premier test HERE!

Commence par trois briefs : mariage éditorial avec photo du couple, dot avec les familles et une référence culturelle validée, anniversaire à portrait + âge. Pour chacun, tester un nom long et une photo moins facile à recadrer. C’est le meilleur moyen de vérifier que le moteur sait **composer** avec des données réelles avant d’investir dans un fine-tuning ou une galerie volumineuse. Une fois les JPG d’origine récupérés, rejouer les trois cas à l’aveugle avec la V1 et la nouvelle direction.
