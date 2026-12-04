# Banc d'essai V1 / V2 : résultats

## Préférence humaine (à l'aveugle)

- Comparaisons : 20 (V2 9, V1 6, égalité 5)
- Préférence V2 sur les comparaisons tranchées : **60 %** (objectif provisoire : 70 %)

## Par version

| | V1 | V2 |
|---|---|---|
| Cartes produites | 24 / 24 | 24 / 24 |
| Contrôle technique raté | 0 | 0 |
| Taux de rejet | 0 % | 0 % |
| Latence p50 / p95 | 14.8 s / 22.1 s | 30.3 s / 36.4 s |
| Appels LLM / images (total) | 24 / 24 | 91 / 11 |
| Par carte acceptée | 1 / 1 | 3.79 / 0.46 |
| Note moyenne du critique | 6.26 | 6.46 |
| Note humaine moyenne (1-5) | 1.61 | 1.67 |
| Jugées envoyables | 30 % | 42 % |

## Calibration du critique

- Corrélation de rang critique / humain (Spearman) : 0.07
- Seuil actuel : 8
- Seuil qui sépare le mieux « envoyable » et « pas envoyable » : **5.4** (exactitude équilibrée 55 %, sur 17 envoyables et 30 non)

Échantillon petit : un repère pour régler le seuil, pas une preuve statistique.
