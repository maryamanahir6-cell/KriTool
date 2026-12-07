-- Donnees de demonstration pour le dashboard client.
-- A executer une fois dans la base de test. Aucune donnee existante n'est supprimee.
-- Le script cible le client par son adresse courriel et reutilise des annonces actives.

-- Donnees de demonstration pour le dashboard client.
-- A executer une fois dans la base de test. Aucune donnee existante n'est supprimee.
-- Le script cible le client par son adresse courriel et reutilise des annonces actives.
SET @dashboard_client_email := 'addressemail';
SET @dashboard_client_id := NULL;
SELECT id INTO @dashboard_client_id
FROM utilisateurs
WHERE BINARY email = BINARY @dashboard_client_email
  AND role = 'client'
LIMIT 1;

CREATE TABLE IF NOT EXISTS favoris (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    client_id INT UNSIGNED NOT NULL,
    outil_id VARCHAR(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_favoris_client_outil (client_id, outil_id),
    CONSTRAINT fk_favoris_client
        FOREIGN KEY (client_id) REFERENCES utilisateurs (id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @dashboard_today := CURDATE();
SET @dashboard_script_time := NOW();
SET @dashboard_same_day_return := CASE
    WHEN ADDDATE(CURDATE(), 3) > LAST_DAY(CURDATE())
        THEN LAST_DAY(CURDATE())
    ELSE ADDDATE(CURDATE(), 3)
END;
SET @dashboard_later_return := CASE
    WHEN ADDDATE(CURDATE(), 7) > LAST_DAY(CURDATE())
        THEN LAST_DAY(CURDATE())
    ELSE ADDDATE(CURDATE(), 7)
END;
SET @dashboard_completed_date := CASE
    WHEN DAY(CURDATE()) = 1
        THEN CURDATE()
    ELSE SUBDATE(CURDATE(), 1)
END;
SET @dashboard_pending_start := CASE
    WHEN ADDDATE(CURDATE(), 5) > LAST_DAY(CURDATE())
        THEN LAST_DAY(CURDATE())
    ELSE ADDDATE(CURDATE(), 5)
END;
SET @dashboard_pending_end := CASE
    WHEN ADDDATE(CURDATE(), 7) > LAST_DAY(CURDATE())
        THEN LAST_DAY(CURDATE())
    ELSE ADDDATE(CURDATE(), 7)
END;

DROP TEMPORARY TABLE IF EXISTS tmp_dashboard_demo_annonces;
CREATE TEMPORARY TABLE tmp_dashboard_demo_annonces (
    slot TINYINT UNSIGNED NOT NULL PRIMARY KEY,
    annonce_id INT UNSIGNED NOT NULL,
    partenaire_id INT UNSIGNED NOT NULL,
    nom_objet VARCHAR(120) NOT NULL,
    prix_par_jour DECIMAL(10,2) NOT NULL,
    caution DECIMAL(10,2) NOT NULL
);

INSERT INTO tmp_dashboard_demo_annonces
    (slot, annonce_id, partenaire_id, nom_objet, prix_par_jour, caution)
SELECT
    ROW_NUMBER() OVER (ORDER BY candidats.annonce_id),
    candidats.annonce_id,
    candidats.partenaire_id,
    candidats.nom_objet,
    candidats.prix_par_jour,
    candidats.caution
FROM (
    SELECT
        a.id AS annonce_id,
        o.partenaire_id,
        o.nom AS nom_objet,
        a.prix_par_jour,
        o.caution
    FROM annonces AS a
    JOIN objets AS o ON o.id = a.objet_id
    WHERE a.statut = 'active'
      AND o.archive = 0
      AND o.partenaire_id <> @dashboard_client_id
      AND a.date_dispo_debut <= @dashboard_today
      AND a.date_dispo_fin >= @dashboard_today
      AND NOT EXISTS (
          SELECT 1
          FROM annonces AS a2
          WHERE a2.objet_id = a.objet_id
            AND a2.statut = 'active'
            AND a2.id < a.id
      )
    ORDER BY a.id
    LIMIT 5
) AS candidats;

-- Controle avant insertion : client_id doit etre renseigne et 5 annonces sont recommandees.
SELECT
    @dashboard_client_email AS client_email,
    @dashboard_client_id AS client_id,
    (SELECT COUNT(*) FROM tmp_dashboard_demo_annonces) AS annonces_actives_trouvees;

START TRANSACTION;

-- Favoris correspondant aux identifiants du catalogue frontend.
INSERT INTO favoris (client_id, outil_id, created_at)
SELECT @dashboard_client_id, 'perceuse', @dashboard_script_time
WHERE @dashboard_client_id IS NOT NULL
ON DUPLICATE KEY UPDATE created_at = @dashboard_script_time;

INSERT INTO favoris (client_id, outil_id, created_at)
SELECT @dashboard_client_id, 'ponceuse', @dashboard_script_time
WHERE @dashboard_client_id IS NOT NULL
ON DUPLICATE KEY UPDATE created_at = @dashboard_script_time;

-- Trois reservations confirmees; les deux premiers retours tombent le meme jour.
INSERT INTO reservations (
    annonce_id, client_id, quantite, date_debut, date_fin, prix_total,
    livraison_aller, livraison_retour, adresse_livraison, frais_livraison,
    statut, date_confirmation, date_retour, etat_retour, commentaire_retour,
    caution_montant, caution_statut, caution_retenue, caution_motif,
    date_caution_remise, created_at
)
SELECT
    a.annonce_id, @dashboard_client_id, 1, @dashboard_today,
    @dashboard_same_day_return,
    a.prix_par_jour * (DATEDIFF(@dashboard_same_day_return, @dashboard_today) + 1),
    0, 0, NULL, 0, 'confirmee', @dashboard_script_time, NULL, NULL, NULL,
    a.caution, 'a_remettre', 0, NULL, NULL, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
WHERE a.slot = 1
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM reservations AS r
      WHERE r.client_id = @dashboard_client_id
        AND r.annonce_id = a.annonce_id
        AND r.date_debut = @dashboard_today
        AND r.date_fin = @dashboard_same_day_return
        AND r.statut = 'confirmee'
  );

INSERT INTO reservations (
    annonce_id, client_id, quantite, date_debut, date_fin, prix_total,
    livraison_aller, livraison_retour, adresse_livraison, frais_livraison,
    statut, date_confirmation, date_retour, etat_retour, commentaire_retour,
    caution_montant, caution_statut, caution_retenue, caution_motif,
    date_caution_remise, created_at
)
SELECT
    a.annonce_id, @dashboard_client_id, 1, @dashboard_today,
    @dashboard_same_day_return,
    a.prix_par_jour * (DATEDIFF(@dashboard_same_day_return, @dashboard_today) + 1),
    0, 0, NULL, 0, 'confirmee', @dashboard_script_time, NULL, NULL, NULL,
    a.caution, 'a_remettre', 0, NULL, NULL, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
WHERE a.slot = 2
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM reservations AS r
      WHERE r.client_id = @dashboard_client_id
        AND r.annonce_id = a.annonce_id
        AND r.date_debut = @dashboard_today
        AND r.date_fin = @dashboard_same_day_return
        AND r.statut = 'confirmee'
  );

INSERT INTO reservations (
    annonce_id, client_id, quantite, date_debut, date_fin, prix_total,
    livraison_aller, livraison_retour, adresse_livraison, frais_livraison,
    statut, date_confirmation, date_retour, etat_retour, commentaire_retour,
    caution_montant, caution_statut, caution_retenue, caution_motif,
    date_caution_remise, created_at
)
SELECT
    a.annonce_id, @dashboard_client_id, 1, @dashboard_today,
    @dashboard_later_return,
    a.prix_par_jour * (DATEDIFF(@dashboard_later_return, @dashboard_today) + 1),
    0, 0, NULL, 0, 'confirmee', @dashboard_script_time, NULL, NULL, NULL,
    a.caution, 'a_remettre', 0, NULL, NULL, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
WHERE a.slot = 3
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM reservations AS r
      WHERE r.client_id = @dashboard_client_id
        AND r.annonce_id = a.annonce_id
        AND r.date_debut = @dashboard_today
        AND r.date_fin = @dashboard_later_return
        AND r.statut = 'confirmee'
  );

-- Une reservation terminee ce mois-ci.
INSERT INTO reservations (
    annonce_id, client_id, quantite, date_debut, date_fin, prix_total,
    livraison_aller, livraison_retour, adresse_livraison, frais_livraison,
    statut, date_confirmation, date_retour, etat_retour, commentaire_retour,
    caution_montant, caution_statut, caution_retenue, caution_motif,
    date_caution_remise, created_at
)
SELECT
    a.annonce_id, @dashboard_client_id, 1, @dashboard_completed_date,
    @dashboard_completed_date, a.prix_par_jour,
    0, 0, NULL, 0, 'terminee',
    TIMESTAMP(@dashboard_completed_date, '09:00:00'),
    TIMESTAMP(@dashboard_completed_date, '18:00:00'),
    'conforme', NULL, a.caution, 'restituee', 0, NULL,
    TIMESTAMP(@dashboard_completed_date, '09:00:00'), @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
WHERE a.slot = 4
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM reservations AS r
      WHERE r.client_id = @dashboard_client_id
        AND r.annonce_id = a.annonce_id
        AND r.date_debut = @dashboard_completed_date
        AND r.statut = 'terminee'
  );

-- Une demande en attente avec des dates de ce mois-ci.
INSERT INTO reservations (
    annonce_id, client_id, quantite, date_debut, date_fin, prix_total,
    livraison_aller, livraison_retour, adresse_livraison, frais_livraison,
    statut, date_confirmation, date_retour, etat_retour, commentaire_retour,
    caution_montant, caution_statut, caution_retenue, caution_motif,
    date_caution_remise, created_at
)
SELECT
    a.annonce_id, @dashboard_client_id, 1, @dashboard_pending_start,
    @dashboard_pending_end,
    a.prix_par_jour * (DATEDIFF(@dashboard_pending_end, @dashboard_pending_start) + 1),
    0, 0, NULL, 0, 'en_attente', NULL, NULL, NULL, NULL,
    a.caution, 'a_remettre', 0, NULL, NULL, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
WHERE a.slot = 5
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM reservations AS r
      WHERE r.client_id = @dashboard_client_id
        AND r.annonce_id = a.annonce_id
        AND r.date_debut = @dashboard_pending_start
        AND r.statut = 'en_attente'
  );

-- Notifications visibles dans le dashboard.
INSERT INTO notifications
    (utilisateur_id, type, annonce_id, reservation_id, reclamation_id, message, lu, created_at)
SELECT
    @dashboard_client_id, 'reservation', a.annonce_id, r.id, NULL,
    CONCAT('Votre réservation de ', a.nom_objet, ' est confirmée.'), 0, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
JOIN reservations AS r
  ON r.annonce_id = a.annonce_id
 AND r.client_id = @dashboard_client_id
 AND r.date_debut = @dashboard_today
 AND r.statut = 'confirmee'
WHERE a.slot = 1
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM notifications AS n
      WHERE n.utilisateur_id = @dashboard_client_id
        AND n.type = 'reservation'
        AND n.reservation_id = r.id
  );

INSERT INTO notifications
    (utilisateur_id, type, annonce_id, reservation_id, reclamation_id, message, lu, created_at)
SELECT
    @dashboard_client_id, 'retour', a.annonce_id, r.id, NULL,
    CONCAT('Le retour de ', a.nom_objet, ' a été enregistré.'), 1, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
JOIN reservations AS r
  ON r.annonce_id = a.annonce_id
 AND r.client_id = @dashboard_client_id
 AND r.date_debut = @dashboard_completed_date
 AND r.statut = 'terminee'
WHERE a.slot = 4
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM notifications AS n
      WHERE n.utilisateur_id = @dashboard_client_id
        AND n.type = 'retour'
        AND n.reservation_id = r.id
  );

INSERT INTO notifications
    (utilisateur_id, type, annonce_id, reservation_id, reclamation_id, message, lu, created_at)
SELECT
    @dashboard_client_id, 'demande_reservation', a.annonce_id, r.id, NULL,
    CONCAT('Votre demande de réservation de ', a.nom_objet, ' est en attente.'), 0, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
JOIN reservations AS r
  ON r.annonce_id = a.annonce_id
 AND r.client_id = @dashboard_client_id
 AND r.date_debut = @dashboard_pending_start
 AND r.statut = 'en_attente'
WHERE a.slot = 5
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM notifications AS n
      WHERE n.utilisateur_id = @dashboard_client_id
        AND n.type = 'demande_reservation'
        AND n.reservation_id = r.id
  );

-- Deux messages de demonstration dans la conversation du premier outil.
INSERT INTO messages (annonce_id, expediteur_id, destinataire_id, contenu, lu, date_envoi)
SELECT
    a.annonce_id, a.partenaire_id, @dashboard_client_id,
    CONCAT('Bonjour, ', a.nom_objet, ' sera prêt pour votre réservation.'),
    0, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
WHERE a.slot = 1
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM messages AS m
      WHERE m.annonce_id = a.annonce_id
        AND m.expediteur_id = a.partenaire_id
        AND m.destinataire_id = @dashboard_client_id
        AND BINARY m.contenu = BINARY CONCAT('Bonjour, ', a.nom_objet, ' sera prêt pour votre réservation.')
  );

INSERT INTO messages (annonce_id, expediteur_id, destinataire_id, contenu, lu, date_envoi)
SELECT
    a.annonce_id, @dashboard_client_id, a.partenaire_id,
    'Merci, je passerai la récupérer à l’heure prévue.',
    1, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
WHERE a.slot = 1
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM messages AS m
      WHERE m.annonce_id = a.annonce_id
        AND m.expediteur_id = @dashboard_client_id
        AND m.destinataire_id = a.partenaire_id
        AND BINARY m.contenu = BINARY 'Merci, je passerai la récupérer à l’heure prévue.'
  );



CREATE TABLE IF NOT EXISTS favoris (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    client_id INT UNSIGNED NOT NULL,
    outil_id VARCHAR(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_favoris_client_outil (client_id, outil_id),
    CONSTRAINT fk_favoris_client
        FOREIGN KEY (client_id) REFERENCES utilisateurs (id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @dashboard_today := CURDATE();
SET @dashboard_script_time := NOW();
SET @dashboard_same_day_return := CASE
    WHEN ADDDATE(CURDATE(), 3) > LAST_DAY(CURDATE())
        THEN LAST_DAY(CURDATE())
    ELSE ADDDATE(CURDATE(), 3)
END;
SET @dashboard_later_return := CASE
    WHEN ADDDATE(CURDATE(), 7) > LAST_DAY(CURDATE())
        THEN LAST_DAY(CURDATE())
    ELSE ADDDATE(CURDATE(), 7)
END;
SET @dashboard_completed_date := CASE
    WHEN DAY(CURDATE()) = 1
        THEN CURDATE()
    ELSE SUBDATE(CURDATE(), 1)
END;
SET @dashboard_pending_start := CASE
    WHEN ADDDATE(CURDATE(), 5) > LAST_DAY(CURDATE())
        THEN LAST_DAY(CURDATE())
    ELSE ADDDATE(CURDATE(), 5)
END;
SET @dashboard_pending_end := CASE
    WHEN ADDDATE(CURDATE(), 7) > LAST_DAY(CURDATE())
        THEN LAST_DAY(CURDATE())
    ELSE ADDDATE(CURDATE(), 7)
END;

DROP TEMPORARY TABLE IF EXISTS tmp_dashboard_demo_annonces;
CREATE TEMPORARY TABLE tmp_dashboard_demo_annonces (
    slot TINYINT UNSIGNED NOT NULL PRIMARY KEY,
    annonce_id INT UNSIGNED NOT NULL,
    partenaire_id INT UNSIGNED NOT NULL,
    nom_objet VARCHAR(120) NOT NULL,
    prix_par_jour DECIMAL(10,2) NOT NULL,
    caution DECIMAL(10,2) NOT NULL
);

INSERT INTO tmp_dashboard_demo_annonces
    (slot, annonce_id, partenaire_id, nom_objet, prix_par_jour, caution)
SELECT
    ROW_NUMBER() OVER (ORDER BY candidats.annonce_id),
    candidats.annonce_id,
    candidats.partenaire_id,
    candidats.nom_objet,
    candidats.prix_par_jour,
    candidats.caution
FROM (
    SELECT
        a.id AS annonce_id,
        o.partenaire_id,
        o.nom AS nom_objet,
        a.prix_par_jour,
        o.caution
    FROM annonces AS a
    JOIN objets AS o ON o.id = a.objet_id
    WHERE a.statut = 'active'
      AND o.archive = 0
      AND o.partenaire_id <> @dashboard_client_id
      AND a.date_dispo_debut <= @dashboard_today
      AND a.date_dispo_fin >= @dashboard_today
      AND NOT EXISTS (
          SELECT 1
          FROM annonces AS a2
          WHERE a2.objet_id = a.objet_id
            AND a2.statut = 'active'
            AND a2.id < a.id
      )
    ORDER BY a.id
    LIMIT 5
) AS candidats;

-- Controle avant insertion : client_id doit etre renseigne et 5 annonces sont recommandees.
SELECT
    @dashboard_client_email AS client_email,
    @dashboard_client_id AS client_id,
    (SELECT COUNT(*) FROM tmp_dashboard_demo_annonces) AS annonces_actives_trouvees;

START TRANSACTION;

-- Favoris correspondant aux identifiants du catalogue frontend.
INSERT INTO favoris (client_id, outil_id, created_at)
SELECT @dashboard_client_id, 'perceuse', @dashboard_script_time
WHERE @dashboard_client_id IS NOT NULL
ON DUPLICATE KEY UPDATE created_at = @dashboard_script_time;

INSERT INTO favoris (client_id, outil_id, created_at)
SELECT @dashboard_client_id, 'ponceuse', @dashboard_script_time
WHERE @dashboard_client_id IS NOT NULL
ON DUPLICATE KEY UPDATE created_at = @dashboard_script_time;

-- Trois reservations confirmees; les deux premiers retours tombent le meme jour.
INSERT INTO reservations (
    annonce_id, client_id, quantite, date_debut, date_fin, prix_total,
    livraison_aller, livraison_retour, adresse_livraison, frais_livraison,
    statut, date_confirmation, date_retour, etat_retour, commentaire_retour,
    caution_montant, caution_statut, caution_retenue, caution_motif,
    date_caution_remise, created_at
)
SELECT
    a.annonce_id, @dashboard_client_id, 1, @dashboard_today,
    @dashboard_same_day_return,
    a.prix_par_jour * (DATEDIFF(@dashboard_same_day_return, @dashboard_today) + 1),
    0, 0, NULL, 0, 'confirmee', @dashboard_script_time, NULL, NULL, NULL,
    a.caution, 'a_remettre', 0, NULL, NULL, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
WHERE a.slot = 1
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM reservations AS r
      WHERE r.client_id = @dashboard_client_id
        AND r.annonce_id = a.annonce_id
        AND r.date_debut = @dashboard_today
        AND r.date_fin = @dashboard_same_day_return
        AND r.statut = 'confirmee'
  );

INSERT INTO reservations (
    annonce_id, client_id, quantite, date_debut, date_fin, prix_total,
    livraison_aller, livraison_retour, adresse_livraison, frais_livraison,
    statut, date_confirmation, date_retour, etat_retour, commentaire_retour,
    caution_montant, caution_statut, caution_retenue, caution_motif,
    date_caution_remise, created_at
)
SELECT
    a.annonce_id, @dashboard_client_id, 1, @dashboard_today,
    @dashboard_same_day_return,
    a.prix_par_jour * (DATEDIFF(@dashboard_same_day_return, @dashboard_today) + 1),
    0, 0, NULL, 0, 'confirmee', @dashboard_script_time, NULL, NULL, NULL,
    a.caution, 'a_remettre', 0, NULL, NULL, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
WHERE a.slot = 2
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM reservations AS r
      WHERE r.client_id = @dashboard_client_id
        AND r.annonce_id = a.annonce_id
        AND r.date_debut = @dashboard_today
        AND r.date_fin = @dashboard_same_day_return
        AND r.statut = 'confirmee'
  );

INSERT INTO reservations (
    annonce_id, client_id, quantite, date_debut, date_fin, prix_total,
    livraison_aller, livraison_retour, adresse_livraison, frais_livraison,
    statut, date_confirmation, date_retour, etat_retour, commentaire_retour,
    caution_montant, caution_statut, caution_retenue, caution_motif,
    date_caution_remise, created_at
)
SELECT
    a.annonce_id, @dashboard_client_id, 1, @dashboard_today,
    @dashboard_later_return,
    a.prix_par_jour * (DATEDIFF(@dashboard_later_return, @dashboard_today) + 1),
    0, 0, NULL, 0, 'confirmee', @dashboard_script_time, NULL, NULL, NULL,
    a.caution, 'a_remettre', 0, NULL, NULL, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
WHERE a.slot = 3
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM reservations AS r
      WHERE r.client_id = @dashboard_client_id
        AND r.annonce_id = a.annonce_id
        AND r.date_debut = @dashboard_today
        AND r.date_fin = @dashboard_later_return
        AND r.statut = 'confirmee'
  );

-- Une reservation terminee ce mois-ci.
INSERT INTO reservations (
    annonce_id, client_id, quantite, date_debut, date_fin, prix_total,
    livraison_aller, livraison_retour, adresse_livraison, frais_livraison,
    statut, date_confirmation, date_retour, etat_retour, commentaire_retour,
    caution_montant, caution_statut, caution_retenue, caution_motif,
    date_caution_remise, created_at
)
SELECT
    a.annonce_id, @dashboard_client_id, 1, @dashboard_completed_date,
    @dashboard_completed_date, a.prix_par_jour,
    0, 0, NULL, 0, 'terminee',
    TIMESTAMP(@dashboard_completed_date, '09:00:00'),
    TIMESTAMP(@dashboard_completed_date, '18:00:00'),
    'conforme', NULL, a.caution, 'restituee', 0, NULL,
    TIMESTAMP(@dashboard_completed_date, '09:00:00'), @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
WHERE a.slot = 4
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM reservations AS r
      WHERE r.client_id = @dashboard_client_id
        AND r.annonce_id = a.annonce_id
        AND r.date_debut = @dashboard_completed_date
        AND r.statut = 'terminee'
  );

-- Une demande en attente avec des dates de ce mois-ci.
INSERT INTO reservations (
    annonce_id, client_id, quantite, date_debut, date_fin, prix_total,
    livraison_aller, livraison_retour, adresse_livraison, frais_livraison,
    statut, date_confirmation, date_retour, etat_retour, commentaire_retour,
    caution_montant, caution_statut, caution_retenue, caution_motif,
    date_caution_remise, created_at
)
SELECT
    a.annonce_id, @dashboard_client_id, 1, @dashboard_pending_start,
    @dashboard_pending_end,
    a.prix_par_jour * (DATEDIFF(@dashboard_pending_end, @dashboard_pending_start) + 1),
    0, 0, NULL, 0, 'en_attente', NULL, NULL, NULL, NULL,
    a.caution, 'a_remettre', 0, NULL, NULL, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
WHERE a.slot = 5
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM reservations AS r
      WHERE r.client_id = @dashboard_client_id
        AND r.annonce_id = a.annonce_id
        AND r.date_debut = @dashboard_pending_start
        AND r.statut = 'en_attente'
  );

-- Notifications visibles dans le dashboard.
INSERT INTO notifications
    (utilisateur_id, type, annonce_id, reservation_id, reclamation_id, message, lu, created_at)
SELECT
    @dashboard_client_id, 'reservation', a.annonce_id, r.id, NULL,
    CONCAT('Votre réservation de ', a.nom_objet, ' est confirmée.'), 0, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
JOIN reservations AS r
  ON r.annonce_id = a.annonce_id
 AND r.client_id = @dashboard_client_id
 AND r.date_debut = @dashboard_today
 AND r.statut = 'confirmee'
WHERE a.slot = 1
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM notifications AS n
      WHERE n.utilisateur_id = @dashboard_client_id
        AND n.type = 'reservation'
        AND n.reservation_id = r.id
  );

INSERT INTO notifications
    (utilisateur_id, type, annonce_id, reservation_id, reclamation_id, message, lu, created_at)
SELECT
    @dashboard_client_id, 'retour', a.annonce_id, r.id, NULL,
    CONCAT('Le retour de ', a.nom_objet, ' a été enregistré.'), 1, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
JOIN reservations AS r
  ON r.annonce_id = a.annonce_id
 AND r.client_id = @dashboard_client_id
 AND r.date_debut = @dashboard_completed_date
 AND r.statut = 'terminee'
WHERE a.slot = 4
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM notifications AS n
      WHERE n.utilisateur_id = @dashboard_client_id
        AND n.type = 'retour'
        AND n.reservation_id = r.id
  );

INSERT INTO notifications
    (utilisateur_id, type, annonce_id, reservation_id, reclamation_id, message, lu, created_at)
SELECT
    @dashboard_client_id, 'demande_reservation', a.annonce_id, r.id, NULL,
    CONCAT('Votre demande de réservation de ', a.nom_objet, ' est en attente.'), 0, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
JOIN reservations AS r
  ON r.annonce_id = a.annonce_id
 AND r.client_id = @dashboard_client_id
 AND r.date_debut = @dashboard_pending_start
 AND r.statut = 'en_attente'
WHERE a.slot = 5
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM notifications AS n
      WHERE n.utilisateur_id = @dashboard_client_id
        AND n.type = 'demande_reservation'
        AND n.reservation_id = r.id
  );

-- Deux messages de demonstration dans la conversation du premier outil.
INSERT INTO messages (annonce_id, expediteur_id, destinataire_id, contenu, lu, date_envoi)
SELECT
    a.annonce_id, a.partenaire_id, @dashboard_client_id,
    CONCAT('Bonjour, ', a.nom_objet, ' sera prêt pour votre réservation.'),
    0, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
WHERE a.slot = 1
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM messages AS m
      WHERE m.annonce_id = a.annonce_id
        AND m.expediteur_id = a.partenaire_id
        AND m.destinataire_id = @dashboard_client_id
        AND BINARY m.contenu = BINARY CONCAT('Bonjour, ', a.nom_objet, ' sera prêt pour votre réservation.')
  );

INSERT INTO messages (annonce_id, expediteur_id, destinataire_id, contenu, lu, date_envoi)
SELECT
    a.annonce_id, @dashboard_client_id, a.partenaire_id,
    'Merci, je passerai la récupérer à l’heure prévue.',
    1, @dashboard_script_time
FROM tmp_dashboard_demo_annonces AS a
WHERE a.slot = 1
  AND @dashboard_client_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM messages AS m
      WHERE m.annonce_id = a.annonce_id
        AND m.expediteur_id = @dashboard_client_id
        AND m.destinataire_id = a.partenaire_id
        AND BINARY m.contenu = BINARY 'Merci, je passerai la récupérer à l’heure prévue.'
  );

COMMIT;

-- Resultat : vérifier le client, le nombre d'annonces sélectionnées et les réservations du mois.
SELECT
    @dashboard_client_email AS client_email,
    @dashboard_client_id AS client_id,
    (SELECT COUNT(*) FROM tmp_dashboard_demo_annonces) AS annonces_selectionnees,
    (
        SELECT COUNT(*)
        FROM reservations AS r
        WHERE r.client_id = @dashboard_client_id
          AND YEAR(r.date_debut) = YEAR(@dashboard_today)
          AND MONTH(r.date_debut) = MONTH(@dashboard_today)
          AND r.statut IN ('confirmee', 'terminee', 'en_attente')
    ) AS reservations_testables_ce_mois;

DROP TEMPORARY TABLE IF EXISTS tmp_dashboard_demo_annonces;
