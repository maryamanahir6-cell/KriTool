# Analyse du projet KriTool

Date : 3 décembre 2026

## 1. Résumé exécutif

Le projet est composé de deux applications :

- **Frontend** : React 19, React Router et TypeScript/JavaScript avec Vite.
- **Backend** : Laravel 12, PHP 8.2+, Sanctum, MySQL et PHPUnit.

### Verdict global

| Domaine | Statut |
|---|---|
| Compilation frontend | **Fonctionne** |
| Routage principal frontend | **Partiellement fonctionnel** |
| API Laravel | **Code présent, mais non validé à l’exécution ici** |
| Base MySQL | **Indisponible pendant les tests** |
| Authentification complète | **Présente côté frontend/backend, dépendante de MySQL et de l’e-mail** |
| Dashboard client | **Partiellement intégré au backend** |
| Recherche publique | **Frontend/backend présents, mais le chemin réseau doit être vérifié** |
| Publication d’annonce partenaire | **Uniquement locale/démonstration** |
| Réservation, avis, favoris, messagerie, réclamations | **Principalement uniquement en front ou non reliés au backend** |

## 2. Vérifications exécutées

### Frontend

Commande exécutée :

```text
npm run build
```

Résultat :

- Compilation TypeScript réussie.
- Build Vite réussi.
- 1635 modules transformés.
- Bundle principal généré dans `front/dist`.

Conclusion : le frontend contenu dans `front/src/App.jsx` compile correctement pour la production.

### Backend

Commande exécutée :

```text
php artisan test
```

Résultat :

- 2 tests réussis.
- 23 tests échoués.
- Tous les échecs observés sont des erreurs PDO.
- Laravel n’a pas pu se connecter à MySQL :

```text
SQLSTATE[HY000] [2002] No connection could be made because the target machine actively refused it
```

Les tests échoués ne permettent pas de conclure que la logique applicative est incorrecte : ils échouent actuellement au niveau de la connexion à la base de données.

## 3. Technologies détectées

### Frontend

- React 19
- React Router DOM 7
- TypeScript 5.8
- Vite 6
- Lucide React
- GSAP
- IndexedDB pour les brouillons d’annonces
- `localStorage` pour le token et certaines préférences

### Backend

- Laravel 12
- PHP 8.2+
- Laravel Sanctum
- PHPUnit 11
- MySQL via les variables d’environnement
- Envoi d’e-mails via SMTP/Mailtrap
- Cache fichier pour les réinitialisations de mot de passe

## 4. Fonctionnalités fonctionnelles ou bien mises en place

### 4.1 Compilation et navigation générale

Les éléments suivants sont présents dans le chemin réellement utilisé par `front/src/main.tsx` :

- Page d’accueil publique.
- Barre de navigation publique.
- Modales/pages de connexion.
- Inscription.
- Vérification par code 2FA.
- Mot de passe oublié.
- Dashboard client.
- Route partenaire pour l’ajout d’une annonce.
- Routes 404.

Le build de production de cette chaîne fonctionne.

### 4.2 Inscription

**Statut : intégré front/back, non vérifié sans MySQL.**

Frontend :

- [Connexion.jsx](C:/xampp/htdocs/KriTool/front/src/components/auth/Connexion.jsx)
- [Inscription.jsx](C:/xampp/htdocs/KriTool/front/src/components/auth/Inscription.jsx)
- [VerificationEmail.jsx](C:/xampp/htdocs/KriTool/front/src/components/auth/VerificationEmail.jsx)

Backend :

- `POST /api/inscription`
- `POST /api/connexion`
- `POST /api/2fa/verifier`
- `POST /api/2fa/renvoyer`

Points positifs :

- Validation des données côté Laravel.
- Hashage des mots de passe.
- Génération de code 2FA à six chiffres.
- Hashage du code 2FA avant stockage.
- Limitation du nombre de tentatives.
- Limitation du débit des routes sensibles.
- Gestion des comptes suspendus.
- Création d’un token Sanctum après vérification.

### 4.3 Mot de passe oublié

**Statut : intégré front/back, non vérifié sans MySQL.**

Fonctionnel dans le code :

- Envoi d’un code.
- Vérification du code.
- Création d’un jeton temporaire.
- Réinitialisation du mot de passe.
- Suppression des sessions après modification.

Routes concernées :

- `POST /api/mot-de-passe/envoyer-code`
- `POST /api/mot-de-passe/verifier-code`
- `POST /api/mot-de-passe/reinitialiser`
- `POST /api/mot-de-passe/renvoyer-code`

### 4.4 Dashboard client

**Statut : intégré front/back, mais avec un mode démonstration optionnel.**

Frontend :

- [Overview.jsx](C:/xampp/htdocs/KriTool/front/src/pages/client/Overview.jsx)
- [useDashboardData.js](C:/xampp/htdocs/KriTool/front/src/hooks/useDashboardData.js)
- [clientApi.js](C:/xampp/htdocs/KriTool/front/src/api/clientApi.js)

Backend :

- `GET /api/client/dashboard`
- Route protégée par `auth:sanctum`

Le frontend peut utiliser des données simulées si :

```text
VITE_USE_MOCK_DASHBOARD=true
```

Avec `false`, il appelle l’API Laravel et exige un token dans `localStorage`.

Le backend calcule :

- Le nombre total de réservations actives.
- Les réservations de la semaine.
- Les demandes en attente.
- Les locations en cours.
- Les locations terminées.
- La progression du mois.
- Les trois dernières notifications.

### 4.5 Recherche d’annonces

**Statut : intégré dans le code, avec une configuration réseau à vérifier.**

Frontend :

- [Hero.jsx](C:/xampp/htdocs/KriTool/front/src/components/Hero.jsx)

Backend :

- `GET /api/recherche`
- `GET /api/recherche/villes`
- `GET /api/recherche/categories`

Le backend fournit :

- Recherche textuelle.
- Filtre ville.
- Filtre catégorie.
- Filtre prix maximum.
- Filtre partenaire.
- Tri récent/prix.
- Pagination.
- Calcul de la note moyenne.
- Mise en avant des annonces premium.

Point d’attention : [Hero.jsx](C:/xampp/htdocs/KriTool/front/src/components/Hero.jsx) utilise des URL relatives `/api/...`. Sans proxy Vite ou même origine, il peut chercher les API sur le serveur du frontend plutôt que sur Laravel.

## 5. Fonctionnalités présentes uniquement côté frontend

### 5.1 Ajout d’annonce partenaire

L’écran [AjouterAnnonce.tsx](C:/xampp/htdocs/KriTool/front/src/components/partner/AjouterAnnonce.tsx) permet :

- Ajouter jusqu’à six photos.
- Refuser les fichiers non JPG/PNG.
- Limiter chaque photo à 2 Mo.
- Enregistrer un brouillon dans IndexedDB.
- Prévisualiser l’annonce.
- Gérer les champs tarifaires et de disponibilité.

Limites :

- Aucun appel API.
- L’annonce n’est pas publiée.
- Les photos ne sont pas envoyées au serveur.
- La bannière affiche explicitement « Mode démonstration ».
- La prévisualisation indique « Brouillon non publié ».
- Aucun chemin backend d’ajout ou de modification d’annonce n’est actuellement enregistré dans `back/routes/api.php`.

### 5.2 Sections client en attente

Les routes suivantes existent mais utilisent des composants temporaires :

- Mes réservations.
- Locations en cours.
- Historique.
- Favoris.
- Notifications.
- Mes avis.
- Réclamations.
- Paramètres.

Elles affichent actuellement seulement :

> « Cette section de l’espace client sera développée prochainement. »

La nouvelle réservation affiche aussi une modale temporaire et aucune création réelle.

### 5.3 Pages frontend non raccordées aux routes actives

Beaucoup de fichiers présents dans `front/src/pages` ne sont pas importés par le routeur actif principal :

- Tableau de bord partenaire.
- Mes annonces.
- Modifier une annonce.
- Demandes reçues.
- Détail demande/location.
- Historique partenaire.
- Premium partenaire.
- Avis partenaire.
- Tableau de bord administrateur.
- Comptes signalés.
- Demandes premium.
- Modération des avis.
- Réclamations administrateur.
- Messagerie.
- Notifications.
- Préférences d’alertes.
- Évaluations.
- Fiches partenaires.
- Pages publiques FAQ, contact, confidentialité, conditions.

Ces écrans sont donc **présents dans le dépôt**, mais ne sont pas accessibles depuis le routeur chargé par [main.tsx](C:/xampp/htdocs/KriTool/front/src/main.tsx) dans la configuration actuelle.

### 5.4 Services frontend sans route backend correspondante

Le dossier `front/src/features` contient des types, composants ou clients API pour :

- Annonces.
- Réservations.
- Favoris.
- Évaluations.
- Messagerie.
- Notifications.
- Profils.
- Réclamations.
- Premium.
- Administration.

Dans le backend actif, aucun contrôleur ou route Laravel ne correspond actuellement à ces domaines. Ils doivent être considérés comme des maquettes, prototypes ou fonctionnalités seulement frontales tant que leurs appels ne sont pas reliés à l’API.

## 6. Fonctionnalités présentes uniquement côté backend

Les éléments backend suivants existent sans surface frontend complète correspondante :

### 6.1 Authentification backend

- Inscription.
- Connexion.
- 2FA.
- Déconnexion.
- Profil connecté.
- Réinitialisation de mot de passe.

Le front utilise une partie de ces API, mais certaines fonctions sont encore codées directement avec des URL locales dans les composants.

### 6.2 Recherche backend

Le contrôleur `RechercheController` contient une recherche complète sur les tables :

- `annonces`
- `objets`
- `categories`
- `utilisateurs`
- `evaluations`
- `reservations`

Cette fonctionnalité n’est pas encore entièrement représentée par une vraie page catalogue unifiée dans le routeur actif.

### 6.3 Dashboard backend

Le dashboard client possède des calculs SQL complets, mais la récupération des notifications et statistiques dépend des tables réelles :

- `reservations`
- `notifications`

### 6.4 Fichiers routiers backend vides

Les fichiers suivants existent mais ne contiennent aucune route active :

- `back/routes/annonces.php`
- `back/routes/auth.php`
- `back/routes/reservations.php`
- `back/routes/search.php`

Ils ne sont pas enregistrés dans `bootstrap/app.php`.

### 6.5 Modèles et données backend non exposés

Le dépôt contient beaucoup de migrations SQL externes et des tables de domaine, mais peu ou aucune API Laravel active pour :

- Annonces.
- Objets.
- Réservation.
- Paiement.
- Caution.
- Évaluation.
- Favori.
- Réclamation.
- Messagerie.
- Administration.
- Gestion premium.

## 7. Problèmes observés

### 7.1 Critiques

1. **MySQL n’est pas disponible pendant les tests.**
   - 23 tests Laravel échouent avant d’exercer leur logique.
   - Il faut démarrer MySQL/XAMPP et vérifier les variables `DB_*`.

2. **La publication d’une annonce n’existe pas encore.**
   - Le formulaire partenaire se limite au brouillon local.
   - Il n’envoie aucune donnée à Laravel.

3. **La majorité du module réservation n’est pas implémentée bout en bout.**
   - Les écrans front existent ou sont simulés.
   - Les routes backend sont absentes.

4. **Plusieurs dossiers frontend ne sont pas raccordés au routeur actif.**
   - 79 fichiers TypeScript/TSX sont présents.
   - Beaucoup ne sont jamais importés par le routeur réellement chargé.

### 7.2 Importants

1. **URLs API codées en dur.**
   - `http://127.0.0.1:8000/api` apparaît dans les écrans d’inscription et de connexion.
   - Cela peut casser sur un autre PC, en déploiement ou sur une adresse différente.

2. **Mélange de plusieurs architectures frontend.**
   - `App.jsx` charge `routes/AppRoutes.jsx`.
   - `App.tsx` contient un routeur alternatif complet.
   - `Hero.jsx` est utilisé par les routes actives.
   - `Hero.tsx` et `catalogue.ts` appartiennent surtout au routeur alternatif.

   Seul `App.jsx` est chargé par `main.tsx`.

3. **Recherche publique dépendante d’une même origine ou d’un proxy.**
   - Les appels utilisent `/api/recherche`.

4. **Données simulées mélangées à l’application réelle.**
   - Dashboard avec données mock.
   - Annonces avec catalogue local.
   - Réservation avec simulation locale.

5. **Gestion du token uniquement frontale.**
   - Le token Sanctum est recherché dans `localStorage`.
   - Certaines routes n’ont pas de garde d’authentification visible côté frontend.

### 7.3 Mineurs ou à améliorer

- Documentation des variables d’environnement à compléter.
- Cache de mots de passe configuré en cache `database/file` selon les environnements.
- E-mails SMTP non encore vérifiés.
- Quelques composants contiennent des commentaires temporaires.
- Divers écrans utilisent encore des textes de démonstration.
- Certaines pages ont été déplacées ou dupliquées : une copie de secours `front_backup_20261202_164316` existe et devrait être exclue du développement normal.

## 8. Tableau synthétique par fonctionnalité

| Fonctionnalité | Front | Back | Intégrée | Statut |
|---|---:|---:|---:|---|
| Page d’accueil | Oui | Non | Oui | **OK pour le build** |
| Recherche/filtre d’annonces | Oui | Oui | Partielle | À tester avec Laravel/MySQL |
| Inscription | Oui | Oui | Oui | À tester avec MySQL/e-mail |
| Connexion | Oui | Oui | Oui | À tester avec MySQL/e-mail |
| Code 2FA | Oui | Oui | Oui | À tester avec MySQL/e-mail |
| Mot de passe oublié | Oui | Oui | Oui | À tester avec MySQL/e-mail |
| Dashboard client | Oui | Oui | Oui | Démonstration possible |
| Ajout d’annonce | Oui | Non | Non | **Front uniquement** |
| Brouillon d’annonce | Oui | Non | Local | **Fonctionnel sans serveur** |
| Réservations | Partielle | Non | Non | Non implémentée |
| Locations actives | Partielle | Non | Non | Non implémentée |
| Historique | Partielle | Non | Non | Non implémentée |
| Favoris | Prototype | Non | Non | Non implémentée |
| Avis | Prototype | Non | Non | Non implémentée |
| Messagerie | Prototype | Non | Non | Non implémentée |
| Réclamations | Prototype | Non | Non | Non implémentée |
| Administration | Prototypage | Non | Non | Non routée |
| Premium partenaire | Prototypage | Non | Non | Non routée |
| Profil partenaire | Prototypage | Non | Non | Non routée |

## 9. Priorités recommandées

1. Démarrer MySQL/XAMPP, migrer la base et relancer les tests Laravel.
2. Centraliser l’URL API dans `VITE_API_BASE_URL`.
3. Supprimer les URL locales en dur dans les composants d’authentification.
4. Ajouter des routes Laravel pour les annonces, objets, réservations, favoris, évaluations, réclamations et messages.
5. Relier le formulaire partenaire à l’API et aux fichiers multipart.
6. Simplifier les deux architectures frontend actuelles : garder un seul routeur principal.
7. Raccorder ou supprimer les pages TypeScript orphelines.
8. Ajouter des tests frontend pour les formulaires, les routes et les appels API.
9. Remplacer les données mock par des données API en production.
10. Ajouter une authentification visible et cohérente sur toutes les routes privées.
