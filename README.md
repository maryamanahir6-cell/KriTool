# KriTool_prj

Projet web développé avec [Laravel](https://laravel.com/framework/docs/12.x/lifecycle), configuré avec Pest pour les tests et Vite pour les assets frontend.

---

## Prérequis

- **PHP v.>=8.2** + **Composer** (via [XAMPP](https://www.apachefriends.org/) sur Windows ou environnement local)
- **Node.js** et **npm**
- **Git**
- **MySQL**

---

## Installation

Les dossiers `vendor/`, `node_modules/` et le fichier `.env` ne sont pas versionnés sur Git. Chaque membre de l'équipe doit suivre ces étapes :

1. **Cloner le dépôt et entrer dans le dossier :**

   git clone 'URL'

2. **Executer le script** kritool command

////////le backend
cd back

# Installer les dépendances PHP

composer install

# Créer et configurer le .env (pensez à configurer la BDD dedans)

cp .env.example .env

# Générer la clé de l'application et lancer les migrations

php artisan key:generate
php artisan migrate

# Lancer le serveur API (Terminal 1)

php artisan serve

/////////le front

# Dans un 2ème terminal, depuis la racine du projet :

cd front

# Installer les dépendances JS

npm install

# Lancer le serveur React (Terminal 2)

npm run dev

### Apres la creation du base de donne

#execute les migrations
php artisan migrate
