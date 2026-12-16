# Carrez Task Manager

Base fonctionnelle de gestion de tâches avec Laravel 12, React (Inertia) et MySQL.

## Fonctionnalités

- Inscription et connexion ; les inscriptions publiques créent uniquement des collaborateurs.
- Tâches personnelles avec création, édition, suppression, filtres par statut, priorité, projet et échéance.
- Tableau Kanban avec les colonnes À faire, En cours et Terminée.
- Projets personnels, tableau de bord avec des compteurs calculés depuis MySQL.
- Rôle administrateur : consultation de toutes les tâches et gestion des comptes.
- Vérification serveur des rôles et de la propriété des tâches/projets.

## Prérequis Windows

- PHP 8.2+, Composer, Node.js et npm.
- MySQL 8+ ou MariaDB 10.4+ démarré (par exemple avec XAMPP).

## Première installation

Dans PowerShell :

```powershell
cd "$HOME\Desktop\CarrezTaskManager"
Copy-Item .env.example .env
```

Créer une base indépendante dans phpMyAdmin (onglet **SQL**) en exécutant le contenu de `database/create_database.sql`, ou lancer :

```powershell
& "C:\xampp\mysql\bin\mysql.exe" -u root -e "CREATE DATABASE IF NOT EXISTS carrez_task_manager CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

Configurer `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME` et `DB_PASSWORD` dans `.env` selon votre installation MySQL. Définir aussi un mot de passe personnel pour `ADMIN_PASSWORD` avant de créer l’administrateur.

Puis :

```powershell
composer install
php artisan key:generate
npm install
php artisan migrate --seed
npm run build
```

Le compte administrateur initial utilise `ADMIN_EMAIL` et `ADMIN_PASSWORD` dans `.env` (valeurs par défaut : `admin@carrez.local` et `ChangeMe123!`). Changez le mot de passe avant utilisation.

## Démarrer en local

Ouvrir deux terminaux PowerShell dans le dossier du projet :

```powershell
php artisan serve --port=8123
```

```powershell
npm run dev
```

Ouvrir <http://127.0.0.1:8123>. Les collaborateurs peuvent s’inscrire depuis l’écran de connexion ; les comptes et rôles sont également administrables depuis **Utilisateurs**.

## Mettre à jour une installation existante

Les migrations sont additives et conservent les comptes et tâches existants. Après mise à jour du code, lancez uniquement :

```powershell
php artisan migrate
```

## Tests

```powershell
php artisan test
npm run build
```

Les tests utilisent une base SQLite en mémoire et ne modifient pas la base MySQL de développement.
