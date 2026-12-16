# KriTool

KriTool est une application de location d’outils et d’équipements entre particuliers. Le site public permet de rechercher du matériel par ville, catégorie ou prix, puis de consulter les résultats sur une liste ou une carte.

- **Client** — Réserver un équipement, choisir le retrait ou la livraison, suivre les paiements, déposer une réclamation et donner un avis.
- **Partenaire** — Publier et gérer des annonces, répondre aux demandes, consulter l’historique et suivre les paiements. Les annonces Premium actives apparaissent sur l’accueil.
- **Administration** — Suivre l’activité, traiter les réclamations, les demandes Premium et les versements.

Un même compte peut accéder aux espaces client et partenaire. La réservation de son propre équipement est bloquée par Laravel, quel que soit l’espace actif. Les espaces disposent de notifications adaptées au rôle, et les clients abonnés reçoivent les notifications de publication et de modification d’annonce.

## Prérequis

- PHP 8.2 ou plus récent avec Composer, `pdo_mysql`, `mbstring`, `xml`, `fileinfo` et `gd`.
- Node.js 22 recommandé, avec npm.
- MySQL 8 ou MariaDB, et Git.

Le frontend React 19, TypeScript et Vite se trouve dans `front/`. L’API Laravel 12 et les tests PHPUnit se trouvent dans `back/`.

## Installation locale sous Windows

Les commandes suivantes utilisent PowerShell. Démarrez MySQL, puis ouvrez un terminal à la racine du projet. Avec XAMPP, si `php` ou `mysql` est absent du PATH, utilisez l’exécutable correspondant dans `C:\xampp\php\` ou `C:\xampp\mysql\bin\`.

### 1. Préparer Laravel

```powershell
cd back
composer install
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Pour une installation neuve, configurez `back/.env` avec votre base locale. Gardez une seule ligne `FRONTEND_URL`. Les réglages ci-dessous lancent le projet sans serveur SMTP local et avec des sessions, du cache et des tâches gérés localement.

```dotenv
APP_ENV=local
APP_URL=http://127.0.0.1:8000
FRONTEND_URL=http://127.0.0.1:5173

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=kritool_local
DB_USERNAME=root
DB_PASSWORD=

CACHE_STORE=file
SESSION_DRIVER=file
QUEUE_CONNECTION=sync
MAIL_MAILER=log
```

Sur une nouvelle installation, générez la clé de l’application.

```powershell
php artisan key:generate
```

### 2. Importer le schéma et appliquer les migrations

Depuis `back/`, créez une base locale vide, puis importez [le schéma de démonstration](back/database/testing/location_objets_test.sql). L’import est aussi possible depuis phpMyAdmin en sélectionnant cette base. Les commandes utilisent le compte `root` de l’exemple. Ajoutez `-p` si votre compte a un mot de passe.

```powershell
mysql -h 127.0.0.1 -u root -e "CREATE DATABASE kritool_local CHARACTER SET utf8mb4"
mysql -h 127.0.0.1 -u root kritool_local -e "source database/testing/location_objets_test.sql"
```

Le fichier SQL contient déjà les tables métier. Appliquez les migrations suivantes à cette base importée. L’exécution de toutes les migrations historiques après l’import provoque notamment un conflit sur `personal_access_tokens`.

```powershell
$migrationsKriTool = @(
    '2026_12_15_020000_prepare_location_payments.php'
    '2026_12_15_030000_add_premium_expiration_notification_type.php'
    '2026_12_15_030000_un_equipement_par_annonce.php'
    '2026_12_15_040000_add_reservation_payment_preference.php'
    '2026_12_15_050000_track_partner_confirmation_email.php'
    '2026_12_16_020000_allow_automatic_reservation_closure.php'
)
foreach ($migration in $migrationsKriTool) {
    php artisan migrate --path="database/migrations/$migration"
    if ($LASTEXITCODE -ne 0) { throw "La migration $migration a échoué." }
}
```

### 3. Lancer KriTool

Dans le terminal Laravel, depuis `back/` :

```powershell
php artisan storage:link
php artisan serve --host=127.0.0.1 --port=8000
```

Dans un deuxième terminal, depuis la racine :

```powershell
cd front
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Ouvrez [KriTool en local](http://127.0.0.1:5173). Vite transmet `/api` et `/storage` à Laravel grâce à la configuration de `front/.env.example`. Avec le mode e-mail `log`, les messages de test et les codes 2FA se trouvent dans `back/storage/logs/laravel.log`.

### 4. Lancer les tâches planifiées

Dans un troisième terminal, depuis `back/` :

```powershell
php artisan schedule:work
```

Une réservation confirmée passe à « Terminée » après la fin de son dernier jour de location, à l’heure du Maroc. Le planificateur déclenche les formulaires d’évaluation, les relances et le rappel d’expiration du Premium. Les avis sont publiés après les deux réponses ou, pour un avis unique, au plus tôt sept jours après la fin de la location. L’ouverture des écrans de réservation rattrape aussi les clôtures échues pour le compte connecté.

## Lancer les tests

Créez une base MySQL locale vide dédiée, par exemple `location_objets_test`. Importez-y le même fichier SQL et appliquez les six migrations de la section d’installation. Dans un terminal de test, définissez les variables avant de lancer les migrations et PHPUnit. Adaptez l’utilisateur et le mot de passe à votre MySQL local. `DB_URL` doit être vide pour éviter d’hériter d’une URL de connexion distante.

```powershell
$env:APP_ENV = 'testing'
$env:DB_CONNECTION = 'mysql'
$env:DB_HOST = '127.0.0.1'
$env:DB_PORT = '3306'
$env:DB_DATABASE = 'location_objets_test'
$env:DB_USERNAME = 'root'
$env:DB_PASSWORD = ''
$env:DB_URL = ''
php artisan test
```

Pour vérifier les types et compiler le frontend, lancez `npm run build` depuis `front/`.

## Déploiement

- **Frontend** — Le projet Vercel utilise `front/` comme racine, `npm run build` et le dossier de sortie `dist/`. Configurez `VITE_API_BASE_URL` sur l’URL HTTPS publique de Laravel suivie de `/api`. Si les médias ont une autre origine publique, configurez `VITE_MEDIA_BASE_URL`.
- **Backend** — Configurez `APP_URL`, `FRONTEND_URL`, MySQL et SMTP sur l’hébergement Laravel. Appliquez les migrations attendues sur le schéma déployé, dont la migration de clôture automatique. Exécutez le planificateur toutes les minutes via `php artisan schedule:run` ou avec un processus `schedule:work` supervisé.
- **Photos** — Montez un volume persistant, pointez `PUBLIC_STORAGE_PATH` vers le dossier public de ce volume et vérifiez l’accès à une URL `/storage/objets/…` après un redéploiement.
- **Secrets** — Renseignez les identifiants de base, les paramètres SMTP et les clés de paiement dans les variables du serveur Laravel.

[Ouvrir le site déployé](https://kritoolfront.vercel.app)
