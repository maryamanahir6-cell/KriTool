# Livraison KriTool

## Mes réservations et mode de paiement

Le 500 venait de la lecture de la colonne « action » des notifications avant son ajout en base. Le tableau de bord accepte désormais les deux schémas. Le contrôleur a renvoyé HTTP 200 avec une collection de réservations lors d'une lecture sur la base Railway configurée.

Sur la fiche d'un autre partenaire, choisissez « Paiement en main propre » ou « Paiement en ligne ». La migration de préférence permet de conserver ce choix avec la réservation. Dans « Mes réservations », une réservation confirmée propose « Voir le paiement ». L'entrée « Paiements » du menu permet aussi de choisir la réservation. Le formulaire de démonstration affiche Visa et Mastercard et le reçu réapparaît à la réouverture du lien.

## Routes

| Usage | Route |
| --- | --- |
| Fiche et demande de réservation | « /equipement/:id » et « POST /api/reservations » |
| Ajout et édition de l'annonce | « POST /api/partenaire/annonces » et « PATCH /api/partenaire/annonces/{id} » |
| Tableau de bord et cloche client | « GET /api/client/dashboard » |
| Notifications client | « GET /api/notifications », « PATCH /api/notifications/{id}/lire » et « PATCH /api/notifications/lire-toutes » |
| Notifications partenaire | Mêmes opérations sous « /api/partenaire/notifications » |
| Réclamation ciblée | « /dashboard/claims?reclamation=42 » ou « /partner/claims?reclamation=42 », avec « GET /api/reclamations/42 » |
| Acceptation | « POST /api/partenaire/demandes/{id}/accepter » |
| Lien de l'e-mail et de la notification d'acceptation | « /dashboard/payments?reservation=42 » |
| Lecture et confirmation du paiement | « GET /api/client/reservations/42/paiement » et « POST /api/client/reservations/42/paiement » |
| Reçus, total net et impayés partenaire | « GET /api/partenaire/paiements-locations » |

## Simulation de paiement

| Champ | Emplacement | Obligatoire | Format | Exemple accepté |
| --- | --- | --- | --- | --- |
| Mode de paiement | Formulaire de réservation | Choix prérempli | Option « main » ou « en_ligne » envoyée avec la demande | « En ligne » |
| Réseau | Formulaire de paiement | Choix prérempli | Visa ou Mastercard | Mastercard |
| Numéro | Formulaire de paiement | Oui | Carte de démonstration avec ou sans espaces | 1234 1234 1234 1234 |
| Expiration | Formulaire de paiement | Oui | MM/AA avec un mois de 01 à 12 | 10/05 |
| CVC | Formulaire de paiement | Oui | Chaîne de trois chiffres | 007 |
| Jeton | En-tête HTTP du paiement | Oui | Bearer Sanctum | Jeton du client de test |
| Réservation | URL du paiement | Oui | Identifiant entier | 42 |
| cle_idempotence | Corps JSON du POST de paiement | Oui | UUID réutilisé lors des nouvelles tentatives | 8bdbb743-b795-4e8c-b218-0d75b3b6a412 |

Le numéro de carte, la date, le CVC et le réseau restent dans le formulaire. Le POST de paiement transmet uniquement la clé d'idempotence. Le client règle 140 MAD pour 100 MAD de location et 40 MAD de livraison dans l'exemple ci-dessous. La caution de 100 MAD est affichée séparément. Le partenaire reçoit 134 MAD après la commission existante de 6 % sur la location.

```http
POST /api/client/reservations/42/paiement
Authorization: Bearer <jeton-du-client>
Content-Type: application/json

{"cle_idempotence":"8bdbb743-b795-4e8c-b218-0d75b3b6a412"}
```

Extrait de la réponse HTTP 201 à la première confirmation. Un nouvel appel pour le même règlement renvoie HTTP 200 et la même référence.

```json
{
  "reservation_id": 42,
  "reference": "RES-42",
  "statut": "confirmee",
  "prix_location": 100,
  "frais_livraison": 40,
  "total_a_payer": 140,
  "caution": 100,
  "reste_a_payer": 0,
  "peut_payer": false,
  "paiement": {
    "montant": 140,
    "statut": "confirme",
    "reference_transaction": "LOC-6d9bd8dd962f0b40a81fa001",
    "date_paiement": "2026-12-15T14:00:00+01:00"
  }
}
```

## Migrations et XAMPP

Le fichier « back/.env » de ce poste désigne Railway. Pour migrer une base locale, configurez d'abord « back/.env » avec la base MySQL XAMPP et faites une sauvegarde. Les trois migrations ont été exécutées sur une base de test temporaire. La migration de quantité archive les anciennes valeurs différentes de 1 et conserve les montants de réservation. Elle retire aussi la valeur estimée. La migration de paiement crée les tables nécessaires lorsqu'elles sont absentes.

```powershell
Set-Location C:\xampp\htdocs\KriTool\back
C:\xampp\php\php.exe artisan migrate:status
C:\xampp\php\php.exe artisan migrate --path=database/migrations/2026_12_15_020000_prepare_location_payments.php
C:\xampp\php\php.exe artisan migrate --path=database/migrations/2026_12_15_030000_un_equipement_par_annonce.php
C:\xampp\php\php.exe artisan migrate --path=database/migrations/2026_12_15_040000_add_reservation_payment_preference.php
C:\xampp\php\php.exe artisan schedule:work
```

Pour rejouer les confirmations d'e-mail en attente depuis le dossier « back » avec cette commande.

```powershell
C:\xampp\php\php.exe artisan reservations:renvoyer-confirmations
```

Pour compiler le frontend depuis « front », exécutez « npm run build ».

## Vérifications

- TypeScript et compilation Vite réussis. Laravel/MariaDB a passé 114 tests et 865 assertions après les trois migrations.
- La base de test a conservé une quantité historique de 3 dans l'archive. Avec un tarif de 20 MAD par trajet, les montants contrôlés sont 0, 20 et 40 MAD. Une modification du tarif a laissé le dernier frais enregistré à 40 MAD.
- Deux requêtes de confirmation concurrentes ont donné une confirmation et un refus pour chevauchement. Deux POST de paiement concurrents avec deux clés ont donné un seul règlement et la même référence dans les deux réponses.
- Le test à deux comptes a confirmé la notification, le lien et le montant dans l'e-mail, le règlement client puis le reçu chez le bon partenaire. Un tiers a été bloqué. L'e-mail a été capturé par le transport de test Laravel sans envoi à une boîte réelle.
- Le test 2FA a simulé huit secondes d'envoi. Laravel a renvoyé 112 secondes restantes, accepté un code encore valable et refusé l'ancien code ainsi que le code arrivé à expiration.
- Chrome avec API simulée a ouvert depuis la cloche client la bonne réclamation, l’a affichée sous « Résolues » et a marqué la notification comme lue. Il a aussi vérifié Visa et Mastercard, le paiement avec 10/05 et 007, le reçu après rechargement, le collage du code 2FA et les tentatives affichées.

## Railway

Le tableau de bord a été vérifié en lecture seule. Aucune migration ni écriture n'a été exécutée sur Railway. Vérifiez le schéma avant d'appliquer les migrations, configurez « FRONTEND_URL » avec l'adresse publique du frontend, vérifiez le transport d'e-mail et activez le planificateur Laravel pour reprendre les confirmations en attente. Le test de réception dans une vraie boîte mail et celui du parcours Premium sur Railway restent à faire.

## Fichiers modifiés

- [back/.env.example](back/.env.example)
- [back/app/Http/Controllers/AuthController.php](back/app/Http/Controllers/AuthController.php)
- [back/app/Http/Controllers/Client/DashboardController.php](back/app/Http/Controllers/Client/DashboardController.php)
- [back/app/Http/Controllers/Client/PaiementReservationController.php](back/app/Http/Controllers/Client/PaiementReservationController.php)
- [back/app/Http/Controllers/Client/ProfilClientController.php](back/app/Http/Controllers/Client/ProfilClientController.php)
- [back/app/Http/Controllers/Client/ReservationController.php](back/app/Http/Controllers/Client/ReservationController.php)
- [back/app/Http/Controllers/Partenaire/AnnonceController.php](back/app/Http/Controllers/Partenaire/AnnonceController.php)
- [back/app/Http/Controllers/Partenaire/DemandeController.php](back/app/Http/Controllers/Partenaire/DemandeController.php)
- [back/app/Http/Controllers/Partenaire/NotificationController.php](back/app/Http/Controllers/Partenaire/NotificationController.php)
- [back/app/Http/Controllers/Partenaire/ProfilPartenaireController.php](back/app/Http/Controllers/Partenaire/ProfilPartenaireController.php)
- [back/app/Http/Controllers/Partenaire/VersementController.php](back/app/Http/Controllers/Partenaire/VersementController.php)
- [back/app/Http/Controllers/RechercheController.php](back/app/Http/Controllers/RechercheController.php)
- [back/app/Services/CodeParEmail.php](back/app/Services/CodeParEmail.php)
- [back/app/Services/ConfirmationReservation.php](back/app/Services/ConfirmationReservation.php)
- [back/config/app.php](back/config/app.php)
- [back/database/migrations/2026_12_15_020000_prepare_location_payments.php](back/database/migrations/2026_12_15_020000_prepare_location_payments.php)
- [back/database/migrations/2026_12_15_030000_un_equipement_par_annonce.php](back/database/migrations/2026_12_15_030000_un_equipement_par_annonce.php)
- [back/database/migrations/2026_12_15_040000_add_reservation_payment_preference.php](back/database/migrations/2026_12_15_040000_add_reservation_payment_preference.php)
- [back/resources/views/emails/confirmation-reservation.blade.php](back/resources/views/emails/confirmation-reservation.blade.php)
- [back/routes/api.php](back/routes/api.php)
- [back/routes/console.php](back/routes/console.php)
- [back/tests/Feature/ClientDashboardTest.php](back/tests/Feature/ClientDashboardTest.php)
- [back/tests/Feature/EvaluationFlowTest.php](back/tests/Feature/EvaluationFlowTest.php)
- [back/tests/Feature/PartenaireAnnonceGestionTest.php](back/tests/Feature/PartenaireAnnonceGestionTest.php)
- [back/tests/Feature/PartenaireAnnonceTest.php](back/tests/Feature/PartenaireAnnonceTest.php)
- [back/tests/Feature/PartenaireDemandesTest.php](back/tests/Feature/PartenaireDemandesTest.php)
- [back/tests/Feature/PasswordResetTest.php](back/tests/Feature/PasswordResetTest.php)
- [back/tests/Feature/RechercheAnnonceTest.php](back/tests/Feature/RechercheAnnonceTest.php)
- [back/tests/Feature/ReclamationPartenaireTest.php](back/tests/Feature/ReclamationPartenaireTest.php)
- [back/tests/Feature/TwoFactorTest.php](back/tests/Feature/TwoFactorTest.php)
- [front/src/features/account/pages/ReclamationsPage.tsx](front/src/features/account/pages/ReclamationsPage.tsx)
- [front/src/features/annonces/annonces.api.ts](front/src/features/annonces/annonces.api.ts)
- [front/src/features/annonces/annonces.types.ts](front/src/features/annonces/annonces.types.ts)
- [front/src/features/auth/api/profileApi.js](front/src/features/auth/api/profileApi.js)
- [front/src/features/auth/components/CodeEmailCard.tsx](front/src/features/auth/components/CodeEmailCard.tsx)
- [front/src/features/auth/components/Inscription.jsx](front/src/features/auth/components/Inscription.jsx)
- [front/src/features/auth/components/MotDePasseOublie.jsx](front/src/features/auth/components/MotDePasseOublie.jsx)
- [front/src/features/auth/components/VerificationEmail.jsx](front/src/features/auth/components/VerificationEmail.jsx)
- [front/src/features/catalogue/useRechercheAnnonces.ts](front/src/features/catalogue/useRechercheAnnonces.ts)
- [front/src/features/client/api/clientApi.js](front/src/features/client/api/clientApi.js)
- [front/src/features/client/pages/Notifications.jsx](front/src/features/client/pages/Notifications.jsx)
- [front/src/features/notifications/partenaireNotifications.ts](front/src/features/notifications/partenaireNotifications.ts)
- [front/src/features/partner/data/annonceDraft.ts](front/src/features/partner/data/annonceDraft.ts)
- [front/src/features/partner/pages/AjouterAnnonce.tsx](front/src/features/partner/pages/AjouterAnnonce.tsx)
- [front/src/features/partner/pages/FicheClientPage.tsx](front/src/features/partner/pages/FicheClientPage.tsx)
- [front/src/features/partner/pages/ModifierAnnoncePage.tsx](front/src/features/partner/pages/ModifierAnnoncePage.tsx)
- [front/src/features/partner/pages/NotificationsPartenairePage.tsx](front/src/features/partner/pages/NotificationsPartenairePage.tsx)
- [front/src/features/partner/pages/ProfilPartenairePage.tsx](front/src/features/partner/pages/ProfilPartenairePage.tsx)
- [front/src/features/partner/pages/SuiviPaiementsPage.tsx](front/src/features/partner/pages/SuiviPaiementsPage.tsx)
- [front/src/features/public/pages/FicheObjetPage.tsx](front/src/features/public/pages/FicheObjetPage.tsx)
- [front/src/features/reclamations/reclamations.api.ts](front/src/features/reclamations/reclamations.api.ts)
- [front/src/features/reclamations/reclamations.types.ts](front/src/features/reclamations/reclamations.types.ts)
- [front/src/features/reservations/InterfaceDemandes.tsx](front/src/features/reservations/InterfaceDemandes.tsx)
- [front/src/features/reservations/demandesPartenaire.api.ts](front/src/features/reservations/demandesPartenaire.api.ts)
- [front/src/features/workspace/WorkspacePages.jsx](front/src/features/workspace/WorkspacePages.jsx)
- [front/src/layouts/DashboardLayout.jsx](front/src/layouts/DashboardLayout.jsx)
- [front/src/routes/AuthRoutes.jsx](front/src/routes/AuthRoutes.jsx)
- [front/src/shared/notifications/NotificationsPage.tsx](front/src/shared/notifications/NotificationsPage.tsx)
