-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Hôte : 127.0.0.1
-- Généré le : mer. 02 déc. 2026 à 16:29
-- Version du serveur : 10.4.32-MariaDB
-- Version de PHP : 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de données : `location_objets_test`
--

DELIMITER $$
--
-- Fonctions
--
CREATE DEFINER=`root`@`localhost` FUNCTION `fn_quantite_disponible` (`p_objet_id` INT UNSIGNED, `p_debut` DATE, `p_fin` DATE) RETURNS INT(11) READS SQL DATA BEGIN
    DECLARE v_total INT DEFAULT 0;
    DECLARE v_jour  DATE;
    DECLARE v_pris  INT DEFAULT 0;
    DECLARE v_pic   INT DEFAULT 0;

    IF p_fin < p_debut OR DATEDIFF(p_fin, p_debut) > 366 THEN
        RETURN 0;
    END IF;

    SET v_total = COALESCE((SELECT quantite FROM objets WHERE id = p_objet_id), 0);
    SET v_jour = p_debut;

    WHILE v_jour <= p_fin DO
        SELECT COALESCE(SUM(r.quantite), 0) INTO v_pris
          FROM reservations r
          JOIN annonces a ON a.id = r.annonce_id
         WHERE a.objet_id = p_objet_id
           AND r.statut = 'confirmee'
           AND r.date_debut <= v_jour
           AND GREATEST(r.date_fin, CURDATE()) >= v_jour;
        IF v_pris > v_pic THEN
            SET v_pic = v_pris;
        END IF;
        SET v_jour = DATE_ADD(v_jour, INTERVAL 1 DAY);
    END WHILE;

    RETURN v_total - v_pic;
END$$

DELIMITER ;

-- --------------------------------------------------------

--
-- Structure de la table `abonnements_notification`
--

CREATE TABLE `abonnements_notification` (
  `id` int(10) UNSIGNED NOT NULL,
  `client_id` int(10) UNSIGNED NOT NULL,
  `categorie_id` int(10) UNSIGNED DEFAULT NULL,
  `ville` varchar(80) DEFAULT NULL,
  `objet_id` int(10) UNSIGNED DEFAULT NULL COMMENT 'NULL = pas d abonnement a un objet precis',
  `partenaire_id` int(10) UNSIGNED DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Déchargement des données de la table `abonnements_notification`
--

INSERT INTO `abonnements_notification` (`id`, `client_id`, `categorie_id`, `ville`, `objet_id`) VALUES
(1, 4, 1, 'Tétouan', NULL),
(2, 5, NULL, 'Tanger', NULL),
(3, 5, NULL, NULL, 4);

-- --------------------------------------------------------

--
-- Structure de la table `annonces`
--

CREATE TABLE `annonces` (
  `id` int(10) UNSIGNED NOT NULL,
  `objet_id` int(10) UNSIGNED NOT NULL,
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
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ;

--
-- Déchargement des données de la table `annonces`
--

INSERT INTO `annonces` (`id`, `objet_id`, `prix_par_jour`, `ville`, `latitude`, `longitude`, `date_dispo_debut`, `date_dispo_fin`, `livraison_possible`, `frais_livraison`, `premium_debut`, `premium_fin`, `statut`, `created_at`) VALUES
(1, 1, 80.00, 'Tétouan', 35.5784520, -5.3683700, '2026-11-01', '2027-03-31', 0, 0.00, '2026-11-20', '2026-12-20', 'active', '2026-12-01 11:50:47'),
(2, 2, 50.00, 'Tétouan', 35.5750000, -5.3700000, '2026-11-01', '2027-03-31', 1, 15.00, NULL, NULL, 'active', '2026-12-01 11:50:47'),
(3, 3, 90.00, 'Tanger', 35.7595000, -5.8340000, '2026-11-01', '2027-06-30', 0, 0.00, NULL, NULL, 'active', '2026-12-01 11:50:47'),
(4, 4, 40.00, 'Tanger', 35.7610000, -5.8300000, '2026-11-01', '2027-06-30', 1, 20.00, NULL, NULL, 'active', '2026-12-01 11:50:47'),
(5, 5, 60.00, 'Tétouan', 35.5800000, -5.3650000, '2026-11-01', '2027-03-31', 0, 0.00, NULL, NULL, 'active', '2026-12-01 11:50:47');

-- --------------------------------------------------------

--
-- Structure de la table `annulations`
--

CREATE TABLE `annulations` (
  `id` int(10) UNSIGNED NOT NULL,
  `reservation_id` int(10) UNSIGNED NOT NULL,
  `motif` enum('imprevu','changement_dates','trouve_ailleurs','autre') NOT NULL,
  `commentaire` text DEFAULT NULL,
  `date_annulation` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Déchargement des données de la table `annulations`
--

INSERT INTO `annulations` (`id`, `reservation_id`, `motif`, `commentaire`, `date_annulation`) VALUES
(1, 5, 'trouve_ailleurs', 'J ai trouve une échelle plus proche de chez moi.', '2026-11-24 18:00:00');

-- --------------------------------------------------------

--
-- Structure de la table `categories`
--

CREATE TABLE `categories` (
  `id` int(10) UNSIGNED NOT NULL,
  `nom` varchar(80) NOT NULL,
  `description` text DEFAULT NULL,
  `icone` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Déchargement des données de la table `categories`
--

INSERT INTO `categories` (`id`, `nom`, `description`, `icone`) VALUES
(1, 'Perceuses et visseuses', 'Perceuses, perforateurs, visseuses', 'drill.svg'),
(2, 'Scies et découpe', 'Scies circulaires, sauteuses, meuleuses', 'saw.svg'),
(3, 'Ponçage et finition', 'Ponceuses, décapeurs thermiques', 'sander.svg'),
(4, 'Peinture', 'Pistolets, rouleaux, échafaudages légers', 'paint.svg'),
(5, 'Échelles et échafaudages', 'Échelles, escabeaux, échafaudages', 'ladder.svg'),
(6, 'Outils de mesure', 'Niveaux laser, télémètres, détecteurs', 'measure.svg'),
(7, 'Outillage à main', 'Marteaux, clés, pinces, établis', 'hand-tools.svg');

-- --------------------------------------------------------

--
-- Structure de la table `codes_2fa`
--

CREATE TABLE `codes_2fa` (
  `id` int(10) UNSIGNED NOT NULL,
  `utilisateur_id` int(10) UNSIGNED NOT NULL,
  `reservation_id` int(10) UNSIGNED DEFAULT NULL,
  `usage_code` enum('confirmation_reservation','fiche_client','profil_partenaire','profil_client','session_demande') DEFAULT NULL,
  `code_hash` varchar(255) NOT NULL,
  `expire_at` datetime NOT NULL COMMENT 'ex. 5 minutes apres la creation',
  `essais` tinyint(3) UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Limiter a 3-5 essais',
  `utilise` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Structure de la table `evaluations`
--

CREATE TABLE `evaluations` (
  `id` int(10) UNSIGNED NOT NULL,
  `reservation_id` int(10) UNSIGNED NOT NULL,
  `auteur_id` int(10) UNSIGNED NOT NULL,
  `cible_id` int(10) UNSIGNED NOT NULL,
  `type_evaluation` enum('client_vers_partenaire','partenaire_vers_client') NOT NULL,
  `note_objet` tinyint(3) UNSIGNED DEFAULT NULL COMMENT '1-5, seulement si le client evalue (etat de l objet)',
  `note_personne` tinyint(3) UNSIGNED DEFAULT NULL COMMENT '1-5, sympathie de la personne evaluee',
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
  `publication_prete` tinyint(1) NOT NULL DEFAULT 0
) ;

--
-- Déchargement des données de la table `evaluations`
--

INSERT INTO `evaluations` (`id`, `reservation_id`, `auteur_id`, `cible_id`, `type_evaluation`, `note_objet`, `note_personne`, `commentaire`, `commentaire_objet`, `commentaire_personne`, `token`, `date_demande`, `date_reponse`, `relance_envoyee`, `visible`, `email_envoye`, `relance_2j_envoyee`, `relance_5j_envoyee`, `publication_prete`) VALUES
(1, 1, 4, 2, 'client_vers_partenaire', 5, 5, 'Perceuse en très bon état, Sara très accueillante. Je recommande !', NULL, 'Perceuse en très bon état, Sara très accueillante. Je recommande !', '10c068ceed7511f1949c54e1ad8d237b', '2026-11-05 17:00:00', '2026-11-06 19:00:00', 0, 1, 1, 1, 1, 1),
(2, 1, 2, 4, 'partenaire_vers_client', NULL, 4, 'Client ponctuel, objet rendu propre.', NULL, 'Client ponctuel, objet rendu propre.', '10c0810eed7511f1949c54e1ad8d237b', '2026-11-05 17:00:00', '2026-11-07 10:30:00', 0, 1, 1, 1, 1, 1),
(3, 2, 4, 2, 'client_vers_partenaire', 4, 5, 'Ponceuse efficace, livraison dans les temps.', NULL, 'Ponceuse efficace, livraison dans les temps.', '10c08429ed7511f1949c54e1ad8d237b', '2026-11-12 18:00:00', '2026-11-13 21:00:00', 0, 0, 1, 1, 1, 1),
(4, 2, 2, 4, 'partenaire_vers_client', NULL, NULL, NULL, NULL, NULL, '10c08751ed7511f1949c54e1ad8d237b', '2026-11-12 18:00:00', NULL, 1, 0, 1, 1, 1, 0),
(5, 9, 5, 3, 'client_vers_partenaire', NULL, NULL, NULL, NULL, NULL, '10c0893fed7511f1949c54e1ad8d237b', '2026-11-16 09:30:00', NULL, 0, 0, 1, 1, 1, 0),
(6, 9, 3, 5, 'partenaire_vers_client', NULL, NULL, NULL, NULL, NULL, '10c08b3eed7511f1949c54e1ad8d237b', '2026-11-16 09:30:00', NULL, 0, 0, 1, 1, 1, 0);

-- --------------------------------------------------------

--
-- Structure de la table `reponses_evaluation`
--

CREATE TABLE `reponses_evaluation` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `evaluation_id` int(10) UNSIGNED NOT NULL,
  `code_critere` varchar(80) NOT NULL,
  `libelle_critere` varchar(180) NOT NULL,
  `code_option` varchar(80) NOT NULL,
  `libelle_option` varchar(180) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Structure de la table `messages`
--

CREATE TABLE `messages` (
  `id` int(10) UNSIGNED NOT NULL,
  `annonce_id` int(10) UNSIGNED NOT NULL,
  `expediteur_id` int(10) UNSIGNED NOT NULL,
  `destinataire_id` int(10) UNSIGNED NOT NULL,
  `contenu` text NOT NULL,
  `lu` tinyint(1) NOT NULL DEFAULT 0,
  `date_envoi` datetime NOT NULL DEFAULT current_timestamp()
) ;

--
-- Déchargement des données de la table `messages`
--

INSERT INTO `messages` (`id`, `annonce_id`, `expediteur_id`, `destinataire_id`, `contenu`, `lu`, `date_envoi`) VALUES
(1, 1, 5, 2, 'Bonjour, la perceuse est-elle disponible du 10 au 12 décembre ?', 1, '2026-12-01 11:50:47'),
(2, 1, 2, 5, 'Bonjour, oui elle est disponible. Vous pouvez faire la demande.', 0, '2026-12-01 11:50:47');

-- --------------------------------------------------------

--
-- Structure de la table `notifications`
--

CREATE TABLE `notifications` (
  `id` int(10) UNSIGNED NOT NULL,
  `utilisateur_id` int(10) UNSIGNED NOT NULL,
  `type` enum('annonce','demande_reservation','reservation','annulation','retour','caution','evaluation','reclamation','compte') NOT NULL,
  `annonce_id` int(10) UNSIGNED DEFAULT NULL,
  `reservation_id` int(10) UNSIGNED DEFAULT NULL,
  `reclamation_id` int(10) UNSIGNED DEFAULT NULL,
  `message` varchar(255) NOT NULL,
  `lu` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Déchargement des données de la table `notifications`
--

INSERT INTO `notifications` (`id`, `utilisateur_id`, `type`, `annonce_id`, `reservation_id`, `reclamation_id`, `message`, `lu`, `created_at`) VALUES
(1, 2, 'demande_reservation', 1, 4, NULL, 'Nouvelle demande de réservation pour votre perceuse', 0, '2026-12-01 11:50:47'),
(2, 4, 'annonce', 2, NULL, NULL, 'Nouvelle annonce de ponçage à Tétouan', 1, '2026-12-01 11:50:47'),
(3, 1, 'reclamation', NULL, 2, 1, 'Nouvelle réclamation déposée à examiner', 0, '2026-12-01 11:50:47'),
(4, 3, 'annulation', 4, 5, NULL, 'Réservation du 15 au 17 décembre annulée par le client', 0, '2026-12-01 11:50:47'),
(5, 5, 'caution', NULL, 9, NULL, 'Une retenue de 100 DH a été appliquée sur votre caution', 0, '2026-12-01 11:50:47'),
(6, 3, 'reclamation', NULL, 9, 3, 'Le client conteste la retenue de caution', 0, '2026-12-01 11:50:47');

-- --------------------------------------------------------

--
-- Structure de la table `objets`
--

CREATE TABLE `objets` (
  `id` int(10) UNSIGNED NOT NULL,
  `partenaire_id` int(10) UNSIGNED NOT NULL,
  `categorie_id` int(10) UNSIGNED NOT NULL,
  `nom` varchar(120) NOT NULL,
  `description` text DEFAULT NULL,
  `photo` varchar(255) DEFAULT NULL,
  `marque` varchar(80) DEFAULT NULL,
  `modele` varchar(80) DEFAULT NULL,
  `etat` enum('neuf','bon','use') NOT NULL DEFAULT 'bon',
  `quantite` int(10) UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Nombre total d exemplaires possedes par le partenaire',
  `caution` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Caution PAR exemplaire, reglee en main propre (pas de paiement en ligne)',
  `valeur` decimal(10,2) DEFAULT NULL COMMENT 'Prix estime de l objet (reference en cas de perte ou litige)',
  `archive` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Archive au lieu de supprimer (garde l historique)',
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ;

--
-- Déchargement des données de la table `objets`
--

INSERT INTO `objets` (`id`, `partenaire_id`, `categorie_id`, `nom`, `description`, `photo`, `marque`, `modele`, `etat`, `quantite`, `caution`, `valeur`, `archive`, `created_at`) VALUES
(1, 2, 1, 'Perceuse à percussion', 'Perceuse 18V avec 2 batteries et coffret', 'perceuse.jpg', 'Bosch', 'GSB 18V', 'bon', 1, 300.00, 1200.00, 0, '2026-12-01 11:50:47'),
(2, 2, 3, 'Ponceuse orbitale', 'Ponceuse avec sacs à poussière', 'ponceuse.jpg', 'Makita', 'BO5041', 'neuf', 1, 200.00, 900.00, 0, '2026-12-01 11:50:47'),
(3, 3, 2, 'Scie circulaire', 'Scie 1400W, lame de 190 mm', 'scie.jpg', 'DeWalt', 'DWE575', 'bon', 1, 350.00, 1400.00, 0, '2026-12-01 11:50:47'),
(4, 3, 5, 'Échelle télescopique', 'Échelle aluminium 3,2 m (3 exemplaires)', 'echelle.jpg', 'Hailo', 'T80', 'bon', 3, 150.00, 600.00, 0, '2026-12-01 11:50:47'),
(5, 2, 6, 'Niveau laser', 'Niveau laser croix avec trépied', 'niveau.jpg', 'Bosch', 'PCL 20', 'neuf', 1, 250.00, 1000.00, 0, '2026-12-01 11:50:47');

-- --------------------------------------------------------

-- Structure de la table `photos_objets`
--

CREATE TABLE `photos_objets` (
    `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
    `objet_id` int(10) UNSIGNED NOT NULL,
    `chemin` varchar(255) NOT NULL,
    `ordre` tinyint(3) UNSIGNED NOT NULL DEFAULT 0,
    `created_at` timestamp NULL DEFAULT NULL,
    `updated_at` timestamp NULL DEFAULT NULL,

    PRIMARY KEY (`id`),
    KEY `photos_objets_objet_id_foreign` (`objet_id`)
) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_general_ci;

--
-- Structure de la table `parametres`
--

CREATE TABLE `parametres` (
  `cle` varchar(60) NOT NULL,
  `valeur` varchar(100) NOT NULL,
  `description` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Déchargement des données de la table `parametres`
--

INSERT INTO `parametres` (`cle`, `valeur`, `description`) VALUES
('delai_cloture_auto_jours', '3', 'Jours apres date_fin avant cloture automatique si le partenaire ne confirme pas le retour'),
('delai_min_annulation_heures', '0', 'Delai minimum avant le debut pour annuler (0 = libre jusqu a date_debut)'),
('delai_publication_avis_jours', '7', 'Jours apres la fin de location pour publier un avis unilateral'),
('delai_relance_avis_jours', '3', 'Jours avant relance d un formulaire d evaluation non rempli'),
('duree_validite_code_2fa_min', '5', 'Validite du code 2FA en minutes'),
('essais_max_2fa', '3', 'Nombre d essais maximum pour le code 2FA'),
('seuil_suspension', '5', 'Nombre de reclamations acceptees avant suspension de son compte');

-- --------------------------------------------------------

--
-- Structure de la table `personal_access_tokens`
--

CREATE TABLE `personal_access_tokens` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `tokenable_type` varchar(255) NOT NULL,
  `tokenable_id` bigint(20) UNSIGNED NOT NULL,
  `name` text NOT NULL,
  `token` varchar(64) NOT NULL,
  `abilities` text DEFAULT NULL,
  `last_used_at` timestamp NULL DEFAULT NULL,
  `expires_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `reclamations`
--

CREATE TABLE `reclamations` (
  `id` int(10) UNSIGNED NOT NULL,
  `reservation_id` int(10) UNSIGNED NOT NULL,
  `auteur_id` int(10) UNSIGNED NOT NULL,
  `cible_id` int(10) UNSIGNED NOT NULL,
  `type` enum('objet_endommage','objet_non_conforme','retard','non_livraison','objet_non_rendu','comportement','paiement','autre') NOT NULL,
  `sujet` varchar(150) NOT NULL,
  `description` text NOT NULL,
  `piece_jointe` varchar(255) DEFAULT NULL,
  `statut` enum('en_cours','resolue') NOT NULL DEFAULT 'en_cours',
  `decision` enum('acceptee','refusee') DEFAULT NULL,
  `resolue_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ;

--
-- Déchargement des données de la table `reclamations`
--

INSERT INTO `reclamations` (`id`, `reservation_id`, `auteur_id`, `cible_id`, `type`, `sujet`, `description`, `piece_jointe`, `created_at`) VALUES
(1, 2, 4, 2, 'retard', 'Livraison en retard', 'La ponceuse a été livrée avec 3 heures de retard.', NULL, '2026-12-01 11:50:47'),
(2, 2, 2, 4, 'retard', 'Retour tardif', 'L objet a été rendu avec un peu de retard.', NULL, '2026-12-01 11:50:47'),
(3, 9, 5, 3, 'objet_endommage', 'Contestation de la retenue de caution', 'La lame était déjà fissurée à la remise de la scie. Je conteste la retenue de 100.', NULL, '2026-12-01 11:50:47');

-- --------------------------------------------------------

--
-- Structure de la table `reservations`
--

CREATE TABLE `reservations` (
  `id` int(10) UNSIGNED NOT NULL,
  `annonce_id` int(10) UNSIGNED NOT NULL,
  `client_id` int(10) UNSIGNED NOT NULL,
  `quantite` int(10) UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Nombre d exemplaires reserves',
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
  CONSTRAINT `ck_reservations_terminee` CHECK (`statut` <> 'terminee' OR `date_retour` IS NOT NULL)
) ;

--
-- Déchargement des données de la table `reservations`
--

INSERT INTO `reservations` (`id`, `annonce_id`, `client_id`, `quantite`, `date_debut`, `date_fin`, `prix_total`, `livraison_aller`, `livraison_retour`, `adresse_livraison`, `frais_livraison`, `statut`, `date_confirmation`, `date_retour`, `etat_retour`, `commentaire_retour`, `caution_montant`, `caution_statut`, `caution_retenue`, `caution_motif`, `date_caution_remise`, `created_at`) VALUES
(1, 1, 4, 1, '2026-11-02', '2026-11-05', 320.00, 0, 0, NULL, 0.00, 'terminee', '2026-10-30 10:00:00', '2026-11-05 17:00:00', 'conforme', NULL, 300.00, 'restituee', 0.00, NULL, '2026-11-02 09:00:00', '2026-10-29 18:30:00'),
(2, 2, 4, 1, '2026-11-10', '2026-11-12', 150.00, 1, 1, '25 rue Moulay Youssef', 30.00, 'terminee', '2026-11-08 09:15:00', '2026-11-12 18:00:00', 'conforme', NULL, 200.00, 'restituee', 0.00, NULL, '2026-11-10 10:00:00', '2026-11-07 20:00:00'),
(3, 3, 5, 1, '2026-12-02', '2026-12-04', 270.00, 0, 0, NULL, 0.00, 'confirmee', '2026-11-22 14:00:00', NULL, NULL, NULL, 350.00, 'a_remettre', 0.00, NULL, NULL, '2026-11-21 11:00:00'),
(4, 1, 5, 1, '2026-12-10', '2026-12-12', 240.00, 0, 0, NULL, 0.00, 'en_attente', NULL, NULL, NULL, NULL, 300.00, 'a_remettre', 0.00, NULL, NULL, '2026-11-23 16:45:00'),
(5, 4, 4, 1, '2026-12-15', '2026-12-17', 120.00, 0, 0, NULL, 0.00, 'annulee', '2026-11-21 09:00:00', NULL, NULL, NULL, 150.00, 'a_remettre', 0.00, NULL, NULL, '2026-11-20 15:20:00'),
(6, 5, 5, 1, '2026-12-20', '2026-12-21', 120.00, 0, 0, NULL, 0.00, 'refusee', NULL, NULL, NULL, NULL, 250.00, 'a_remettre', 0.00, NULL, NULL, '2026-11-22 10:10:00'),
(7, 4, 4, 1, '2026-12-20', '2026-12-22', 120.00, 0, 0, NULL, 0.00, 'confirmee', '2026-11-23 09:00:00', NULL, NULL, NULL, 150.00, 'a_remettre', 0.00, NULL, NULL, '2026-11-22 18:00:00'),
(8, 4, 5, 2, '2026-12-20', '2026-12-22', 240.00, 1, 0, '3 boulevard Mohammed V', 20.00, 'confirmee', '2026-11-23 11:00:00', NULL, NULL, NULL, 300.00, 'a_remettre', 0.00, NULL, NULL, '2026-11-22 19:00:00'),
(9, 3, 5, 1, '2026-11-14', '2026-11-15', 180.00, 0, 0, NULL, 0.00, 'terminee', '2026-11-12 10:00:00', '2026-11-16 09:30:00', 'endommage', 'Lame de scie cassée', 350.00, 'en_litige', 100.00, 'Lame de scie cassée', '2026-11-14 09:00:00', '2026-11-11 09:00:00');

UPDATE `reservations`
SET `evaluation_demandee_at` = '2026-12-01 00:00:00'
WHERE `statut` = 'terminee';

-- --------------------------------------------------------

--
-- Structure de la table `utilisateurs`
--

CREATE TABLE `utilisateurs` (
  `id` int(10) UNSIGNED NOT NULL,
  `nom` varchar(80) NOT NULL,
  `prenom` varchar(80) NOT NULL,
  `surnom` varchar(50) NOT NULL COMMENT 'Pseudo affiche publiquement',
  `email` varchar(150) NOT NULL,
  `mot_de_passe` varchar(255) NOT NULL COMMENT 'Hash password_hash(), jamais en clair',
  `telephone` varchar(20) NOT NULL COMMENT 'Transmis au partenaire apres confirmation',
  `adresse` varchar(255) NOT NULL COMMENT 'Transmise au partenaire apres confirmation',
  `ville` varchar(80) NOT NULL,
  `role` enum('client','partenaire','admin') NOT NULL DEFAULT 'client',
  `roles` json DEFAULT NULL,
  `double_auth_active` tinyint(1) NOT NULL DEFAULT 0 COMMENT '2FA activee ou non',
  `double_auth_secret` varchar(64) DEFAULT NULL COMMENT 'Cle secrete si 2FA par application (TOTP)',
  `statut_compte` enum('actif','suspendu') NOT NULL DEFAULT 'actif',
  `motif_suspension` varchar(255) DEFAULT NULL,
  `date_suspension` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Déchargement des données de la table `utilisateurs`
--

INSERT INTO `utilisateurs` (`id`, `nom`, `prenom`, `surnom`, `email`, `mot_de_passe`, `telephone`, `adresse`, `ville`, `role`, `double_auth_active`, `double_auth_secret`, `statut_compte`, `motif_suspension`, `date_suspension`, `created_at`) VALUES
(1, 'Admin', 'Site', 'Admin', 'admin@example.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '0600000000', '1 rue Principale', 'Tétouan', 'admin', 0, NULL, 'actif', NULL, NULL, '2026-12-01 11:50:47'),
(2, 'Alaoui', 'Sara', 'Sara_Bricole', 'sara@example.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '0611111111', '12 rue des Fleurs', 'Tétouan', 'partenaire', 0, NULL, 'actif', NULL, NULL, '2026-12-01 11:50:47'),
(3, 'Idrissi', 'Karim', 'Karim_Outils', 'karim@example.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '0622222222', '8 avenue Hassan II', 'Tanger', 'partenaire', 0, NULL, 'actif', NULL, NULL, '2026-12-01 11:50:47'),
(4, 'Benali', 'Amine', 'Amine_92', 'amine@example.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '0633333333', '25 rue Moulay Youssef', 'Tétouan', 'client', 0, NULL, 'actif', NULL, NULL, '2026-12-01 11:50:47'),
(5, 'Tazi', 'Yassine', 'Yassine_07', 'yassine@example.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '0644444444', '3 boulevard Mohammed V', 'Tétouan', 'client', 0, NULL, 'actif', NULL, NULL, '2026-12-01 11:50:47');

--
-- Index pour les tables déchargées
--

--
-- Index pour la table `abonnements_notification`
--
ALTER TABLE `abonnements_notification`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_abonnement_client_objet` (`client_id`,`objet_id`),
  ADD UNIQUE KEY `uq_abonnement_client_partenaire` (`client_id`,`partenaire_id`),
  ADD KEY `idx_abonnements_client` (`client_id`),
  ADD KEY `idx_abonnements_filtre` (`categorie_id`,`ville`),
  ADD KEY `idx_abonnements_objet` (`objet_id`),
  ADD KEY `idx_abonnement_partenaire` (`partenaire_id`);

--
-- Index pour la table `annonces`
--
ALTER TABLE `annonces`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_annonces_objet` (`objet_id`),
  ADD KEY `idx_annonces_ville` (`ville`),
  ADD KEY `idx_annonces_statut` (`statut`),
  ADD KEY `idx_annonces_premium` (`premium_fin`);

--
-- Index pour la table `annulations`
--
ALTER TABLE `annulations`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_annulations_reservation` (`reservation_id`);

--
-- Index pour la table `categories`
--
ALTER TABLE `categories`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_categories_nom` (`nom`);

--
-- Index pour la table `codes_2fa`
--
ALTER TABLE `codes_2fa`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_codes_2fa_user` (`utilisateur_id`,`utilise`,`expire_at`),
  ADD KEY `fk_codes_2fa_reservation` (`reservation_id`);

--
-- Index pour la table `evaluations`
--
ALTER TABLE `evaluations`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_evaluations_token` (`token`),
  ADD UNIQUE KEY `uq_evaluations_auteur_res` (`reservation_id`,`auteur_id`),
  ADD KEY `idx_evaluations_cible` (`cible_id`,`visible`),
  ADD KEY `idx_evaluations_email_demande` (`email_envoye`,`date_demande`),
  ADD KEY `idx_evaluations_publication` (`publication_prete`,`date_demande`),
  ADD KEY `fk_evaluations_auteur` (`auteur_id`);

--
-- Index pour la table `reponses_evaluation`
--
ALTER TABLE `reponses_evaluation`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_reponses_evaluation_critere` (`evaluation_id`,`code_critere`);

--
-- Index pour la table `messages`
--
ALTER TABLE `messages`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_messages_annonce` (`annonce_id`),
  ADD KEY `idx_messages_destinataire` (`destinataire_id`,`lu`),
  ADD KEY `fk_messages_expediteur` (`expediteur_id`);

--
-- Index pour la table `notifications`
--
ALTER TABLE `notifications`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_notifications_user` (`utilisateur_id`,`lu`,`created_at`),
  ADD KEY `fk_notifications_annonce` (`annonce_id`),
  ADD KEY `fk_notifications_reservation` (`reservation_id`),
  ADD KEY `fk_notifications_reclamation` (`reclamation_id`);

--
-- Index pour la table `objets`
--
ALTER TABLE `objets`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_objets_partenaire` (`partenaire_id`),
  ADD KEY `idx_objets_categorie` (`categorie_id`);

--
-- Index pour la table `parametres`
--
ALTER TABLE `parametres`
  ADD PRIMARY KEY (`cle`);

--
-- Index pour la table `personal_access_tokens`
--
ALTER TABLE `personal_access_tokens`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `token` (`token`),
  ADD KEY `personal_access_tokens_tokenable_type_tokenable_id_index` (`tokenable_type`,`tokenable_id`),
  ADD KEY `personal_access_tokens_expires_at_index` (`expires_at`);

--
-- Index pour la table `reclamations`
--
ALTER TABLE `reclamations`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_reclamations_reservation` (`reservation_id`),
  ADD KEY `idx_reclamations_cible` (`cible_id`),
  ADD KEY `idx_reclamations_cible_decision` (`cible_id`,`decision`),
  ADD KEY `fk_reclamations_auteur` (`auteur_id`);

--
-- Index pour la table `reservations`
--
ALTER TABLE `reservations`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_reservations_client` (`client_id`),
  ADD KEY `idx_reservations_dispo` (`annonce_id`,`statut`,`date_debut`,`date_fin`),
  ADD KEY `idx_reservations_evaluation_pending` (`statut`,`evaluation_demandee_at`);

--
-- Index pour la table `utilisateurs`
--
ALTER TABLE `utilisateurs`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_utilisateurs_email` (`email`),
  ADD UNIQUE KEY `uq_utilisateurs_surnom` (`surnom`),
  ADD KEY `idx_utilisateurs_role` (`role`),
  ADD KEY `idx_utilisateurs_ville` (`ville`);

--
-- AUTO_INCREMENT pour les tables déchargées
--

--
-- AUTO_INCREMENT pour la table `abonnements_notification`
--
ALTER TABLE `abonnements_notification`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT pour la table `annonces`
--
ALTER TABLE `annonces`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `annulations`
--
ALTER TABLE `annulations`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT pour la table `categories`
--
ALTER TABLE `categories`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT pour la table `codes_2fa`
--
ALTER TABLE `codes_2fa`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- AUTO_INCREMENT pour la table `evaluations`
--
ALTER TABLE `evaluations`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `reponses_evaluation`
--
ALTER TABLE `reponses_evaluation`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `messages`
--
ALTER TABLE `messages`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `notifications`
--
ALTER TABLE `notifications`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT pour la table `objets`
--
ALTER TABLE `objets`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `personal_access_tokens`
--
ALTER TABLE `personal_access_tokens`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT pour la table `reclamations`
--
ALTER TABLE `reclamations`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `reservations`
--
ALTER TABLE `reservations`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `utilisateurs`
--
ALTER TABLE `utilisateurs`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=27;

--
-- Contraintes pour les tables déchargées
--

--
-- Contraintes pour la table `abonnements_notification`
--
ALTER TABLE `abonnements_notification`
  ADD CONSTRAINT `fk_abonnements_categorie` FOREIGN KEY (`categorie_id`) REFERENCES `categories` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_abonnements_client` FOREIGN KEY (`client_id`) REFERENCES `utilisateurs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_abonnements_objet` FOREIGN KEY (`objet_id`) REFERENCES `objets` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_abonnement_partenaire` FOREIGN KEY (`partenaire_id`) REFERENCES `utilisateurs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Contraintes pour la table `annonces`
--
ALTER TABLE `annonces`
  ADD CONSTRAINT `fk_annonces_objet` FOREIGN KEY (`objet_id`) REFERENCES `objets` (`id`) ON UPDATE CASCADE;

--
-- Contraintes pour la table `annulations`
--
ALTER TABLE `annulations`
  ADD CONSTRAINT `fk_annulations_reservation` FOREIGN KEY (`reservation_id`) REFERENCES `reservations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Contraintes pour la table `codes_2fa`
--
ALTER TABLE `codes_2fa`
  ADD CONSTRAINT `fk_codes_2fa_utilisateur` FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_codes_2fa_reservation` FOREIGN KEY (`reservation_id`) REFERENCES `reservations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Contraintes pour la table `evaluations`
--
ALTER TABLE `evaluations`
  ADD CONSTRAINT `fk_evaluations_auteur` FOREIGN KEY (`auteur_id`) REFERENCES `utilisateurs` (`id`),
  ADD CONSTRAINT `fk_evaluations_cible` FOREIGN KEY (`cible_id`) REFERENCES `utilisateurs` (`id`),
  ADD CONSTRAINT `fk_evaluations_reservation` FOREIGN KEY (`reservation_id`) REFERENCES `reservations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Contraintes pour la table `reponses_evaluation`
--
ALTER TABLE `reponses_evaluation`
  ADD CONSTRAINT `fk_reponses_evaluation_evaluation` FOREIGN KEY (`evaluation_id`) REFERENCES `evaluations` (`id`) ON DELETE CASCADE;

--
-- Contraintes pour la table `messages`
--
ALTER TABLE `messages`
  ADD CONSTRAINT `fk_messages_annonce` FOREIGN KEY (`annonce_id`) REFERENCES `annonces` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_messages_destinataire` FOREIGN KEY (`destinataire_id`) REFERENCES `utilisateurs` (`id`),
  ADD CONSTRAINT `fk_messages_expediteur` FOREIGN KEY (`expediteur_id`) REFERENCES `utilisateurs` (`id`);

--
-- Contraintes pour la table `notifications`
--
ALTER TABLE `notifications`
  ADD CONSTRAINT `fk_notifications_annonce` FOREIGN KEY (`annonce_id`) REFERENCES `annonces` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_notifications_reclamation` FOREIGN KEY (`reclamation_id`) REFERENCES `reclamations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_notifications_reservation` FOREIGN KEY (`reservation_id`) REFERENCES `reservations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_notifications_utilisateur` FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Contraintes pour la table `objets`
--
ALTER TABLE `objets`
  ADD CONSTRAINT `fk_objets_categorie` FOREIGN KEY (`categorie_id`) REFERENCES `categories` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_objets_partenaire` FOREIGN KEY (`partenaire_id`) REFERENCES `utilisateurs` (`id`) ON UPDATE CASCADE;


-- Contraintes pour la table `photos_objets`

ALTER TABLE `photos_objets`
  ADD CONSTRAINT `photos_objets_objet_id_foreign`
  FOREIGN KEY (`objet_id`)
  REFERENCES `objets` (`id`)
  ON DELETE CASCADE
  ON UPDATE CASCADE;

--
-- Contraintes pour la table `reclamations`
--
ALTER TABLE `reclamations`
  ADD CONSTRAINT `fk_reclamations_auteur` FOREIGN KEY (`auteur_id`) REFERENCES `utilisateurs` (`id`),
  ADD CONSTRAINT `fk_reclamations_cible` FOREIGN KEY (`cible_id`) REFERENCES `utilisateurs` (`id`),
  ADD CONSTRAINT `fk_reclamations_reservation` FOREIGN KEY (`reservation_id`) REFERENCES `reservations` (`id`) ON UPDATE CASCADE;

--
-- Contraintes pour la table `reservations`
--
ALTER TABLE `reservations`
  ADD CONSTRAINT `fk_reservations_annonce` FOREIGN KEY (`annonce_id`) REFERENCES `annonces` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_reservations_client` FOREIGN KEY (`client_id`) REFERENCES `utilisateurs` (`id`) ON UPDATE CASCADE;
  ALTER TABLE `reservations` ADD COLUMN `mode_paiement` varchar(20) DEFAULT NULL;

ALTER TABLE `notifications` MODIFY `type` enum('annonce','demande_reservation','reservation','annulation','retour','caution','evaluation','reclamation','compte','paiement','email_evaluation','email_confirmation','premium','demande_recue','reservation_annulee','retour_prevu','avis_client_publie','email_evaluation_envoye','email_confirmation_envoye','paiement_en_ligne_recu','premium_accepte','premium_refuse','premium_expiration_proche') NOT NULL;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
