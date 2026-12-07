<p align="center">
  <img src="docs/images/logo-512.png" alt="Signatures OWA" width="112">
</p>

<h1 align="center">Signatures OWA</h1>

<p align="center">
  Plusieurs signatures HTML pour <b>Outlook Web App</b> hébergé chez <b>OVHcloud</b>, en un clic, pour toute une équipe.<br>
  Extension Chrome · Manifest V3 · Licence MIT
</p>

<p align="center">
  <img src="docs/images/choisir.png" alt="Menu « Choisir la signature » dans le webmail" width="820">
</p>

## Pourquoi

Le webmail Outlook Web App (Exchange) proposé par OVHcloud ne gère qu'une seule signature, saisie à la main, sans vraie mise en forme HTML. Quand plusieurs personnes partagent une boîte générale, chacun doit retaper sa signature. Signatures OWA ajoute un bouton **Choisir la signature** dans la fenêtre de rédaction : on choisit son prénom, et une signature HTML complète (logo, bannière, icônes, mode sombre) s'insère au bon endroit.

## Fonctionnalités

- **Bouton dans la barre du message**, juste après « Ignorer », avec la liste de l'équipe.
- **Modèles à balises** : un seul modèle pour tout le monde, rempli selon la personne choisie.
  - Personne : `{{prenom}}` `{{nom}}` `{{fonction}}` `{{email}}` `{{telephone}}` `{{initiales}}`
  - Infos communes créées par vous : par ex. `{{email_general}}`, `{{telephone_entreprise}}`
  - Images : `<img src="{{image:logo}}" width="160">`
  - Blocs conditionnels : `{{#telephone}}Tél. {{telephone}}{{/telephone}}` (si rempli), `{{^telephone}}…{{/telephone}}` (si vide)
- **Import d'une signature HTML existante** (fichier `.html` ou code collé) : le prénom et la fonction d'une personne de l'équipe sont remplacés par des balises, les styles `<style>` sont recopiés dans le HTML pour Outlook et Gmail (le mode sombre `@media` est conservé), les images hébergées ailleurs sont enregistrées dans l'extension.
- **Images intégrées** : logo, bannière et icônes sont stockés dans l'extension, réduits automatiquement, sans hébergement externe.
- **Raccourci dans le message** : tapez `//AB` puis Espace ou Entrée, la signature de la personne dont le raccourci est AB s'insère à cet endroit.
- **Remplacement propre** : choisir une autre signature remplace la précédente (et celle d'OWA) ; dans une réponse, la signature se place au-dessus du message cité.
- **Synchronisation** avec le compte Google connecté à Chrome (`chrome.storage.sync`), import et export en `.json`.
- **Réglages par ordinateur** : dernier prénom utilisé, insertion automatique dans chaque nouveau message, raccourci clavier `Alt + Maj + S`.
- **Guide pour IA** : un fichier `.md` à télécharger dans les réglages, à donner à ChatGPT, Claude ou Gemini pour qu'ils créent la signature et le fichier à importer ([extension/guide-ia.md](extension/guide-ia.md)).
- **Aucune donnée envoyée à un serveur** : pas de backend, pas de statistiques, pas de traceur.

<p align="center">
  <img src="docs/images/modele.png" alt="Éditeur de modèle avec balises et aperçu" width="820">
</p>

## Installation

### Depuis le Chrome Web Store
**[Installer Signatures OWA depuis le Chrome Web Store](https://chromewebstore.google.com/detail/bjjbgebjcofbnldemkbbdbciacmmdhcj)**

### Depuis le code source
1. Téléchargez ce dépôt (bouton **Code › Download ZIP**) et décompressez-le.
2. Ouvrez `chrome://extensions` (ou `edge://extensions`), activez le **Mode développeur**.
3. Cliquez sur **Charger l'extension non empaquetée** et choisissez le dossier `extension/`.

## Prise en main

1. **Équipe** : ajoutez les prénoms, fonctions et raccourcis.
2. **Modèles de signature** : créez un modèle, ou **Importer une signature HTML…** pour partir de la vôtre. Cliquez sur une balise pour l'insérer au curseur ; l'aperçu se met à jour pour la personne choisie.
3. Dans le webmail, cliquez dans le message, puis **Choisir la signature › votre prénom**.

Pour essayer tout de suite : **Ce poste & sauvegarde › Importer** le fichier [`examples/exemple-equipe.json`](examples/exemple-equipe.json) (entreprise fictive « Horizon Conseil »). Le fichier [`examples/signature-exemple.html`](examples/signature-exemple.html) permet de tester l'import d'une signature HTML.

## Limites connues

- Chrome limite le stockage synchronisé à **100 Ko** au total (8 Ko par élément, découpage automatique). Le compteur en haut des réglages indique l'espace utilisé ; les images sont compressées pour tenir.
- Les images sont insérées dans le message sous forme de `data:` URI. Selon le serveur et la messagerie du destinataire, elles peuvent être converties en pièces jointes intégrées ou bloquées : envoyez un premier e-mail de test (Gmail, Outlook) pour vérifier l'affichage.
- La version installée depuis le code source et celle du Chrome Web Store ont des identifiants différents : leurs données synchronisées ne sont pas partagées. Utilisez **Exporter** puis **Importer** pour passer de l'une à l'autre.
- Conçu et testé pour Outlook Web App (Exchange 2016) sur `*.mail.ovh.net`. D'autres déploiements OWA peuvent nécessiter d'adapter les sélecteurs dans `extension/content.js`.

## Structure du projet

```
extension/          Code de l'extension (à charger dans Chrome)
  manifest.json     Manifest V3
  common.js         Stockage synchronisé, balises, nettoyage HTML, import
  content.js        Bouton et insertion dans le webmail
  options.*         Page de réglages
  popup.*           Fenêtre de l'icône
  privacy.html      Règles de confidentialité
  guide-ia.md       Guide à donner à une IA (format d'import, balises, règles HTML)
docs/               Site GitHub Pages (présentation et confidentialité)
examples/           Équipe et signature d'exemple (fictives)
store/              Visuels et fiche pour le Chrome Web Store
tests/              Tests des fonctions de balises (npm test)
scripts/package.sh  Crée le zip à envoyer au Chrome Web Store
```

## Développement

```sh
npm test            # tests des balises (Node 18+)
npm run package     # crée dist/signatures-owa-<version>.zip
```

Aucune dépendance, aucune étape de compilation : modifiez les fichiers de `extension/`, puis cliquez sur **Actualiser** dans `chrome://extensions`.

## Confidentialité

Voir les [règles de confidentialité](https://renaudgo04.github.io/signatures-owa/confidentialite.html) (copie dans [PRIVACY.md](PRIVACY.md)). En résumé : tout reste dans le stockage de Chrome et dans la synchronisation de votre compte Google.

## Contribuer

Les suggestions et corrections sont les bienvenues : voir [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE) © 2026 Renaud Godefroid

Outlook, Outlook Web App et Exchange sont des marques de Microsoft Corporation. OVHcloud est une marque d'OVH SAS. Ce projet est indépendant et n'est ni affilié à Microsoft ou OVHcloud, ni approuvé par eux.

---

### English

**[Signatures OWA](https://chromewebstore.google.com/detail/bjjbgebjcofbnldemkbbdbciacmmdhcj)** is a Chrome extension that adds a *Choose signature* button to Outlook Web App hosted by OVHcloud (`*.mail.ovh.net`). Teams share one HTML template with tags (`{{prenom}}`, `{{fonction}}`, `{{image:logo}}`, conditional blocks), images are stored inside the extension, settings sync through the user's Google account, and no data ever leaves Chrome. The interface is in French. MIT licensed.
