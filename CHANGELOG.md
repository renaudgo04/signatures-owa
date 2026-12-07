# Journal des versions

## 3.1.0
- Guide pour IA : dans **Ce poste & sauvegarde**, téléchargez un fichier `.md` à donner à une IA (ChatGPT, Claude, Gemini…) pour qu'elle crée une signature et le fichier `.json` à importer. Variante avec les réglages actuels (sans les images) pour faire modifier un modèle existant.
- Le code d'une image (`{{image:logo}}`) se modifie dans l'onglet Images ; les modèles qui l'utilisent sont mis à jour.
- Les exports indiquent la version 3 du format.

## 3.0.2
- « Intégrer les images » enregistre aussitôt le modèle avec les balises `{{image:…}}` : il ne garde plus les liens externes si on oublie de cliquer sur Enregistrer.
- Le message indique quel site n'a pas fourni son image et comment la remplacer.

## 3.0.1
- Bouton « Choisir la signature » aligné sur « Ignorer » (même hauteur, même centre) : il n'est plus décalé ni coupé dans la barre d'outils d'OWA.

## 3.0.0
- Import d'une signature HTML depuis un fichier, avec conversion automatique : prénom, nom et fonction remplacés par des balises, styles `<style>` recopiés dans le HTML (mode sombre conservé), images externes enregistrées dans l'extension.
- Bouton « Intégrer les images dans l'extension » (autorisation d'hôte facultative, demandée au clic).
- Infos communes (balises personnalisées identiques pour toute l'équipe).
- Blocs conditionnels `{{#cle}}…{{/cle}}` et `{{^cle}}…{{/cle}}`, balise `{{initiales}}`.
- Raccourci dans le message : `//AB` puis Espace ou Entrée.
- Corbeille dans la liste des modèles.
- Nouveau logo, page « À propos », licence MIT, règles de confidentialité.

## 2.0.0
- Bouton « Choisir la signature » après « Ignorer », menu avec la liste de l'équipe.
- Modèles à balises (`{{prenom}}`, `{{nom}}`, `{{fonction}}`, `{{email}}`, `{{telephone}}`, `{{image:…}}`).
- Synchronisation avec le compte Google (`chrome.storage.sync`, découpage en morceaux).
- Images stockées dans l'extension.
- Fonctionne sur toutes les adresses `*.mail.ovh.net`.

## 1.0.0
- Première version : plusieurs signatures HTML, éditeur visuel et code, insertion dans Outlook Web App.
