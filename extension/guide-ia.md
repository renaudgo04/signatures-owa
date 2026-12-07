# Signatures OWA : guide pour une IA

Ce document explique à une IA (ChatGPT, Claude, Gemini, Copilot…) comment créer une signature e-mail et un fichier à importer dans l'extension Chrome **Signatures OWA**. Donnez-le à l'IA avec votre demande, par exemple : « Voici le guide. Crée une signature sobre pour mon équipe, avec ces informations : … ».

---

## Instructions pour l'IA

Tu dois produire **un seul fichier JSON** (nommé par exemple `signatures-owa-import.json`) que l'utilisateur importera dans l'extension par **Réglages › Ce poste & sauvegarde › Importer un fichier .json**. Livre le JSON complet dans un bloc de code, sans commentaire à l'intérieur (le JSON n'accepte pas les commentaires), puis explique en quelques lignes ce que l'utilisateur doit faire ensuite.

Avant de rédiger, demande à l'utilisateur ce qui manque vraiment : nom de l'entreprise, membres de l'équipe (prénom, nom, fonction), coordonnées communes, couleurs, logo ou bannière. N'invente ni adresse, ni numéro, ni lien : laisse plutôt une balise ou demande.

### 1. Format du fichier

```json
{
  "app": "Signatures OWA",
  "version": 3,
  "templates": [
    { "id": "principal", "name": "Signature principale", "html": "<table>…</table>" },
    { "id": "courte", "name": "Réponse courte", "html": "<p>…</p>" }
  ],
  "defaultTemplateId": "principal",
  "people": [
    { "prenom": "Camille", "nom": "Martin", "fonction": "Chargée de clientèle", "email": "", "telephone": "", "code": "CM" }
  ],
  "globals": [
    { "key": "email_general", "value": "contact@exemple.com" },
    { "key": "telephone_entreprise", "value": "+32 2 123 45 67" },
    { "key": "telephone_lien", "value": "+3221234567" }
  ],
  "images": []
}
```

- `templates` : un ou plusieurs modèles. `id` sert seulement à désigner le modèle par défaut dans `defaultTemplateId`. `name` est le nom affiché (60 caractères au plus). `html` est le code de la signature, sur une seule ligne JSON : échappe les guillemets doubles (`\"`) et les retours à la ligne (`\n`), ou utilise des apostrophes simples pour les attributs HTML.
- `people` : l'équipe. Seul `prenom` est obligatoire. Champs possibles : `prenom`, `nom`, `fonction`, `email`, `telephone`, `code`. `code` est le raccourci tapé dans le message (`//CM` puis Espace) : en général les initiales, en majuscules, 12 caractères au plus, sans espace.
- `globals` : les « infos communes », identiques pour toute l'équipe. `key` devient une balise `{{key}}` : lettres minuscules, chiffres et `_`, sans accent.
- `images` : laisse ce tableau **vide**. Les images sont ajoutées ensuite par l'utilisateur dans l'onglet Images (voir point 4). N'y mets une image que si l'utilisateur t'a fourni lui-même son contenu en `data:image/png;base64,…` ou `data:image/jpeg;base64,…`, avec `name`, `code`, `w`, `h`, `data`.
- `version` et `app` sont informatifs. Une personne déjà présente (même prénom et même nom), une info commune ou une image dont le code existe déjà ne sont pas importées une deuxième fois ; un modèle est toujours ajouté.

### 2. Balises disponibles dans `html`

Remplacées au moment d'insérer la signature, selon la personne choisie dans le webmail :

| Balise | Contenu |
|---|---|
| `{{prenom}}` `{{nom}}` `{{fonction}}` | infos de la personne |
| `{{email}}` `{{telephone}}` | e-mail et téléphone propres à la personne |
| `{{initiales}}` | le `code` de la personne, sinon ses initiales calculées |
| `{{email_general}}`, `{{telephone_entreprise}}`… | toute clé définie dans `globals` |
| `{{image:logo}}` | image enregistrée dans l'extension avec le code `logo`, à mettre dans `src` : `<img src="{{image:logo}}" …>` |

Blocs conditionnels :

- `{{#telephone}}Tél. {{telephone}}<br>{{/telephone}}` : affiché seulement si la valeur existe.
- `{{^email}}{{email_general}}{{/email}}` : affiché seulement si la valeur est vide (ici, l'adresse générale remplace l'adresse personnelle manquante).

Les valeurs sont insérées telles quelles, avec les caractères HTML échappés. Une balise inconnue reste visible telle quelle : c'est voulu, pour repérer les oublis. Majuscules et accents sont ignorés dans les noms de balises (`{{Prénom}}` = `{{prenom}}`).

Pour un lien téléphone, prévois une info commune sans espace (`telephone_lien`) : `<a href="tel:{{telephone_lien}}">{{telephone_entreprise}}</a>`. Pour un e-mail : `<a href="mailto:{{email_general}}">{{email_general}}</a>`.

### 3. Règles HTML pour que la signature s'affiche partout

La signature est insérée dans Outlook Web App puis lue dans Outlook, Gmail, Apple Mail, sur mobile… Respecte ces règles :

1. Mise en page en **tableaux** (`<table role="presentation" cellpadding="0" cellspacing="0" border="0">`), jamais de `flex`, `grid`, `position` ni `float`.
2. **Styles en ligne** (`style="…"`) sur chaque élément. Un bloc `<style>` n'est conservé que pour les `@media` (par exemple le mode sombre `@media (prefers-color-scheme: dark)`) ; le reste est recopié automatiquement dans les attributs `style` si l'utilisateur clique sur « Intégrer les styles ».
3. Largeur totale de **600 px au plus** (idéalement 450 à 550 px). Donne une largeur aux images avec l'attribut `width` et dans `style`.
4. Polices courantes avec repli : `font-family: Arial, Helvetica, sans-serif` (ou `Segoe UI, Calibri, Arial, sans-serif`). Tailles en `px` ou `pt`, 12 à 15 px pour le texte, 10 à 11 px pour une mention légale.
5. Couleurs en hexadécimal (`#1f6f8b`). Pour un filet de couleur, utilise `border-top` ou `border-left` sur une cellule, pas une `div` avec `background-color`.
6. Liens avec `target="_blank"` et un style explicite (`color`, `text-decoration:none`).
7. Pas de `<script>`, de formulaire, d'`iframe`, de vidéo, ni d'attribut `on…` : ils sont supprimés à l'import.
8. Images : toujours `{{image:code}}` dans `src`, avec un `alt` parlant. N'utilise pas d'adresse d'image hébergée sur Internet sauf si l'utilisateur le demande.
9. Pas de texte important dans une image (adresse, téléphone) : il doit rester lisible si les images sont bloquées.
10. Sobre et lisible : nom en gras, fonction plus discrète, coordonnées sur 2 ou 3 lignes, mention légale facultative en petit et en gris.

### 4. Ce que l'utilisateur doit faire après l'import

Termine ta réponse par ces étapes, adaptées aux codes d'images que tu as utilisés :

1. Enregistrer le JSON dans un fichier `.json`, puis **Réglages › Ce poste & sauvegarde › Importer un fichier .json**.
2. Pour chaque image (`{{image:logo}}`, `{{image:banniere}}`…) : **onglet Images › Ajouter une image**, choisir le fichier, puis renommer son code exactement comme dans le modèle (`logo`, `banniere`…).
3. Vérifier l'aperçu dans **Modèles de signature**, compléter l'**Équipe** et les **Infos communes** si besoin.
4. Dans le webmail : cliquer dans le message, puis **Choisir la signature › prénom**, ou taper `//INITIALES` puis Espace.

### 5. Limites à respecter

- Tout est stocké dans la synchronisation Chrome : **100 Ko au total**. Un modèle fait en général 3 à 8 Ko ; garde le HTML compact (pas de commentaires, pas de styles en double).
- L'extension réduit les images ajoutées (400 px de large par défaut, 800 px si l'option est décochée) ; prévois des images de 2 fois leur taille d'affichage au plus.
- Dans une réponse, la signature se place au-dessus du message cité ; choisir une autre signature remplace la précédente.

---

## Exemple complet

```json
{
  "app": "Signatures OWA",
  "version": 3,
  "templates": [
    {
      "id": "principal",
      "name": "Signature principale",
      "html": "<table role='presentation' cellpadding='0' cellspacing='0' border='0' style='font-family:Arial,Helvetica,sans-serif;color:#333333;border-collapse:collapse;'><tr><td style='padding-right:14px;vertical-align:top;'><img src='{{image:logo}}' alt='Horizon Conseil' width='64' style='display:block;border:0;width:64px;height:auto;'></td><td style='border-left:3px solid #2bb5b0;padding-left:14px;vertical-align:top;'><div style='font-size:15px;font-weight:bold;color:#1a1a1a;'>{{prenom}} {{nom}}</div><div style='font-size:13px;color:#777777;'>{{fonction}}</div><div style='font-size:13px;margin-top:8px;line-height:1.5;'><b>Horizon Conseil</b><br>{{#telephone}}<a href='tel:{{telephone}}' style='color:#333333;text-decoration:none;'>{{telephone}}</a><br>{{/telephone}}{{^telephone}}<a href='tel:{{telephone_lien}}' style='color:#333333;text-decoration:none;'>{{telephone_entreprise}}</a><br>{{/telephone}}<a href='mailto:{{email_general}}' style='color:#16807c;text-decoration:none;'>{{email_general}}</a></div></td></tr></table>"
    },
    {
      "id": "courte",
      "name": "Réponse courte",
      "html": "<p style='margin:0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#333333;'><b>{{prenom}}</b> · {{fonction}}<br><span style='color:#777777;'>Horizon Conseil · {{telephone_entreprise}}</span></p>"
    }
  ],
  "defaultTemplateId": "principal",
  "people": [
    { "prenom": "Camille", "nom": "Martin", "fonction": "Chargée de clientèle", "code": "CM" },
    { "prenom": "Thomas", "nom": "Petit", "fonction": "Assistant administratif", "telephone": "+32 470 00 00 00", "code": "TP" }
  ],
  "globals": [
    { "key": "email_general", "value": "contact@horizon-conseil.example" },
    { "key": "telephone_entreprise", "value": "+32 2 123 45 67" },
    { "key": "telephone_lien", "value": "+3221234567" }
  ],
  "images": []
}
```

Après import : onglet Images › Ajouter une image › choisir le logo › code `logo`.
