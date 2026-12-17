
/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
DROP TABLE IF EXISTS `abonnements_notification`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `abonnements_notification` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `client_id` int(10) unsigned NOT NULL,
  `categorie_id` int(10) unsigned DEFAULT NULL,
  `ville` varchar(80) DEFAULT NULL,
  `objet_id` int(10) unsigned DEFAULT NULL COMMENT 'NULL = pas d abonnement a un objet precis',
  `partenaire_id` int(10) unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_abonnement_client_objet` (`client_id`,`objet_id`),
  UNIQUE KEY `uq_abonnement_client_partenaire` (`client_id`,`partenaire_id`),
  KEY `idx_abonnements_client` (`client_id`),
  KEY `idx_abonnements_filtre` (`categorie_id`,`ville`),
  KEY `idx_abonnements_objet` (`objet_id`),
  KEY `idx_abonnement_partenaire` (`partenaire_id`),
  CONSTRAINT `fk_abonnement_partenaire` FOREIGN KEY (`partenaire_id`) REFERENCES `utilisateurs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_abonnements_categorie` FOREIGN KEY (`categorie_id`) REFERENCES `categories` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_abonnements_client` FOREIGN KEY (`client_id`) REFERENCES `utilisateurs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_abonnements_objet` FOREIGN KEY (`objet_id`) REFERENCES `objets` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=51 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

INSERT INTO `abonnements_notification` VALUES (1,4,1,'Tétouan',NULL,NULL),(2,5,NULL,'Tanger',NULL,NULL),(3,5,NULL,NULL,4,NULL);
DROP TABLE IF EXISTS `annonces`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `annonces` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `objet_id` int(10) unsigned NOT NULL,
  `prix_par_jour` decimal(10,2) NOT NULL,
  `ville` varchar(80) NOT NULL,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `date_dispo_debut` date NOT NULL,
  `date_dispo_fin` date NOT NULL,
  `livraison_possible` tinyint(1) NOT NULL DEFAULT 0,
  `frais_livraison` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Prix d un trajet (aller ou retour)',
  `premium_debut` date DEFAULT NULL COMMENT 'NULL = annonce non premium',
  `premium_fin` date DEFAULT NULL COMMENT '1 semaine, 15 jours ou 1 mois apres le debut',
  `statut` enum('active','inactive','archivee') NOT NULL DEFAULT 'active',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_annonces_objet` (`objet_id`),
  KEY `idx_annonces_ville` (`ville`),
  KEY `idx_annonces_statut` (`statut`),
  KEY `idx_annonces_premium` (`premium_fin`),
  CONSTRAINT `fk_annonces_objet` FOREIGN KEY (`objet_id`) REFERENCES `objets` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=434 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

INSERT INTO `annonces` VALUES (1,1,80.00,'Tétouan',35.5784520,-5.3683700,'2026-11-01','2027-03-31',0,0.00,'2026-11-20','2026-12-20','active','2026-12-01 11:50:47'),(2,2,50.00,'Tétouan',35.5750000,-5.3700000,'2026-11-01','2027-03-31',1,15.00,NULL,NULL,'active','2026-12-01 11:50:47'),(3,3,90.00,'Tanger',35.7595000,-5.8340000,'2026-11-01','2027-06-30',0,0.00,NULL,NULL,'active','2026-12-01 11:50:47'),(4,4,40.00,'Tanger',35.7610000,-5.8300000,'2026-11-01','2027-06-30',1,20.00,NULL,NULL,'active','2026-12-01 11:50:47'),(5,5,60.00,'Tétouan',35.5800000,-5.3650000,'2026-11-01','2027-03-31',0,0.00,NULL,NULL,'active','2026-12-01 11:50:47');
DROP TABLE IF EXISTS `annulations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `annulations` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `reservation_id` int(10) unsigned NOT NULL,
  `motif` enum('imprevu','changement_dates','trouve_ailleurs','autre') NOT NULL,
  `commentaire` text DEFAULT NULL,
  `date_annulation` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_annulations_reservation` (`reservation_id`),
  CONSTRAINT `fk_annulations_reservation` FOREIGN KEY (`reservation_id`) REFERENCES `reservations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

INSERT INTO `annulations` VALUES (1,5,'trouve_ailleurs','J ai trouve une échelle plus proche de chez moi.','2026-11-24 18:00:00');
DROP TABLE IF EXISTS `categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `categories` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `nom` varchar(80) NOT NULL,
  `description` text DEFAULT NULL,
  `icone` varchar(100) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_categories_nom` (`nom`)
) ENGINE=InnoDB AUTO_INCREMENT=18 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

INSERT INTO `categories` VALUES (1,'Perceuses et visseuses','Perceuses, perforateurs, visseuses','drill.svg'),(2,'Scies et découpe','Scies circulaires, sauteuses, meuleuses','saw.svg'),(3,'Ponçage et finition','Ponceuses, décapeurs thermiques','sander.svg'),(4,'Peinture','Pistolets, rouleaux, échafaudages légers','paint.svg'),(5,'Échelles et échafaudages','Échelles, escabeaux, échafaudages','ladder.svg'),(6,'Outils de mesure','Niveaux laser, télémètres, détecteurs','measure.svg'),(7,'Outillage à main','Marteaux, clés, pinces, établis','hand-tools.svg');
DROP TABLE IF EXISTS `codes_2fa`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `codes_2fa` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `utilisateur_id` int(10) unsigned NOT NULL,
  `reservation_id` int(10) unsigned DEFAULT NULL,
  `usage_code` enum('confirmation_reservation','fiche_client','profil_partenaire','profil_client','session_demande') DEFAULT NULL,
  `code_hash` varchar(255) NOT NULL,
  `expire_at` datetime NOT NULL COMMENT 'ex. 5 minutes apres la creation',
  `essais` tinyint(3) unsigned NOT NULL DEFAULT 0 COMMENT 'Limiter a 3-5 essais',
  `utilise` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_codes_2fa_user` (`utilisateur_id`,`utilise`,`expire_at`),
  KEY `fk_codes_2fa_reservation` (`reservation_id`),
  CONSTRAINT `fk_codes_2fa_reservation` FOREIGN KEY (`reservation_id`) REFERENCES `reservations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_codes_2fa_utilisateur` FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=117 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

DROP TABLE IF EXISTS `emails_confirmation_reservation`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `emails_confirmation_reservation` (
  `reservation_id` int(10) unsigned NOT NULL,
  `envoye_at` datetime DEFAULT NULL,
  `partenaire_en_attente` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`reservation_id`),
  KEY `emails_confirmation_reservation_envoye_at_index` (`envoye_at`),
  KEY `emails_confirmation_reservation_partenaire_en_attente_index` (`partenaire_en_attente`),
  CONSTRAINT `emails_confirmation_reservation_reservation_id_foreign` FOREIGN KEY (`reservation_id`) REFERENCES `reservations` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

DROP TABLE IF EXISTS `evaluations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `evaluations` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `reservation_id` int(10) unsigned NOT NULL,
  `auteur_id` int(10) unsigned NOT NULL,
  `cible_id` int(10) unsigned NOT NULL,
  `type_evaluation` enum('client_vers_partenaire','partenaire_vers_client') NOT NULL,
  `note_objet` tinyint(3) unsigned DEFAULT NULL COMMENT '1-5, seulement si le client evalue (etat de l objet)',
  `note_personne` tinyint(3) unsigned DEFAULT NULL COMMENT '1-5, sympathie de la personne evaluee',
  `commentaire` text DEFAULT NULL,
  `commentaire_objet` text DEFAULT NULL,
  `commentaire_personne` text DEFAULT NULL,
  `token` char(32) NOT NULL COMMENT 'Jeton unique du lien du formulaire',
  `date_demande` datetime NOT NULL DEFAULT current_timestamp() COMMENT 'Envoi du formulaire',
  `date_reponse` datetime DEFAULT NULL COMMENT 'NULL = formulaire pas encore rempli',
  `relance_envoyee` tinyint(1) NOT NULL DEFAULT 0,
  `visible` tinyint(1) NOT NULL DEFAULT 0,
  `email_envoye` tinyint(1) NOT NULL DEFAULT 0,
  `relance_2j_envoyee` tinyint(1) NOT NULL DEFAULT 0,
  `relance_5j_envoyee` tinyint(1) NOT NULL DEFAULT 0,
  `publication_prete` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_evaluations_token` (`token`),
  UNIQUE KEY `uq_evaluations_auteur_res` (`reservation_id`,`auteur_id`),
  KEY `idx_evaluations_cible` (`cible_id`,`visible`),
  KEY `idx_evaluations_email_demande` (`email_envoye`,`date_demande`),
  KEY `idx_evaluations_publication` (`publication_prete`,`date_demande`),
  KEY `fk_evaluations_auteur` (`auteur_id`),
  CONSTRAINT `fk_evaluations_auteur` FOREIGN KEY (`auteur_id`) REFERENCES `utilisateurs` (`id`),
  CONSTRAINT `fk_evaluations_cible` FOREIGN KEY (`cible_id`) REFERENCES `utilisateurs` (`id`),
  CONSTRAINT `fk_evaluations_reservation` FOREIGN KEY (`reservation_id`) REFERENCES `reservations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=275 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

INSERT INTO `evaluations` VALUES (1,1,4,2,'client_vers_partenaire',5,5,'Perceuse en très bon état, Sara très accueillante. Je recommande !',NULL,'Perceuse en très bon état, Sara très accueillante. Je recommande !','10c068ceed7511f1949c54e1ad8d237b','2026-11-05 17:00:00','2026-11-06 19:00:00',0,1,1,1,1,1),(2,1,2,4,'partenaire_vers_client',NULL,4,'Client ponctuel, objet rendu propre.',NULL,'Client ponctuel, objet rendu propre.','10c0810eed7511f1949c54e1ad8d237b','2026-11-05 17:00:00','2026-11-07 10:30:00',0,1,1,1,1,1),(3,2,4,2,'client_vers_partenaire',4,5,'Ponceuse efficace, livraison dans les temps.',NULL,'Ponceuse efficace, livraison dans les temps.','10c08429ed7511f1949c54e1ad8d237b','2026-11-12 18:00:00','2026-11-13 21:00:00',0,0,1,1,1,1),(4,2,2,4,'partenaire_vers_client',NULL,NULL,NULL,NULL,NULL,'10c08751ed7511f1949c54e1ad8d237b','2026-11-12 18:00:00',NULL,1,0,1,1,1,0),(5,9,5,3,'client_vers_partenaire',NULL,NULL,NULL,NULL,NULL,'10c0893fed7511f1949c54e1ad8d237b','2026-11-16 09:30:00',NULL,0,0,1,1,1,0),(6,9,3,5,'partenaire_vers_client',NULL,NULL,NULL,NULL,NULL,'10c08b3eed7511f1949c54e1ad8d237b','2026-11-16 09:30:00',NULL,0,0,1,1,1,0);
DROP TABLE IF EXISTS `messages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `messages` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `annonce_id` int(10) unsigned NOT NULL,
  `expediteur_id` int(10) unsigned NOT NULL,
  `destinataire_id` int(10) unsigned NOT NULL,
  `contenu` text NOT NULL,
  `lu` tinyint(1) NOT NULL DEFAULT 0,
  `date_envoi` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_messages_annonce` (`annonce_id`),
  KEY `idx_messages_destinataire` (`destinataire_id`,`lu`),
  KEY `fk_messages_expediteur` (`expediteur_id`),
  CONSTRAINT `fk_messages_annonce` FOREIGN KEY (`annonce_id`) REFERENCES `annonces` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_messages_destinataire` FOREIGN KEY (`destinataire_id`) REFERENCES `utilisateurs` (`id`),
  CONSTRAINT `fk_messages_expediteur` FOREIGN KEY (`expediteur_id`) REFERENCES `utilisateurs` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

INSERT INTO `messages` VALUES (1,1,5,2,'Bonjour, la perceuse est-elle disponible du 10 au 12 décembre ?',1,'2026-12-01 11:50:47'),(2,1,2,5,'Bonjour, oui elle est disponible. Vous pouvez faire la demande.',0,'2026-12-01 11:50:47');
DROP TABLE IF EXISTS `migrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `migrations` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `migration` varchar(255) NOT NULL,
  `batch` int(11) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

INSERT INTO `migrations` VALUES (1,'2026_12_15_020000_prepare_location_payments',1),(2,'2026_12_15_030000_add_premium_expiration_notification_type',2),(3,'2026_12_15_030000_un_equipement_par_annonce',3),(4,'2026_12_15_040000_add_reservation_payment_preference',4),(5,'2026_12_15_050000_track_partner_confirmation_email',5),(6,'2026_12_16_020000_allow_automatic_reservation_closure',6);
DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `notifications` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `utilisateur_id` int(10) unsigned NOT NULL,
  `type` enum('annonce','demande_reservation','reservation','annulation','retour','caution','evaluation','reclamation','compte','paiement','email_evaluation','email_confirmation','premium','demande_recue','reservation_annulee','retour_prevu','avis_client_publie','email_evaluation_envoye','email_confirmation_envoye','paiement_en_ligne_recu','premium_accepte','premium_refuse','premium_expiration_proche') NOT NULL,
  `annonce_id` int(10) unsigned DEFAULT NULL,
  `reservation_id` int(10) unsigned DEFAULT NULL,
  `reclamation_id` int(10) unsigned DEFAULT NULL,
  `message` varchar(255) NOT NULL,
  `lu` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `action` varchar(40) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_notifications_user` (`utilisateur_id`,`lu`,`created_at`),
  KEY `fk_notifications_annonce` (`annonce_id`),
  KEY `fk_notifications_reservation` (`reservation_id`),
  KEY `fk_notifications_reclamation` (`reclamation_id`),
  CONSTRAINT `fk_notifications_annonce` FOREIGN KEY (`annonce_id`) REFERENCES `annonces` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_notifications_reclamation` FOREIGN KEY (`reclamation_id`) REFERENCES `reclamations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_notifications_reservation` FOREIGN KEY (`reservation_id`) REFERENCES `reservations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_notifications_utilisateur` FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=317 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

INSERT INTO `notifications` VALUES (1,2,'demande_reservation',1,4,NULL,'Nouvelle demande de réservation pour votre perceuse',0,'2026-12-01 11:50:47',NULL),(2,4,'annonce',2,NULL,NULL,'Nouvelle annonce de ponçage à Tétouan',1,'2026-12-01 11:50:47',NULL),(3,1,'reclamation',NULL,2,1,'Nouvelle réclamation déposée à examiner',0,'2026-12-01 11:50:47',NULL),(4,3,'annulation',4,5,NULL,'Réservation du 15 au 17 décembre annulée par le client',0,'2026-12-01 11:50:47',NULL),(5,5,'caution',NULL,9,NULL,'Une retenue de 100 DH a été appliquée sur votre caution',0,'2026-12-01 11:50:47',NULL),(6,3,'reclamation',NULL,9,3,'Le client conteste la retenue de caution',0,'2026-12-01 11:50:47',NULL);
DROP TABLE IF EXISTS `objets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `objets` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `partenaire_id` int(10) unsigned NOT NULL,
  `categorie_id` int(10) unsigned NOT NULL,
  `nom` varchar(120) NOT NULL,
  `description` text DEFAULT NULL,
  `photo` varchar(255) DEFAULT NULL,
  `marque` varchar(80) DEFAULT NULL,
  `modele` varchar(80) DEFAULT NULL,
  `etat` enum('neuf','bon','use') NOT NULL DEFAULT 'bon',
  `caution` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Caution PAR exemplaire, reglee en main propre (pas de paiement en ligne)',
  `archive` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Archive au lieu de supprimer (garde l historique)',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_objets_partenaire` (`partenaire_id`),
  KEY `idx_objets_categorie` (`categorie_id`),
  CONSTRAINT `fk_objets_categorie` FOREIGN KEY (`categorie_id`) REFERENCES `categories` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_objets_partenaire` FOREIGN KEY (`partenaire_id`) REFERENCES `utilisateurs` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=434 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

INSERT INTO `objets` VALUES (1,2,1,'Perceuse à percussion','Perceuse 18V avec 2 batteries et coffret','perceuse.jpg','Bosch','GSB 18V','bon',300.00,0,'2026-12-01 11:50:47'),(2,2,3,'Ponceuse orbitale','Ponceuse avec sacs à poussière','ponceuse.jpg','Makita','BO5041','neuf',200.00,0,'2026-12-01 11:50:47'),(3,3,2,'Scie circulaire','Scie 1400W, lame de 190 mm','scie.jpg','DeWalt','DWE575','bon',350.00,0,'2026-12-01 11:50:47'),(4,3,5,'Échelle télescopique','Échelle aluminium 3,2 m (3 exemplaires)','echelle.jpg','Hailo','T80','bon',150.00,0,'2026-12-01 11:50:47'),(5,2,6,'Niveau laser','Niveau laser croix avec trépied','niveau.jpg','Bosch','PCL 20','neuf',250.00,0,'2026-12-01 11:50:47');
DROP TABLE IF EXISTS `paiements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `paiements` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `reservation_id` int(10) unsigned DEFAULT NULL,
  `demande_premium_id` int(10) unsigned DEFAULT NULL,
  `type_paiement` varchar(32) NOT NULL,
  `montant` decimal(10,2) NOT NULL,
  `statut` varchar(32) NOT NULL,
  `reference_transaction` varchar(80) DEFAULT NULL,
  `date_paiement` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `paiements_reference_transaction_unique` (`reference_transaction`),
  KEY `paiements_reservation_id_index` (`reservation_id`),
  KEY `paiements_demande_premium_id_index` (`demande_premium_id`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

DROP TABLE IF EXISTS `parametres`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `parametres` (
  `cle` varchar(60) NOT NULL,
  `valeur` varchar(100) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`cle`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

INSERT INTO `parametres` VALUES ('delai_cloture_auto_jours','3','Jours apres date_fin avant cloture automatique si le partenaire ne confirme pas le retour'),('delai_min_annulation_heures','0','Delai minimum avant le debut pour annuler (0 = libre jusqu a date_debut)'),('delai_publication_avis_jours','7','Jours apres la fin de location pour publier un avis unilateral'),('delai_relance_avis_jours','3','Jours avant relance d un formulaire d evaluation non rempli'),('duree_validite_code_2fa_min','5','Validite du code 2FA en minutes'),('essais_max_2fa','3','Nombre d essais maximum pour le code 2FA'),('seuil_suspension','5','Nombre de reclamations acceptees avant suspension de son compte');
DROP TABLE IF EXISTS `personal_access_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `personal_access_tokens` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `tokenable_type` varchar(255) NOT NULL,
  `tokenable_id` bigint(20) unsigned NOT NULL,
  `name` text NOT NULL,
  `token` varchar(64) NOT NULL,
  `abilities` text DEFAULT NULL,
  `last_used_at` timestamp NULL DEFAULT NULL,
  `expires_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `token` (`token`),
  KEY `personal_access_tokens_tokenable_type_tokenable_id_index` (`tokenable_type`,`tokenable_id`),
  KEY `personal_access_tokens_expires_at_index` (`expires_at`)
) ENGINE=InnoDB AUTO_INCREMENT=50 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

DROP TABLE IF EXISTS `photos_objets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `photos_objets` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `objet_id` int(10) unsigned NOT NULL,
  `chemin` varchar(255) NOT NULL,
  `ordre` tinyint(3) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `photos_objets_objet_id_foreign` (`objet_id`),
  CONSTRAINT `photos_objets_objet_id_foreign` FOREIGN KEY (`objet_id`) REFERENCES `objets` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=24 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

DROP TABLE IF EXISTS `quantites_historiques`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `quantites_historiques` (
  `origine` varchar(20) NOT NULL,
  `ligne_id` int(10) unsigned NOT NULL,
  `ancienne_quantite` int(10) unsigned NOT NULL,
  PRIMARY KEY (`origine`,`ligne_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

INSERT INTO `quantites_historiques` VALUES ('objets',4,3),('reservations',8,2);
DROP TABLE IF EXISTS `reclamations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `reclamations` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `reservation_id` int(10) unsigned NOT NULL,
  `auteur_id` int(10) unsigned NOT NULL,
  `cible_id` int(10) unsigned NOT NULL,
  `type` enum('objet_endommage','objet_non_conforme','retard','non_livraison','objet_non_rendu','comportement','paiement','autre') NOT NULL,
  `sujet` varchar(150) NOT NULL,
  `description` text NOT NULL,
  `piece_jointe` varchar(255) DEFAULT NULL,
  `statut` enum('en_cours','resolue') NOT NULL DEFAULT 'en_cours',
  `decision` enum('acceptee','refusee') DEFAULT NULL,
  `resolue_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_reclamations_reservation` (`reservation_id`),
  KEY `idx_reclamations_cible` (`cible_id`),
  KEY `idx_reclamations_cible_decision` (`cible_id`,`decision`),
  KEY `fk_reclamations_auteur` (`auteur_id`),
  CONSTRAINT `fk_reclamations_auteur` FOREIGN KEY (`auteur_id`) REFERENCES `utilisateurs` (`id`),
  CONSTRAINT `fk_reclamations_cible` FOREIGN KEY (`cible_id`) REFERENCES `utilisateurs` (`id`),
  CONSTRAINT `fk_reclamations_reservation` FOREIGN KEY (`reservation_id`) REFERENCES `reservations` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=64 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

INSERT INTO `reclamations` VALUES (1,2,4,2,'retard','Livraison en retard','La ponceuse a été livrée avec 3 heures de retard.',NULL,'en_cours',NULL,NULL,'2026-12-01 11:50:47'),(2,2,2,4,'retard','Retour tardif','L objet a été rendu avec un peu de retard.',NULL,'en_cours',NULL,NULL,'2026-12-01 11:50:47'),(3,9,5,3,'objet_endommage','Contestation de la retenue de caution','La lame était déjà fissurée à la remise de la scie. Je conteste la retenue de 100.',NULL,'en_cours',NULL,NULL,'2026-12-01 11:50:47');
DROP TABLE IF EXISTS `reponses_evaluation`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `reponses_evaluation` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `evaluation_id` int(10) unsigned NOT NULL,
  `code_critere` varchar(80) NOT NULL,
  `libelle_critere` varchar(180) NOT NULL,
  `code_option` varchar(80) NOT NULL,
  `libelle_option` varchar(180) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_reponses_evaluation_critere` (`evaluation_id`,`code_critere`),
  CONSTRAINT `fk_reponses_evaluation_evaluation` FOREIGN KEY (`evaluation_id`) REFERENCES `evaluations` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=96 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

DROP TABLE IF EXISTS `reservations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `reservations` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `annonce_id` int(10) unsigned NOT NULL,
  `client_id` int(10) unsigned NOT NULL,
  `date_debut` date NOT NULL,
  `date_fin` date NOT NULL,
  `prix_total` decimal(10,2) NOT NULL COMMENT 'jours x prix par jour x quantite (location seule)',
  `livraison_aller` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Objet livre chez le client',
  `livraison_retour` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Objet recupere chez le client a la fin',
  `adresse_livraison` varchar(255) DEFAULT NULL COMMENT 'Adresse du client (depot ET recuperation)',
  `frais_livraison` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT '(aller + retour) x frais par trajet, copie a la reservation',
  `total_a_payer` decimal(10,2) GENERATED ALWAYS AS (`prix_total` + `frais_livraison`) STORED COMMENT 'Location + livraison (cout reel, calcule automatiquement)',
  `statut` enum('en_attente','confirmee','refusee','terminee','annulee','expiree') NOT NULL DEFAULT 'en_attente',
  `motif_refus` varchar(255) DEFAULT NULL,
  `date_confirmation` datetime DEFAULT NULL,
  `date_retour` datetime DEFAULT NULL,
  `etat_retour` enum('conforme','endommage') DEFAULT NULL,
  `commentaire_retour` varchar(255) DEFAULT NULL,
  `caution_montant` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Copie de objets.caution x quantite',
  `total_a_remettre` decimal(10,2) GENERATED ALWAYS AS (`prix_total` + `frais_livraison` + `caution_montant`) STORED COMMENT 'Location + livraison + caution (a remettre au debut, calcule automatiquement)',
  `caution_statut` enum('a_remettre','remise','restituee','retenue','en_litige') NOT NULL DEFAULT 'a_remettre',
  `caution_retenue` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Part gardee par le partenaire (rendu = montant - retenue)',
  `cout_final` decimal(10,2) GENERATED ALWAYS AS (`prix_total` + `frais_livraison` + `caution_retenue`) STORED COMMENT 'Location + livraison + caution retenue (cout reel apres retour, calcule automatiquement)',
  `caution_motif` varchar(255) DEFAULT NULL,
  `date_caution_remise` datetime DEFAULT NULL,
  `evaluation_demandee_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `mode_paiement` varchar(20) DEFAULT NULL,
  `cloturee_automatiquement_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_reservations_client` (`client_id`),
  KEY `idx_reservations_dispo` (`annonce_id`,`statut`,`date_debut`,`date_fin`),
  KEY `idx_reservations_evaluation_pending` (`statut`,`evaluation_demandee_at`),
  CONSTRAINT `fk_reservations_annonce` FOREIGN KEY (`annonce_id`) REFERENCES `annonces` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_reservations_client` FOREIGN KEY (`client_id`) REFERENCES `utilisateurs` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `ck_reservations_cloture` CHECK (`statut` <> 'terminee' or `date_retour` is not null or `cloturee_automatiquement_at` is not null)
) ENGINE=InnoDB AUTO_INCREMENT=268 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

INSERT INTO `reservations` VALUES (1,1,4,'2026-11-02','2026-11-05',320.00,0,0,NULL,0.00,320.00,'terminee',NULL,'2026-10-30 10:00:00','2026-11-05 17:00:00','conforme',NULL,300.00,620.00,'restituee',0.00,320.00,NULL,'2026-11-02 09:00:00','2026-12-01 00:00:00','2026-10-29 18:30:00',NULL,NULL),(2,2,4,'2026-11-10','2026-11-12',150.00,1,1,'25 rue Moulay Youssef',30.00,180.00,'terminee',NULL,'2026-11-08 09:15:00','2026-11-12 18:00:00','conforme',NULL,200.00,380.00,'restituee',0.00,180.00,NULL,'2026-11-10 10:00:00','2026-12-01 00:00:00','2026-11-07 20:00:00',NULL,NULL),(3,3,5,'2026-12-02','2026-12-04',270.00,0,0,NULL,0.00,270.00,'confirmee',NULL,'2026-11-22 14:00:00',NULL,NULL,NULL,350.00,620.00,'a_remettre',0.00,270.00,NULL,NULL,NULL,'2026-11-21 11:00:00',NULL,NULL),(4,1,5,'2026-12-10','2026-12-12',240.00,0,0,NULL,0.00,240.00,'en_attente',NULL,NULL,NULL,NULL,NULL,300.00,540.00,'a_remettre',0.00,240.00,NULL,NULL,NULL,'2026-11-23 16:45:00',NULL,NULL),(5,4,4,'2026-12-15','2026-12-17',120.00,0,0,NULL,0.00,120.00,'annulee',NULL,'2026-11-21 09:00:00',NULL,NULL,NULL,150.00,270.00,'a_remettre',0.00,120.00,NULL,NULL,NULL,'2026-11-20 15:20:00',NULL,NULL),(6,5,5,'2026-12-20','2026-12-21',120.00,0,0,NULL,0.00,120.00,'refusee',NULL,NULL,NULL,NULL,NULL,250.00,370.00,'a_remettre',0.00,120.00,NULL,NULL,NULL,'2026-11-22 10:10:00',NULL,NULL),(7,4,4,'2026-12-20','2026-12-22',120.00,0,0,NULL,0.00,120.00,'confirmee',NULL,'2026-11-23 09:00:00',NULL,NULL,NULL,150.00,270.00,'a_remettre',0.00,120.00,NULL,NULL,NULL,'2026-11-22 18:00:00',NULL,NULL),(8,4,5,'2026-12-20','2026-12-22',240.00,1,0,'3 boulevard Mohammed V',20.00,260.00,'confirmee',NULL,'2026-11-23 11:00:00',NULL,NULL,NULL,300.00,560.00,'a_remettre',0.00,260.00,NULL,NULL,NULL,'2026-11-22 19:00:00',NULL,NULL),(9,3,5,'2026-11-14','2026-11-15',180.00,0,0,NULL,0.00,180.00,'terminee',NULL,'2026-11-12 10:00:00','2026-11-16 09:30:00','endommage','Lame de scie cassée',350.00,530.00,'en_litige',100.00,280.00,'Lame de scie cassée','2026-11-14 09:00:00','2026-12-01 00:00:00','2026-11-11 09:00:00',NULL,NULL);
DROP TABLE IF EXISTS `utilisateurs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `utilisateurs` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `nom` varchar(80) NOT NULL,
  `prenom` varchar(80) NOT NULL,
  `surnom` varchar(50) NOT NULL COMMENT 'Pseudo affiche publiquement',
  `email` varchar(150) NOT NULL,
  `mot_de_passe` varchar(255) NOT NULL COMMENT 'Hash password_hash(), jamais en clair',
  `telephone` varchar(20) NOT NULL COMMENT 'Transmis au partenaire apres confirmation',
  `adresse` varchar(255) NOT NULL COMMENT 'Transmise au partenaire apres confirmation',
  `ville` varchar(80) NOT NULL,
  `role` enum('client','partenaire','admin') NOT NULL DEFAULT 'client',
  `roles` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`roles`)),
  `double_auth_active` tinyint(1) NOT NULL DEFAULT 0 COMMENT '2FA activee ou non',
  `double_auth_secret` varchar(64) DEFAULT NULL COMMENT 'Cle secrete si 2FA par application (TOTP)',
  `statut_compte` enum('actif','suspendu') NOT NULL DEFAULT 'actif',
  `motif_suspension` varchar(255) DEFAULT NULL,
  `date_suspension` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_utilisateurs_email` (`email`),
  UNIQUE KEY `uq_utilisateurs_surnom` (`surnom`),
  KEY `idx_utilisateurs_role` (`role`),
  KEY `idx_utilisateurs_ville` (`ville`)
) ENGINE=InnoDB AUTO_INCREMENT=992 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

INSERT INTO `utilisateurs` VALUES (1,'Admin','Site','Admin','admin@example.com','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','0600000000','1 rue Principale','Tétouan','admin',NULL,0,NULL,'actif',NULL,NULL,'2026-12-01 11:50:47'),(2,'Alaoui','Sara','Sara_Bricole','sara@example.com','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','0611111111','12 rue des Fleurs','Tétouan','partenaire',NULL,0,NULL,'actif',NULL,NULL,'2026-12-01 11:50:47'),(3,'Idrissi','Karim','Karim_Outils','karim@example.com','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','0622222222','8 avenue Hassan II','Tanger','partenaire',NULL,0,NULL,'actif',NULL,NULL,'2026-12-01 11:50:47'),(4,'Benali','Amine','Amine_92','amine@example.com','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','0633333333','25 rue Moulay Youssef','Tétouan','client',NULL,0,NULL,'actif',NULL,NULL,'2026-12-01 11:50:47'),(5,'Tazi','Yassine','Yassine_07','yassine@example.com','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','0644444444','3 boulevard Mohammed V','Tétouan','client',NULL,0,NULL,'actif',NULL,NULL,'2026-12-01 11:50:47');
DROP TABLE IF EXISTS `versements_partenaires`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `versements_partenaires` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `partenaire_id` int(10) unsigned NOT NULL,
  `cle` char(36) NOT NULL,
  `montant_centimes` bigint(20) unsigned NOT NULL,
  `statut` varchar(24) NOT NULL DEFAULT 'en_attente',
  `created_at` datetime NOT NULL,
  `traite_at` datetime DEFAULT NULL,
  `motif` varchar(255) DEFAULT NULL,
  `reference_virement` varchar(120) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `versements_partenaires_partenaire_id_cle_unique` (`partenaire_id`,`cle`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;
