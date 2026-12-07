# Règles de confidentialité de Signatures OWA

*Dernière mise à jour : 7 décembre 2026 · Version en ligne : [https://renaudgo04.github.io/signatures-owa/confidentialite.html](https://renaudgo04.github.io/signatures-owa/confidentialite.html)*

> **En bref :** Signatures OWA ne collecte aucune donnée, n'utilise aucun serveur, aucune publicité et aucun outil de statistiques. Tout ce que vous saisissez reste dans votre navigateur Chrome et, si vous l'avez activée, dans la synchronisation de votre compte Google.

## 1. Qui sommes-nous

Signatures OWA est une extension pour Google Chrome libre et open source (licence MIT), développée par Renaud Godefroid (Belgique). Elle permet de créer des signatures HTML et de les insérer dans les e-mails rédigés dans Outlook Web App hébergé chez OVHcloud.

## 2. Données traitées

L'extension traite uniquement les informations que vous saisissez vous-même :

- les modèles de signature (texte et code HTML) ;
- la liste de l'équipe : prénom et, si vous les remplissez, nom, fonction, adresse e-mail et téléphone professionnels ;
- les « infos communes » (par exemple l'adresse e-mail générale ou le téléphone de l'entreprise) ;
- les images ajoutées aux signatures (logo, bannière, icônes) ;
- deux réglages propres à l'ordinateur : le dernier prénom utilisé et l'insertion automatique.

L'extension ne lit pas le contenu de vos e-mails, de vos contacts ni de votre agenda. Elle agit seulement dans la fenêtre de rédaction, au moment où vous choisissez une signature, pour y ajouter, remplacer ou retirer la signature.

## 3. Où sont stockées les données

- **Stockage synchronisé de Chrome** (chrome.storage.sync) : modèles, équipe, infos communes et images. Si la synchronisation Chrome est activée, Google les conserve dans votre compte pour les retrouver sur vos autres ordinateurs, selon les règles de confidentialité de Google.
- **Stockage local de Chrome** (chrome.storage.local) : réglages propres à l'ordinateur.

Aucune donnée n'est envoyée au développeur ni à un autre tiers. Le développeur n'a aucun accès à vos données.

## 4. Autorisations demandées

- **Stockage** : enregistrer vos signatures et vos réglages.
- **Accès aux sites *.mail.ovh.net** : afficher le bouton « Choisir la signature » et insérer la signature dans le message en cours de rédaction.
- **Accès facultatif à d'autres sites** : demandé seulement si vous cliquez sur « Intégrer les images ». L'extension télécharge alors une fois les images de votre signature depuis l'adresse indiquée dans votre code HTML, pour les enregistrer dans l'extension. Rien d'autre n'est lu ni envoyé.

## 5. Ce que l'extension ne fait pas

- Pas de vente, de location ni de partage de données.
- Pas de publicité, pas de profilage, pas de statistiques d'utilisation, pas de traceur.
- Pas de code téléchargé depuis Internet : tout le code est inclus dans l'extension.
- Aucune connexion réseau de la part de l'extension, sauf le téléchargement ponctuel de vos propres images quand vous cliquez sur « Intégrer les images ».

## 6. Durée de conservation et suppression

Les données restent tant que vous ne les supprimez pas. Vous pouvez supprimer un modèle, une personne, une info commune ou une image à tout moment depuis les réglages. La désinstallation de l'extension efface le stockage local ; pour effacer aussi les données synchronisées, supprimez vos éléments dans les réglages avant de désinstaller, ou effacez les données de synchronisation depuis votre compte Google.

## 7. Vos droits

Conformément au Règlement général sur la protection des données (RGPD), vous disposez d'un droit d'accès, de rectification et d'effacement. Comme toutes les données sont sous votre seul contrôle, vous les exercez directement depuis les réglages de l'extension (consulter, modifier, exporter, supprimer). Si vous saisissez des informations concernant des collègues, veillez à le faire avec leur accord, dans le cadre de votre activité professionnelle.

## 8. Hébergement de cette page

Ces règles sont publiées sur GitHub Pages, à l'adresse <https://renaudgo04.github.io/signatures-owa/confidentialite.html>, et une copie identique est incluse dans l'extension (lien « Confidentialité » des réglages). La page ne contient ni cookie, ni script, ni outil de mesure d'audience. Comme pour tout site, GitHub, qui héberge la page, peut enregistrer des données techniques de connexion (adresse IP, navigateur) pour assurer la sécurité de son service, selon sa propre [déclaration de confidentialité](https://docs.github.com/fr/site-policy/privacy-policies/github-general-privacy-statement). Le développeur n'a pas accès à ces données.

## 9. Modifications

Toute modification de ces règles est publiée sur cette page et visible dans l'historique du dépôt GitHub, avec sa date de mise à jour. Si une future version devait traiter des données d'une autre manière, ces règles seraient mises à jour avant la publication de cette version.

## 10. Contact

Pour toute question sur ces règles, ouvrez un ticket sur [GitHub](https://github.com/renaudgo04/signatures-owa/issues) ou contactez le développeur via la page de l'extension sur le Chrome Web Store. Le code source étant public, chacun peut vérifier ce que fait l'extension.

## 11. Marques

Outlook, Outlook Web App et Exchange sont des marques de Microsoft Corporation. OVHcloud est une marque d'OVH SAS. Signatures OWA est un outil indépendant, non affilié à Microsoft ni à OVHcloud et non approuvé par eux.

---
© 2026 Renaud Godefroid · Licence MIT
