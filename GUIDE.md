# Ma Cave — guide d'installation

Ce guide est écrit pour toi, qui vas installer et gérer l'appli de votre cave à vin. Il ne demande aucune connaissance technique : il suffit de créer quelques comptes gratuits et de faire des copier-coller.

**Durée** : environ 45 minutes, une seule fois.
**Coût** : 0 €. GitHub, Supabase et Gemini sont gratuits pour cet usage.

## Comment ça marche

| Brique | Rôle | Compte à créer |
|---|---|---|
| **GitHub Pages** | héberge l'appli (l'adresse que vous ouvrez sur le téléphone) | github.com |
| **Supabase** | garde vos bouteilles et les partage entre vos deux téléphones | supabase.com |
| **Gemini** (Google) | lit la photo de l'étiquette et remplit la fiche | aistudio.google.com |

Tous les comptes sont **à ton nom** : l'appli et vos données t'appartiennent.

### Ce que contient le dossier `ma-cave`

| Fichier | Rôle |
|---|---|
| `index.html`, `styles.css`, `app.js`, `storages.js`, `store.js` | l'application |
| `config.js` | **le seul fichier à modifier** (étape 3) |
| `manifest.webmanifest`, `sw.js`, `icons/` | installation sur l'écran d'accueil |
| `supabase/schema.sql` | la base de données (étape 2) |
| `supabase/functions/analyze-label/index.ts` | la lecture d'étiquette (étape 4) |
| `supabase/functions/manage-users/index.ts` | la gestion des utilisateurs (étape 4c) |
| `supabase/migration-utilisateurs.sql` | mise à jour d'une base déjà créée : utilisateurs, droits, journal (étape 4c) |
| `supabase/migration-degustations.sql` | mise à jour d'une base déjà créée : dégustations modifiables, bouteilles offertes |
| `GUIDE.md` | ce guide |

---

## Étape 1 — Mettre l'appli en ligne sur GitHub

1. Crée un compte sur **github.com**.
2. En haut à droite, clique sur **+** › **New repository**.
   - Repository name : `ma-cave`
   - Coche **Public** (GitHub Pages est gratuit pour les dépôts publics)
   - Clique sur **Create repository**.
3. Sur la page du dépôt, clique sur le lien **uploading an existing file** (ou **Add file › Upload files**).
4. Ouvre le dossier `ma-cave` sur ton ordinateur, sélectionne **tout ce qu'il contient** (fichiers et dossiers `icons`, `supabase`) et glisse-le dans la page. Ne glisse pas le dossier `ma-cave` lui-même.
5. En bas, clique sur **Commit changes**.
6. Va dans **Settings** › **Pages** (menu de gauche).
   - Source : **Deploy from a branch**
   - Branch : **main**, dossier **/ (root)**, puis **Save**.
7. Attends 1 à 2 minutes et recharge la page. Ton adresse s'affiche, du type **`https://ton-pseudo.github.io/ma-cave/`**.

Ouvre-la sur ton téléphone : l'appli tourne déjà en **mode démo**, avec un bandeau jaune. Les données de démo restent sur le téléphone et servent juste à essayer.

> **Pour modifier un fichier plus tard** : ouvre-le dans le dépôt GitHub, clique sur le crayon ✏️, fais la modification, puis **Commit changes**. Le site se met à jour tout seul en 1 à 2 minutes.

> **Pour te faire aider** : dans **Settings › Collaborators › Add people**, tu peux inviter la personne qui t'a fourni l'appli. Elle pourra faire les mises à jour, et tu restes propriétaire.

---

## Étape 2 — Créer la base de données (Supabase)

1. Crée un compte sur **supabase.com** (le plus simple : « Continue with GitHub »).
2. Clique sur **New project**.
   - Name : `ma-cave`
   - Database Password : clique sur **Generate a password** et garde-le quelque part (l'appli n'en a pas besoin)
   - Region : **West EU (Paris)**
   - Clique sur **Create new project** et attends environ 2 minutes.
3. Menu de gauche : **SQL Editor** › **New query**.
   Ouvre le fichier `supabase/schema.sql`, copie **tout** son contenu, colle-le, puis clique sur **Run**.
   Le message « Success. No rows returned » est normal.
4. Menu de gauche : **Authentication** › **Sign In / Providers** › **Email**.
   Désactive **Confirm email**, puis **Save**. Sinon, chaque compte devra cliquer sur un lien reçu par e-mail.
5. **Authentication** › **URL Configuration** : dans **Site URL**, colle ton adresse GitHub Pages (`https://ton-pseudo.github.io/ma-cave/`), puis **Save**.

---

## Étape 3 — Relier l'appli à la base

1. Dans Supabase : **Project Settings** (roue dentée) › **API** (ou **Data API** / **API Keys**). Copie deux choses :
   - **Project URL**, du type `https://abcdefghijkl.supabase.co`
   - la clé **anon public** (parfois appelée **publishable**), une longue suite de caractères.
   N'utilise **jamais** la clé `service_role` ou `secret`.
2. Sur GitHub, ouvre `config.js` dans ton dépôt, clique sur le crayon ✏️ et colle les deux valeurs entre les apostrophes :
   ```js
   export const CONFIG = {
     SUPABASE_URL: 'https://abcdefghijkl.supabase.co',
     SUPABASE_ANON_KEY: 'eyJhbGciOi…',
   };
   ```
3. Clique sur **Commit changes**, puis attends 1 à 2 minutes.

La clé « anon » peut sans risque être visible dans un dépôt public. Les règles de sécurité de la base, installées à l'étape 2, font que chaque compte ne voit que **sa** cave.

---

## Étape 4 — Activer la lecture d'étiquette (gratuite, avec Gemini)

### 4a. Créer une clé Gemini
1. Va sur **aistudio.google.com** et connecte-toi avec un compte Google.
2. Clique sur **Get API key** › **Create API key**, puis copie la clé (elle commence souvent par `AIza…`).
   Il n'y a pas de carte bancaire à donner : tu restes sur l'offre gratuite.

### 4b. Installer la fonction de lecture dans Supabase
1. Dans Supabase : **Edge Functions** › **Deploy a new function** › **Via Editor**.
2. Nomme-la exactement **`analyze-label`**.
3. Efface le code d'exemple, colle **tout** le contenu de `supabase/functions/analyze-label/index.ts`, puis clique sur **Deploy function**.
4. **Edge Functions** › **Secrets** : ajoute un secret.
   - Name : `GEMINI_API_KEY`
   - Value : ta clé Gemini
   - **Save**.

La clé reste chez Supabase : elle n'est jamais visible dans l'appli ni sur GitHub.

**Ce qu'il faut savoir sur la version gratuite :**
- Gemini lit l'étiquette, puis propose la période idéale, les accords et la température **d'après ses connaissances**. Il ne fait pas de recherche sur internet. C'est généralement juste pour les appellations courantes, moins précis pour une cuvée rare. Les champs restent toujours modifiables.
- L'offre gratuite a un **quota d'utilisation**. S'il est atteint, l'appli affiche « Quota gratuit atteint » : il suffit de réessayer plus tard ou de remplir la fiche à la main. Pour l'inventaire du début, prévois éventuellement de le faire sur deux soirées.
- Avec l'offre gratuite, Google peut utiliser les images envoyées pour améliorer ses services. Pour des photos d'étiquettes, c'est sans enjeu.

**Si Google change ses modèles**, l'appli peut afficher « Modèle … indisponible ». Sur aistudio.google.com, repère le nom d'un modèle **Flash** actuel, puis ajoute dans les secrets Supabase `GEMINI_MODEL` = ce nom (par exemple `gemini-3.5-flash`).

**Plus tard, une version plus précise (payante) :** l'appli sait aussi utiliser Claude, qui cherche le vin sur internet et affiche ses sources. Cela coûte quelques centimes par photo. Pour l'activer, crée une clé sur console.anthropic.com, ajoute le secret `ANTHROPIC_API_KEY`, puis le secret `LABEL_PROVIDER` = `claude`. Pour revenir au gratuit, supprime `LABEL_PROVIDER` ou mets-le à `gemini`.

---

### 4c. Installer la gestion des utilisateurs
1. Dans **Edge Functions** › **Deploy a new function** › **Via Editor**, crée une fonction nommée exactement **`manage-users`**.
2. Colle **tout** le contenu de `supabase/functions/manage-users/index.ts`, puis **Deploy function**.
3. Il n'y a pas de secret à ajouter : Supabase fournit lui-même la clé d'administration à la fonction. Si l'appli affiche « Clé d'administration introuvable », ajoute dans **Secrets** un secret `SERVICE_ROLE_KEY` contenant la clé **service_role** (ou **secret**) de **Project Settings › API**. Cette clé ne doit jamais aller ailleurs, ni dans `config.js` ni sur GitHub.

> **Base créée avant l'ajout des utilisateurs ?** Lance une fois `supabase/migration-utilisateurs.sql` dans **SQL Editor**. Le premier membre de chaque cave devient administrateur.

---

## Étape 5 — Installer l'appli et partager la cave

**Installer sur chaque téléphone** (à l'adresse GitHub Pages) :
- **Android (Chrome)** : menu **⋮** › **Ajouter à l'écran d'accueil** (ou **Installer l'application**).
- **iPhone (Safari)** : bouton **Partager** › **Sur l'écran d'accueil**.

**Créer les comptes :**
1. Sur le premier téléphone : **Créer un compte** (prénom, e-mail, mot de passe), puis **Créer notre cave**. Ce premier compte est **administrateur**. Quatre rangements de départ sont créés : meuble à cubes, cave à vin, casier bois et portant.
2. **Réglages** (roue dentée) › **Utilisateurs** › **Inviter quelqu'un** › **Partager** le code.
3. Sur le second téléphone : **Créer un compte**, puis **Rejoindre une cave**, et saisir le code. Ce compte arrive comme **utilisateur**.

**Gérer les utilisateurs** (Réglages › Utilisateurs). Il existe trois niveaux d'accès :
- **Lecture seule** : consulter les rangements et les bouteilles, la recherche et l'historique.
- **Lecture et écriture** : en plus, ajouter, modifier, déplacer, boire et supprimer des bouteilles. C'est l'accès donné par défaut à qui rejoint la cave.
- **Administrateur** : tout, y compris créer et modifier les rangements, renommer la cave, voir le code d'invitation et gérer les utilisateurs. Le créateur de la cave est administrateur, et il en reste toujours au moins un.

Un administrateur peut toucher n'importe quel membre pour changer son nom affiché, son mot de passe ou son niveau d'accès, ou pour le **retirer de la cave**. Son compte est alors supprimé, sauf s'il fait partie d'une autre cave. L'**e-mail** sert d'identifiant de connexion : il n'est pas modifiable. Chacun peut changer son propre nom et son propre mot de passe.

**Qui a fait quoi** : la fiche d'une bouteille et l'écran d'un rangement indiquent qui l'a créé(e) et qui l'a modifié(e) en dernier. **Réglages › Historique › Modifications** liste toutes les actions : ajouts, modifications (avec ce qui a changé), suppressions, bouteilles bues.
- Une fois tous les comptes créés, tu peux bloquer les nouvelles inscriptions : **Authentication › Sign In / Providers › Allow new users to sign up** (désactivé).

Les deux téléphones voient maintenant la même cave. Un ajout ou une bouteille bue d'un côté apparaît de l'autre en quelques secondes.

**Ajuster les rangements** : **Réglages › Rangements**. Touche un rangement pour changer son nom, son type et ses dimensions (nombre de cubes, de clayettes, de places). L'aperçu se met à jour en direct. Fais-le **avant** de placer les bouteilles.

---

## Au quotidien

- **Retrouver une bouteille** : tape dans la recherche (nom, domaine, appellation, millésime, région, cépage, accord) ou utilise les filtres. Dans l'onglet d'un rangement, les emplacements trouvés s'allument en bordeaux. Touche un emplacement pour voir ce qu'il contient.
- **Ajouter** : bouton **Ajouter**, puis **Appareil photo** (ou **Galerie**). Vérifie les champs **AUTO**, choisis le rangement et touche les places sur le plan. Dans le meuble à cubes, touche un triangle autant de fois qu'il contient de bouteilles.
- **Boire** : sur la fiche, **Bue ou offerte** › **On l'a bue**. Tu peux ajouter une note sur 5 et un commentaire. Le stock baisse, et la dégustation apparaît dans l'onglet **Dégustations** de l'accueil.
- **Déplacer** : sur la fiche, **Déplacer**, puis choisis les nouvelles places.
- **Dégustations** : en haut de l'accueil, bascule entre **La cave** et **Dégustations**. On y retrouve toutes les bouteilles bues ou offertes, avec leur note. Les filtres **1 ★ à 5 ★** marchent dans les deux vues (dans « La cave », sur la note moyenne de chaque vin). Touche une dégustation pour la modifier ou la supprimer : chacun peut modifier les siennes, un administrateur toutes.
- **Offrir une bouteille** : sur la fiche, **Bue ou offerte**, puis **Offerte** et, si tu veux, à qui. Pour une bouteille **reçue** en cadeau, remplis « Reçue en cadeau de » dans sa fiche.
- **À boire bientôt** : ce filtre regroupe les bouteilles dont la période idéale se termine cette année ou l'an prochain.
- **Sauvegarde** : **Réglages › Télécharger une sauvegarde**, de temps en temps (par exemple chaque trimestre).

## En cas de souci

| Problème | Solution |
|---|---|
| Le bandeau « Mode démo » reste affiché | `config.js` n'est pas rempli, ou la mise à jour GitHub n'est pas encore en ligne : attends 2 minutes et recharge. |
| « E-mail ou mot de passe incorrect » | Vérifie la saisie, ou utilise « Mot de passe oublié ». |
| « Code inconnu » en rejoignant la cave | Vérifie le code dans Réglages, sur le téléphone qui a créé la cave. |
| « Aucune clé de reconnaissance configurée » | Le secret `GEMINI_API_KEY` manque dans Supabase (étape 4b). |
| « Quota gratuit atteint » | Réessaie plus tard, ou remplis la fiche à la main. |
| L'appli ne charge plus rien après des semaines sans l'ouvrir | Un projet Supabase gratuit peut se mettre en pause après une longue inactivité. Ouvre supabase.com et clique sur **Restore project**. |
