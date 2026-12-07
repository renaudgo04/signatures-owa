# Fiche Chrome Web Store

## Fichiers
| Élément | Fichier |
|---|---|
| Paquet | `npm run package` → `dist/signatures-owa-<version>.zip` |
| Icône (128 × 128, illustration 96 px) | `icone-store-128x128.png` |
| Captures (1280 × 800) | `capture-1` à `capture-5` |
| Petite vignette (440 × 280) | `vignette-440x280.png` |
| Grande bannière (1400 × 560) | `banniere-1400x560.png` |

Les captures utilisent une entreprise fictive (« Horizon Conseil ») : aucune donnée réelle.

## Informations
- **Catégorie** : Productivité › Outils · **Langue** : français
- **Résumé** (132 car. max.) : Plusieurs signatures HTML pour Outlook Web App (OVH) : prénom variable, images intégrées, synchro avec le compte Google.

## Description
Signatures OWA ajoute un bouton « Choisir la signature » dans la fenêtre de rédaction d'Outlook Web App hébergé chez OVHcloud (*.mail.ovh.net).

• Un seul modèle pour toute l'équipe : les balises {{prenom}}, {{nom}}, {{fonction}}, {{email}}, {{telephone}} et {{initiales}} se remplissent selon la personne choisie.
• Importez votre signature HTML existante : le prénom et la fonction sont remplacés par des balises, les couleurs sont intégrées pour Outlook et Gmail, le mode sombre est conservé.
• Images intégrées : logo, bannière et icônes sont enregistrés dans l'extension, sans hébergement externe.
• Raccourci : tapez //AB dans un message pour insérer la signature correspondante.
• Infos communes, blocs conditionnels, plusieurs modèles, aperçu en direct.
• Synchronisation avec le compte Google connecté à Chrome, import / export.
• Logiciel libre (licence MIT), code source sur GitHub. Aucune donnée envoyée à un serveur, aucune publicité, aucun traceur.

Signatures OWA est un projet indépendant, non affilié à Microsoft ni à OVHcloud.

## Objectif unique
Insérer des signatures HTML choisies par l'utilisateur dans les e-mails rédigés dans Outlook Web App.

## Justification des autorisations
- **storage** : enregistrer les modèles, l'équipe, les infos communes et les images (chrome.storage.sync) et les réglages de l'ordinateur (chrome.storage.local).
- **https://*.mail.ovh.net/*** : afficher le bouton dans le webmail et insérer la signature dans le message en cours de rédaction.
- **Autorisations d'hôte facultatives (https://\*/\*, http://\*/\*)** : demandées uniquement quand l'utilisateur clique sur « Intégrer les images », et seulement pour le site qui héberge ses images, afin de les télécharger une fois et de les enregistrer dans l'extension.

## Code distant
Non : tout le code est inclus dans le paquet.

## Pratiques de confidentialité
- Données collectées : aucune.
- Certifications : pas de vente, pas d'usage hors objectif unique, pas d'évaluation de solvabilité.
- URL des règles de confidentialité : https://renaudgo04.github.io/signatures-owa/confidentialite.html
