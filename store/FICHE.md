# Publier sur le Chrome Web Store, champ par champ

Tableau de bord : https://chrome.google.com/webstore/devconsole
Bouton **Nouvel élément** (ou, pour une mise à jour, ouvrir l'élément existant › **Paquet › Importer un nouveau paquet**).

## 1. Paquet
Envoyer `signatures-owa-3.0.0.zip` (créé avec `npm run package`, dans `dist/`).
À chaque nouvelle version : augmenter `version` dans `extension/manifest.json`, refaire le zip, l'envoyer.

## 2. Onglet « Fiche Play Store » (Store listing)

**Description** (copier tel quel) :

```
Signatures OWA ajoute un bouton « Choisir la signature » dans la fenêtre de rédaction d'Outlook Web App hébergé chez OVHcloud (*.mail.ovh.net). Le webmail ne gère qu'une seule signature : avec l'extension, toute l'équipe partage un modèle HTML et chacun choisit son prénom en un clic.

• Un seul modèle pour toute l'équipe : les balises {{prenom}}, {{nom}}, {{fonction}}, {{email}}, {{telephone}} et {{initiales}} se remplissent selon la personne choisie.
• Importez votre signature HTML existante : le prénom et la fonction sont remplacés par des balises, les couleurs sont intégrées pour Outlook et Gmail, le mode sombre est conservé.
• Images intégrées : logo, bannière et icônes sont enregistrés dans l'extension, sans hébergement externe.
• Raccourci : tapez //AB puis Espace dans un message pour insérer la signature de la personne dont le raccourci est AB.
• Infos communes (adresse générale, téléphone…), blocs conditionnels, plusieurs modèles, aperçu en direct.
• Dans une réponse, la signature se place au-dessus du message cité ; choisir une autre signature remplace la précédente.
• Synchronisation avec le compte Google connecté à Chrome, import et export en fichier.
• Guide à télécharger pour faire créer sa signature par une IA (ChatGPT, Claude, Gemini…), prêt à importer.

Logiciel libre (licence MIT), code source sur GitHub : https://github.com/renaudgo04/signatures-owa
Aucune donnée envoyée à un serveur, aucune publicité, aucun traceur.

Signatures OWA est un projet indépendant, non affilié à Microsoft ni à OVHcloud.
```

| Champ | À remplir |
|---|---|
| Catégorie | Productivité › Communication |
| Langue | Français |
| Icône de l'élément (128 × 128) | `icone-store-128x128.png` |
| Vidéo YouTube | laisser vide |
| Captures d'écran (1280 × 800, 1 à 5) | `capture-1-choisir`, `capture-2-inseree`, `capture-3-modele`, `capture-4-import`, `capture-5-equipe` (dans cet ordre) |
| Petite image promotionnelle (440 × 280) | `vignette-440x280.png` |
| Image promotionnelle « marquee » (1400 × 560) | `banniere-1400x560.png` |
| Site officiel | laisser « Aucun » (demande de valider un domaine) |
| URL de la page d'accueil | https://renaudgo04.github.io/signatures-owa/ |
| URL d'assistance | https://github.com/renaudgo04/signatures-owa/issues |
| Contenu réservé aux adultes | Non |

Le résumé court (132 caractères max.) est repris automatiquement du `description` du manifest :
« Plusieurs signatures HTML pour Outlook Web App (OVH) : prénom variable, images intégrées, synchro avec le compte Google. »

## 3. Onglet « Pratiques de confidentialité » (Privacy)

**Objectif unique** :
```
Insérer des signatures HTML choisies par l'utilisateur dans les e-mails rédigés dans Outlook Web App (OVHcloud).
```

**Justification de storage** :
```
Enregistrer les modèles de signature, la liste de l'équipe, les infos communes et les images (chrome.storage.sync, pour les retrouver sur les autres ordinateurs de l'utilisateur) ainsi que les réglages propres à l'ordinateur (chrome.storage.local).
```

**Justification de l'autorisation d'hôte** :
```
https://*.mail.ovh.net/* : afficher le bouton « Choisir la signature » dans le webmail Outlook Web App d'OVHcloud et insérer la signature dans le message en cours de rédaction. Les autorisations facultatives https://*/* et http://*/* ne sont demandées que si l'utilisateur clique sur « Intégrer les images », pour télécharger une seule fois les images de sa propre signature depuis le site qui les héberge et les enregistrer dans l'extension.
```

**Code distant** : « Non, je n'utilise pas de code distant ».

**Utilisation des données** : ne cocher aucune catégorie (l'extension ne collecte rien), puis cocher les trois certifications :
- je ne vends pas et ne transfère pas les données des utilisateurs à des tiers… ;
- je n'utilise pas et ne transfère pas les données… sans rapport avec l'objectif unique ;
- je n'utilise pas et ne transfère pas les données… pour déterminer la solvabilité.

**URL des règles de confidentialité** : https://renaudgo04.github.io/signatures-owa/confidentialite.html
(la page doit être en ligne avant l'envoi : dépôt public + GitHub Pages activé sur `main`, dossier `/docs`).

## 4. Onglet « Distribution »
| Champ | À remplir |
|---|---|
| Paiement | Gratuit |
| Visibilité | Public (ou Non répertorié pour un test) |
| Régions | Toutes les régions |

## 5. Envoi
**Envoyer pour examen**. Cocher « Publier automatiquement après l'examen » si souhaité. Compter quelques jours (plus long à cause de l'autorisation d'hôte facultative).

## 6. Après publication
- Le lien du Store (https://chromewebstore.google.com/detail/bjjbgebjcofbnldemkbbdbciacmmdhcj) figure déjà dans `README.md` et `docs/index.html`.
- La version du Store a un autre identifiant que la version chargée depuis le code source : ses données synchronisées ne suivent pas. Exporter depuis l'ancienne, puis Importer dans la nouvelle.

Les captures utilisent une entreprise fictive (« Horizon Conseil ») : aucune donnée réelle.
