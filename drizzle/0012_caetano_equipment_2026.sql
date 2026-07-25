-- Import contrôlé du registre « Liste Équipements avec Entretien 2026.csv ».
-- 52 équipements sont repris. La ligne « Nettoyage des équipements » est une
-- tâche transversale et n'est volontairement pas créée comme actif.

CREATE TABLE `caetano_equipment_2026_seed` (
  `source_row` integer PRIMARY KEY,
  `unique_code` text NOT NULL,
  `name` text NOT NULL,
  `serial_number` text NOT NULL,
  `internal_code` text NOT NULL,
  `capacity` text NOT NULL,
  `unit` text NOT NULL,
  `location` text NOT NULL,
  `operation` text NOT NULL,
  `frequency_label` text NOT NULL,
  `supplier` text NOT NULL,
  `observations` text NOT NULL,
  `type_code` text NOT NULL,
  `control_family` text NOT NULL,
  `regulatory_required` integer NOT NULL,
  `status` text NOT NULL,
  `trigger_type` text NOT NULL,
  `interval_value` integer NOT NULL,
  `interval_unit` text NOT NULL,
  `last_date` text NOT NULL,
  `next_date` text NOT NULL
);--> statement-breakpoint

INSERT INTO `caetano_equipment_2026_seed` VALUES
  (8,'110-M36','Clé Dynamique','','110 M36','300-800','Nm','MPR','Calibration','Semestral','ISQ','','INSTRUMENT-MESURE','metrology',0,'operational','time',6,'months','2026-04-30','2026-10-31'),
  (9,'110-M50','Clé Dynamique','','110 M50','1-5','Nm','MPR','Calibration','Semestral','ISQ','','INSTRUMENT-MESURE','metrology',0,'operational','time',6,'months','2026-04-30','2026-10-31'),
  (10,'110-M52','Clé Dynamique','','110 M52','20-120','Nm','MPR','Calibration','Semestral','ISQ','','INSTRUMENT-MESURE','metrology',0,'operational','time',6,'months','2026-04-30','2026-10-31'),
  (11,'140M52','Micromètre','','140M52','25-50','mm','MPR','Entretien','Annuel','ISQ','','INSTRUMENT-MESURE','metrology',0,'operational','time',12,'months','','2026-09-30'),
  (12,'150M52','Multímetro','140524009','150M52','--','V, A, W','MPR','Calibração','Annuel','ISQ - Porto','','INSTRUMENT-MESURE','metrology',0,'out_of_service','time',12,'months','',''),
  (13,'150E52','Miultimètre','','150E52','--','V, A, W','MPR','Verification','Annuel','Interne','','INSTRUMENT-MESURE','metrology',0,'operational','time',12,'months','',''),
  (14,'160M02','Pachimètre','','160M02','0-150','mm','MPR','Calibração','Annuel','ISQ','','INSTRUMENT-MESURE','metrology',0,'operational','time',12,'months','','2026-09-30'),
  (15,'PN1','Pistolet à air','','PN1','7300 rpm','Etat/propre','Atelier','Entretien','Annuel','Intermaco','','OUTILLAGE-PNEUMATIQUE','workshop',0,'operational','time',12,'months','','2026-07-31'),
  (16,'240M53','Pistolet à air','','240M53','7300 rpm','Etat/propre','Atelier','Entretien','--','interne','','OUTILLAGE-PNEUMATIQUE','workshop',0,'operational','condition',0,'au besoin','',''),
  (18,'310M51','machine equilibrage de roues','','310M51','--','1-5-10 g','Atelier','Entr. / Verif.','Annuel','Cometil','','EQUIPEMENT-ATELIER','workshop',0,'operational','time',12,'months','',''),
  (19,'320M51','Machine de reglage pour les phares','','320M51','--','Actif/o','Atelier','Calibration','Annuel','ISQ','','EQUIPEMENT-ATELIER','workshop',0,'operational','time',12,'months','',''),
  (20,'330M51','Machine  De/ Monte Pneus','','330M51','--','Actif/o','Atelier','Entr. / Verif.','Annuel','Cometil','','EQUIPEMENT-ATELIER','workshop',0,'operational','time',12,'months','',''),
  (21,'330M52','Machine d''extractions d''huiles de freins','','330M52','--','Actif/o','Atelier','Entr. / Verif.','Annuel','Interne','','EQUIPEMENT-ATELIER','workshop',0,'operational','time',12,'months','',''),
  (23,'P1','Pont 1','10281944','P1','4200 kg','Etat/Seg.','Atelier','Entr. / Verif.','Annuel','Lusilectra','fonctionne(etat normal)','PONT-ELEVATEUR','vgp_lifting',1,'operational','time',12,'months','2026-06-30','2026-08-31'),
  (24,'P2','Pont 2','401164','P2','4200 kg','Etat/Seg.','Atelier','Entr. / Verif.','Annuel','Lusilectra','','PONT-ELEVATEUR','vgp_lifting',1,'operational','time',12,'months','2026-06-30','2026-08-31'),
  (25,'P3','Pont 3','10254747','P3','4200 kg','Etat/Seg.','Atelier','Entr. / Verif.','Annuel','Lusilectra','','PONT-ELEVATEUR','vgp_lifting',1,'operational','time',12,'months','2026-06-30','2026-08-31'),
  (26,'P4','Pont 4','10194746','P4','4200 kg','Etat/Seg.','Atelier','Entr. / Verif.','Annuel','Lusilectra','fonctionne(etat normal)','PONT-ELEVATEUR','vgp_lifting',1,'operational','time',12,'months','2026-06-30','2026-08-31'),
  (27,'P5','Pont 5','10444262','P5','4000kg','Etat/Seg.','Atelier','Entr. / Verif.','Annuel','Cosetam','fonctionne(etat normal)','PONT-ELEVATEUR','vgp_lifting',1,'operational','time',12,'months','2026-06-30','2026-08-31'),
  (28,'P6','Pont 6','10453047','P6','4200 kg','Etat/Seg.','Atelier','Entr. / Verif.','Annuel','Cosetam','','PONT-ELEVATEUR','vgp_lifting',1,'operational','time',12,'months','2026-06-30','2026-08-31'),
  (29,'P7','Pont 7','','P7','4200 kg','Etat/Seg.','Atelier','Entr. / Verif.','Annuel','Lusilectra','','PONT-ELEVATEUR','vgp_lifting',1,'operational','time',12,'months','2026-06-30','2026-08-31'),
  (30,'P8','Pont 8','10453044','P8','3200kg','Etat/Seg.','Atelier','Entr. / Verif.','Annuel','Cosetam','fonctionne(etat normal)','PONT-ELEVATEUR','vgp_lifting',1,'operational','time',12,'months','2026-06-30','2026-08-31'),
  (31,'P9','Pont élévateur 4 colonnes','SNS','P9','3500KG','Etat/Seg.','Atelier','Entr. / Verif.','Annuel','Cosetam','fonctionne(etat normal)','PONT-ELEVATEUR','vgp_lifting',1,'operational','time',12,'months','2026-06-30','2026-08-31'),
  (32,'DR1','clé dynamometrique','T21200NJW2017050224','DR1','1.4kg','Etat/Seg.','Atelier','calibrage','Annuel','LAME SENEGAL','OK','INSTRUMENT-MESURE','metrology',0,'operational','time',12,'months','',''),
  (34,'AST-2026-GROUPE-ELECTROGENE-34','Groupe electrogéne','','','','','Atelier','Entretien','5000H','BIA DAKAR','ne fonctionne pas','GROUPE-ELECTROGENE','electrical',1,'out_of_service','runtime',5000,'heures','','2026-03-31'),
  (35,'CPM15','Compresseur CPM 15','ITJ072965','CPM15','315 kg','Etat/Seg.','Atelier','Entr. / Verif./5 Ans','Par /2000h','Cosetam/Lamine maintenace','','COMPRESSEUR','vgp_pressure',1,'operational','runtime',2000,'heures','',''),
  (36,'MOD2550-P-L2','Machine de reglage pour les phares','0-125','mod2550/p/l2','','Etat/Seg.','Atelier','Entr. / Verif.','Annuel','Lusilectra','','EQUIPEMENT-ATELIER','workshop',0,'operational','time',12,'months','',''),
  (37,'AC-920','Station de climatisation','206462','Ac  920','--','Etat/Seg.','Atelier','Entr. / Verif.','Annuel','Lusilectra','','EQUIPEMENT-ATELIER','workshop',0,'operational','time',12,'months','',''),
  (38,'EXT-AR1','Extincteur','','AR1','EAU 6 L','Etat/Seg.','atelier R','Entr. / Verif.','Annuel','Sodeci','ok, SP','EXTINCTEUR','fire_safety',1,'operational','time',12,'months','','2026-07-31'),
  (39,'EXT-AR2','Extincteur','','AR2','co2/2kg','Etat/Seg.','atelier R','Entr. / Verif.','Annuel','Sodeci','à recharger','EXTINCTEUR','fire_safety',1,'attention','time',12,'months','','2026-07-31'),
  (40,'EXT-AR3','Extincteur','','AR3','POUDRE 9kg','Etat/Seg.','atelier R','Entr. / Verif.','Annuel','Sodeci','goupille enlevée: ok','EXTINCTEUR','fire_safety',1,'attention','time',12,'months','','2026-07-31'),
  (41,'EXT-R-R','Extincteur','','R/R','co2/2kg','Etat/Seg.','Reception /R','Entr. / Verif.','Annuel','Sodeci','ok ; SP','EXTINCTEUR','fire_safety',1,'operational','time',12,'months','','2026-07-31'),
  (42,'EXT-AR4','Extincteur','','AR4','co2/2kg','Etat/Seg.','REFECTRE R','Entr. / Verif.','Annuel','Sodeci','OK / SANS goupille','EXTINCTEUR','fire_safety',1,'attention','time',12,'months','','2026-07-31'),
  (43,'EXT-RFR','Extincteur','','RFR','POUDRE 9 KG','Etat/Seg.','REFECTRE R','Entr. / Verif.','Annuel','Sodeci','ok','EXTINCTEUR','fire_safety',1,'operational','time',12,'months','','2026-07-31'),
  (44,'EXT-S-R','Extincteur','','S/R','POUDRE 6 KG','Etat/Seg.','SHOWROOM /R','Entr. / Verif.','Annuel','Sodeci','OK : AP','EXTINCTEUR','fire_safety',1,'operational','time',12,'months','','2026-07-31'),
  (45,'EXT-S-R-45','Extincteur','','S/R','co2/2kg','Etat/Seg.','SHOWROOM /R','Entr. / Verif.','Annuel','Sodeci','OK : AP','EXTINCTEUR','fire_safety',1,'operational','time',12,'months','','2026-07-31'),
  (46,'EXT-E-R','Extincteur','','E/R','POUDRE 9 KG','Etat/Seg.','POSTE DE GARDE','Entr. / Verif.','Annuel','Sodeci','OK','EXTINCTEUR','fire_safety',1,'operational','time',12,'months','','2026-07-31'),
  (47,'EXT-A-B-R','Extincteur','','A-B/R','co2/2kg','Etat/Seg.','SHOWROOM /R','Entr. / Verif.','Annuel','Sodeci','OK','EXTINCTEUR','fire_safety',1,'operational','time',12,'months','','2026-07-31'),
  (48,'EXT-C-RH','Extincteur','','C/RH','co2/2kg','Etat/Seg.','SHOWROOM /R','Entr. / Verif.','Annuel','Sodeci','OK','EXTINCTEUR','fire_safety',1,'operational','time',12,'months','','2026-07-31'),
  (49,'EXT-S-IZ','Extincteur','','S/IZ','POUDRE 6KG','Etat/Seg.','showroom ISUZU','Entr. / Verif.','Annuel','Sodeci','OK','EXTINCTEUR','fire_safety',1,'operational','time',12,'months','','2026-07-31'),
  (50,'EXT-E-A-R','Extincteur','','E/A-R','POUDRE 9kg','Etat/Seg.','atelier R','Entr. / Verif.','Annuel','Sodeci','OK','EXTINCTEUR','fire_safety',1,'operational','time',12,'months','','2026-07-31'),
  (51,'EXT-O-P','Extincteur','','O/P','','Etat/Seg.','E/OP','Entr. / Verif.','Annuel','Sodeci','OK','EXTINCTEUR','fire_safety',1,'operational','time',12,'months','','2026-07-31'),
  (52,'COMP-R-R','Compresseur / Réservoir','','R/R','','etat/fonctionel','Atelier','Entr. / Verif.','Mensuel','','','COMPRESSEUR','vgp_pressure',1,'operational','time',1,'months','',''),
  (53,'L-R','Filtre des Eaux Station Lavage','','L/R','--','La propreté','Atelier','Entretien','au besoin','LGP/Faye','','EQUIPEMENT-LAVAGE','environment',0,'operational','condition',0,'au besoin','','2026-07-31'),
  (54,'410P59','Machine de AC des Instalations','','410P59','--','La propreté','Atelier','Entretien','au besoin','Climabitus','','EQUIPEMENT-ATELIER','workshop',0,'operational','condition',0,'au besoin','',''),
  (55,'410P60','Central d''Incêndie','','410P60','--','La propreté','Atelier','Entretien','au besoin','SEGMON','','SYSTEME-INCENDIE','fire_safety',1,'operational','condition',0,'au besoin','',''),
  (56,'AST-2026-MACHINE-D-ALIGNEMENT-DE-56','Machine d''alignement de directions (parallelisme)','','','--','','Atelier','Entretien','au besoin','','','EQUIPEMENT-ATELIER','workshop',0,'operational','condition',0,'au besoin','',''),
  (57,'K-R','Karcher','25218-27220064','K/R','--','etat/fonctionel','STATION /R','Entr. / Verif.','au besoin','Lusilectra(entretenu par lamine )','','EQUIPEMENT-LAVAGE','environment',0,'operational','condition',0,'au besoin','','2026-12-31'),
  (58,'ASP-A-R-58','Aspirateur','388899051','a/r','--','etat/actif','Atelier','Entretien','Annuel','Lusilectra','ne fonctionne pas','EQUIPEMENT-ATELIER','workshop',0,'out_of_service','time',12,'months','',''),
  (59,'ASP-A-R-59','Aspirateur','0','a/r','--','etat/actif','Atelier','Entretien','Annuel','Lusilectra','ne fonctionne pas','EQUIPEMENT-ATELIER','workshop',0,'out_of_service','time',12,'months','',''),
  (60,'ASP-A-R-60','Aspirateur','SNS','a/r','--','etat/actif','Atelier','Entretien','Annuel','DMC','ok','EQUIPEMENT-ATELIER','workshop',0,'operational','time',12,'months','','2026-03-31'),
  (61,'ASP-A-R-61','Aspirateur','388899095','a/r','--','etat/actif','Atelier','Entretien','Annuel','Lusilectra','ne fonctionne pas','EQUIPEMENT-ATELIER','workshop',0,'out_of_service','time',12,'months','',''),
  (62,'550M52','Máquina de Teste Suspensões','','550M52','--','','Of. Mecânica','Manutenção','Annuel','Cometil','','EQUIPEMENT-ATELIER','workshop',0,'out_of_service','time',12,'months','','');--> statement-breakpoint

WITH `site_seed` (`name`, `code`, `external_key`) AS (
  VALUES
    ('MPR','CAE-Z-MPR','caetano-sn-zone-mpr'),
    ('Atelier','CAE-Z-ATL','caetano-sn-zone-atelier'),
    ('Atelier R','CAE-Z-ATR','caetano-sn-zone-atelier-r'),
    ('Réception / R','CAE-Z-RCP','caetano-sn-zone-reception-r'),
    ('Réfectoire R','CAE-Z-REF','caetano-sn-zone-refectoire-r'),
    ('Poste de garde','CAE-Z-GAR','caetano-sn-zone-poste-garde'),
    ('E/OP','CAE-Z-EOP','caetano-sn-zone-eop'),
    ('Station / R','CAE-Z-STR','caetano-sn-zone-station-r'),
    ('Of. Mecânica','CAE-Z-MEC','caetano-sn-zone-of-mecanica')
)
INSERT INTO `client_sites` (
  `company_id`, `primary_contact_id`, `name`, `address`, `city`, `country`,
  `site_code`, `site_type`, `phone`, `email`, `notes`, `external_key`
)
SELECT c.`id`, cl.`id`, s.`name`, c.`address`, 'Dakar', 'Sénégal',
  s.`code`, 'operational_zone', c.`phone`, c.`email`,
  'Zone opérationnelle détectée dans le registre des équipements 2026.', s.`external_key`
FROM `companies` c
JOIN `clients` cl ON cl.`external_key` = 'caetano-sn-main-contact'
JOIN `site_seed` s
WHERE c.`external_key` = 'caetano-sn-public'
AND NOT EXISTS (
  SELECT 1 FROM `client_sites` x WHERE x.`external_key` = s.`external_key`
);--> statement-breakpoint

WITH `type_seed` (`code`, `name`, `icon`, `description`, `fields`) AS (
  VALUES
    ('INSTRUMENT-MESURE','Instrument de mesure et métrologie','equipment','Instruments soumis à vérification, étalonnage ou calibration.','["Code interne","Capacité","Unité de mesure","Classe de précision"]'),
    ('OUTILLAGE-PNEUMATIQUE','Outillage pneumatique','equipment','Outillage d’atelier alimenté en air comprimé.','["Code interne","Vitesse","Pression de service"]'),
    ('EQUIPEMENT-ATELIER','Équipement d’atelier','equipment','Machines et équipements techniques de l’atelier automobile.','["Code interne","Capacité","Unité de mesure"]'),
    ('EQUIPEMENT-LAVAGE','Équipement de lavage','equipment','Équipements et installations liés au lavage et au traitement des eaux.','["Code interne","Capacité","Débit"]'),
    ('SYSTEME-INCENDIE','Système de sécurité incendie','fire','Centrale, détection, alarme et équipements fixes de sécurité incendie.','["Code interne","Zone couverte","Type de centrale"]')
)
INSERT OR IGNORE INTO `asset_types` (
  `company_id`, `code`, `name`, `icon`, `description`, `fields_json`
)
SELECT c.`id`, t.`code`, t.`name`, t.`icon`, t.`description`, t.`fields`
FROM `companies` c
JOIN `type_seed` t
WHERE c.`external_key` = 'caetano-sn-public';--> statement-breakpoint

INSERT OR IGNORE INTO `inspection_templates` (
  `code`, `name`, `category`, `validity_months`
) VALUES (
  'CAE-SYSTEME-INCENDIE',
  'Caetano · Vérification du système de sécurité incendie',
  'fire_safety',
  12
);--> statement-breakpoint

WITH `item_seed` (`code`, `section`, `label`, `description`, `critical`, `sort_order`) AS (
  VALUES
    ('CENTRALE','Centrale','Centrale et signalisation en état normal','Relever les défauts, dérangements et zones isolées.',1,1),
    ('DETECTION','Détection','Détecteurs, déclencheurs et boucles disponibles','Effectuer les essais fonctionnels prévus.',1,2),
    ('ALARME','Alarme','Diffuseurs sonores et visuels fonctionnels','Vérifier l’audibilité et la visibilité.',1,3),
    ('ALIMENTATION','Énergie','Alimentation principale et batteries secourues','Contrôler charge, autonomie et défaut secteur.',1,4),
    ('TRANSMISSION','Report','Reports, asservissements et transmissions opérationnels','Tester les commandes et retours d’état.',1,5),
    ('REGISTRE','Traçabilité','Registre, plans et maintenance à jour','Consigner les essais, anomalies et actions.',0,6)
)
INSERT INTO `inspection_template_items` (
  `template_id`, `code`, `section`, `label`, `description`, `critical`, `required`, `sort_order`
)
SELECT t.`id`, i.`code`, i.`section`, i.`label`, i.`description`, i.`critical`, 1, i.`sort_order`
FROM `inspection_templates` t
JOIN `item_seed` i
WHERE t.`code` = 'CAE-SYSTEME-INCENDIE'
AND NOT EXISTS (
  SELECT 1 FROM `inspection_template_items` x
  WHERE x.`template_id` = t.`id` AND x.`code` = i.`code`
);--> statement-breakpoint

INSERT OR IGNORE INTO `asset_type_template_links` (
  `asset_type_id`, `template_id`, `required`
)
SELECT a.`id`, t.`id`, 1
FROM `asset_types` a
JOIN `companies` c ON c.`id` = a.`company_id`
JOIN `inspection_templates` t ON t.`code` = 'CAE-SYSTEME-INCENDIE'
WHERE c.`external_key` = 'caetano-sn-public'
AND a.`code` = 'SYSTEME-INCENDIE';--> statement-breakpoint

UPDATE `maintenance_assets`
SET `unique_code` = substr(`unique_code`, 5)
WHERE `company_id` = (
  SELECT `id` FROM `companies` WHERE `external_key` = 'caetano-sn-public'
)
AND `unique_code` IN ('CAE-P1','CAE-P2','CAE-P3','CAE-P4','CAE-P5','CAE-P6','CAE-P7','CAE-P8','CAE-P9')
AND NOT EXISTS (
  SELECT 1 FROM `maintenance_assets` x
  WHERE x.`company_id` = `maintenance_assets`.`company_id`
    AND x.`unique_code` = substr(`maintenance_assets`.`unique_code`, 5)
);--> statement-breakpoint

INSERT INTO `maintenance_assets` (
  `client_id`, `company_id`, `site_id`, `asset_type_id`, `unique_code`, `name`,
  `asset_type`, `manufacturer`, `model`, `serial_number`, `location`, `description`,
  `supplier_name`, `attributes_json`, `maintenance_plan`, `last_maintenance`,
  `next_maintenance`, `status`, `control_family`, `control_frequency_months`,
  `regulatory_required`, `auto_reschedule`, `reminder_days_before`,
  `last_control_at`, `next_control_at`, `compliance_status`, `qr_token`
)
SELECT cl.`id`, c.`id`, site.`id`, at.`id`, s.`unique_code`, s.`name`,
  at.`name`, '', '', s.`serial_number`, s.`location`,
  CASE WHEN s.`observations` <> '' THEN 'Observation importée : ' || s.`observations`
       ELSE 'Équipement importé depuis le registre de maintenance 2026.' END,
  s.`supplier`,
  json_object(
    'Code interne source', s.`internal_code`,
    'Capacité', s.`capacity`,
    'Unité de mesure', s.`unit`,
    'Opération planifiée', s.`operation`,
    'Périodicité source', s.`frequency_label`,
    'Observations source', s.`observations`
  ),
  CASE WHEN s.`regulatory_required` = 1 THEN 'regulatory' ELSE 'preventive' END,
  s.`last_date`, s.`next_date`, s.`status`, s.`control_family`,
  CASE WHEN s.`trigger_type` = 'time' AND s.`interval_value` > 0 THEN s.`interval_value` ELSE 12 END,
  s.`regulatory_required`, true, 30,
  CASE WHEN s.`regulatory_required` = 1 AND s.`trigger_type` = 'time' THEN s.`last_date` ELSE '' END,
  CASE WHEN s.`regulatory_required` = 1 AND s.`trigger_type` = 'time' THEN s.`next_date` ELSE '' END,
  'unknown', 'caetano-eq-2026-' || lower(s.`unique_code`)
FROM `caetano_equipment_2026_seed` s
JOIN `companies` c ON c.`external_key` = 'caetano-sn-public'
JOIN `clients` cl ON cl.`external_key` = 'caetano-sn-main-contact'
JOIN `asset_types` at ON at.`company_id` = c.`id` AND at.`code` = s.`type_code`
JOIN `client_sites` site ON site.`external_key` = CASE s.`location`
  WHEN 'MPR' THEN 'caetano-sn-zone-mpr'
  WHEN 'Atelier' THEN 'caetano-sn-zone-atelier'
  WHEN 'atelier R' THEN 'caetano-sn-zone-atelier-r'
  WHEN 'Reception /R' THEN 'caetano-sn-zone-reception-r'
  WHEN 'REFECTRE R' THEN 'caetano-sn-zone-refectoire-r'
  WHEN 'SHOWROOM /R' THEN 'caetano-sn-site-renault'
  WHEN 'POSTE DE GARDE' THEN 'caetano-sn-zone-poste-garde'
  WHEN 'showroom ISUZU' THEN 'caetano-sn-site-isuzu'
  WHEN 'E/OP' THEN 'caetano-sn-zone-eop'
  WHEN 'STATION /R' THEN 'caetano-sn-zone-station-r'
  WHEN 'Of. Mecânica' THEN 'caetano-sn-zone-of-mecanica'
END
WHERE NOT EXISTS (
  SELECT 1 FROM `maintenance_assets` x
  WHERE x.`company_id` = c.`id` AND x.`unique_code` = s.`unique_code`
);--> statement-breakpoint

UPDATE `maintenance_assets`
SET
  `client_id` = (SELECT `id` FROM `clients` WHERE `external_key` = 'caetano-sn-main-contact'),
  `site_id` = (
    SELECT site.`id`
    FROM `caetano_equipment_2026_seed` s
    JOIN `client_sites` site ON site.`external_key` = CASE s.`location`
      WHEN 'MPR' THEN 'caetano-sn-zone-mpr'
      WHEN 'Atelier' THEN 'caetano-sn-zone-atelier'
      WHEN 'atelier R' THEN 'caetano-sn-zone-atelier-r'
      WHEN 'Reception /R' THEN 'caetano-sn-zone-reception-r'
      WHEN 'REFECTRE R' THEN 'caetano-sn-zone-refectoire-r'
      WHEN 'SHOWROOM /R' THEN 'caetano-sn-site-renault'
      WHEN 'POSTE DE GARDE' THEN 'caetano-sn-zone-poste-garde'
      WHEN 'showroom ISUZU' THEN 'caetano-sn-site-isuzu'
      WHEN 'E/OP' THEN 'caetano-sn-zone-eop'
      WHEN 'STATION /R' THEN 'caetano-sn-zone-station-r'
      WHEN 'Of. Mecânica' THEN 'caetano-sn-zone-of-mecanica'
    END
    WHERE s.`unique_code` = `maintenance_assets`.`unique_code`
  ),
  `asset_type_id` = (
    SELECT at.`id`
    FROM `caetano_equipment_2026_seed` s
    JOIN `asset_types` at ON at.`company_id` = `maintenance_assets`.`company_id`
      AND at.`code` = s.`type_code`
    WHERE s.`unique_code` = `maintenance_assets`.`unique_code`
  ),
  `name` = (SELECT s.`name` FROM `caetano_equipment_2026_seed` s WHERE s.`unique_code` = `maintenance_assets`.`unique_code`),
  `asset_type` = (
    SELECT at.`name`
    FROM `caetano_equipment_2026_seed` s
    JOIN `asset_types` at ON at.`company_id` = `maintenance_assets`.`company_id`
      AND at.`code` = s.`type_code`
    WHERE s.`unique_code` = `maintenance_assets`.`unique_code`
  ),
  `serial_number` = (SELECT s.`serial_number` FROM `caetano_equipment_2026_seed` s WHERE s.`unique_code` = `maintenance_assets`.`unique_code`),
  `location` = (SELECT s.`location` FROM `caetano_equipment_2026_seed` s WHERE s.`unique_code` = `maintenance_assets`.`unique_code`),
  `description` = (
    SELECT CASE WHEN s.`observations` <> '' THEN 'Observation importée : ' || s.`observations`
      ELSE 'Équipement importé depuis le registre de maintenance 2026.' END
    FROM `caetano_equipment_2026_seed` s WHERE s.`unique_code` = `maintenance_assets`.`unique_code`
  ),
  `supplier_name` = (SELECT s.`supplier` FROM `caetano_equipment_2026_seed` s WHERE s.`unique_code` = `maintenance_assets`.`unique_code`),
  `attributes_json` = (
    SELECT json_object(
      'Code interne source', s.`internal_code`,
      'Capacité', s.`capacity`,
      'Unité de mesure', s.`unit`,
      'Opération planifiée', s.`operation`,
      'Périodicité source', s.`frequency_label`,
      'Observations source', s.`observations`
    ) FROM `caetano_equipment_2026_seed` s WHERE s.`unique_code` = `maintenance_assets`.`unique_code`
  ),
  `maintenance_plan` = (
    SELECT CASE WHEN s.`regulatory_required` = 1 THEN 'regulatory' ELSE 'preventive' END
    FROM `caetano_equipment_2026_seed` s WHERE s.`unique_code` = `maintenance_assets`.`unique_code`
  ),
  `last_maintenance` = (SELECT s.`last_date` FROM `caetano_equipment_2026_seed` s WHERE s.`unique_code` = `maintenance_assets`.`unique_code`),
  `next_maintenance` = (SELECT s.`next_date` FROM `caetano_equipment_2026_seed` s WHERE s.`unique_code` = `maintenance_assets`.`unique_code`),
  `status` = (SELECT s.`status` FROM `caetano_equipment_2026_seed` s WHERE s.`unique_code` = `maintenance_assets`.`unique_code`),
  `control_family` = (SELECT s.`control_family` FROM `caetano_equipment_2026_seed` s WHERE s.`unique_code` = `maintenance_assets`.`unique_code`),
  `control_frequency_months` = (
    SELECT CASE WHEN s.`trigger_type` = 'time' AND s.`interval_value` > 0 THEN s.`interval_value` ELSE 12 END
    FROM `caetano_equipment_2026_seed` s WHERE s.`unique_code` = `maintenance_assets`.`unique_code`
  ),
  `regulatory_required` = (SELECT s.`regulatory_required` FROM `caetano_equipment_2026_seed` s WHERE s.`unique_code` = `maintenance_assets`.`unique_code`),
  `auto_reschedule` = true,
  `reminder_days_before` = 30,
  `last_control_at` = (
    SELECT CASE WHEN s.`regulatory_required` = 1 AND s.`trigger_type` = 'time' THEN s.`last_date` ELSE '' END
    FROM `caetano_equipment_2026_seed` s WHERE s.`unique_code` = `maintenance_assets`.`unique_code`
  ),
  `next_control_at` = (
    SELECT CASE WHEN s.`regulatory_required` = 1 AND s.`trigger_type` = 'time' THEN s.`next_date` ELSE '' END
    FROM `caetano_equipment_2026_seed` s WHERE s.`unique_code` = `maintenance_assets`.`unique_code`
  )
WHERE `company_id` = (
  SELECT `id` FROM `companies` WHERE `external_key` = 'caetano-sn-public'
)
AND `unique_code` IN (SELECT `unique_code` FROM `caetano_equipment_2026_seed`);--> statement-breakpoint

UPDATE `asset_maintenance_plans`
SET
  `name` = (
    SELECT s.`operation` || ' · ' || s.`name`
    FROM `caetano_equipment_2026_seed` s
    JOIN `maintenance_assets` a ON a.`unique_code` = s.`unique_code`
    WHERE a.`id` = `asset_maintenance_plans`.`asset_id`
      AND s.`trigger_type` = `asset_maintenance_plans`.`trigger_type`
  ),
  `interval_value` = (
    SELECT s.`interval_value`
    FROM `caetano_equipment_2026_seed` s
    JOIN `maintenance_assets` a ON a.`unique_code` = s.`unique_code`
    WHERE a.`id` = `asset_maintenance_plans`.`asset_id`
      AND s.`trigger_type` = `asset_maintenance_plans`.`trigger_type`
  ),
  `interval_unit` = (
    SELECT s.`interval_unit`
    FROM `caetano_equipment_2026_seed` s
    JOIN `maintenance_assets` a ON a.`unique_code` = s.`unique_code`
    WHERE a.`id` = `asset_maintenance_plans`.`asset_id`
      AND s.`trigger_type` = `asset_maintenance_plans`.`trigger_type`
  ),
  `next_due_value` = (
    SELECT CASE WHEN s.`trigger_type` = 'runtime' THEN s.`interval_value` ELSE 0 END
    FROM `caetano_equipment_2026_seed` s
    JOIN `maintenance_assets` a ON a.`unique_code` = s.`unique_code`
    WHERE a.`id` = `asset_maintenance_plans`.`asset_id`
      AND s.`trigger_type` = `asset_maintenance_plans`.`trigger_type`
  ),
  `next_due_date` = (
    SELECT s.`next_date`
    FROM `caetano_equipment_2026_seed` s
    JOIN `maintenance_assets` a ON a.`unique_code` = s.`unique_code`
    WHERE a.`id` = `asset_maintenance_plans`.`asset_id`
      AND s.`trigger_type` = `asset_maintenance_plans`.`trigger_type`
  )
WHERE EXISTS (
  SELECT 1
  FROM `caetano_equipment_2026_seed` s
  JOIN `maintenance_assets` a ON a.`unique_code` = s.`unique_code`
  WHERE a.`id` = `asset_maintenance_plans`.`asset_id`
    AND a.`company_id` = (
      SELECT `id` FROM `companies` WHERE `external_key` = 'caetano-sn-public'
    )
    AND s.`trigger_type` = `asset_maintenance_plans`.`trigger_type`
);--> statement-breakpoint

INSERT INTO `asset_maintenance_plans` (
  `asset_id`, `name`, `trigger_type`, `interval_value`, `interval_unit`,
  `next_due_value`, `next_due_date`, `template_id`, `active`
)
SELECT a.`id`, s.`operation` || ' · ' || s.`name`, s.`trigger_type`,
  s.`interval_value`, s.`interval_unit`,
  CASE WHEN s.`trigger_type` = 'runtime' THEN s.`interval_value` ELSE 0 END,
  s.`next_date`,
  (
    SELECT l.`template_id` FROM `asset_type_template_links` l
    WHERE l.`asset_type_id` = a.`asset_type_id`
    ORDER BY l.`required` DESC, l.`id` LIMIT 1
  ),
  true
FROM `caetano_equipment_2026_seed` s
JOIN `maintenance_assets` a ON a.`unique_code` = s.`unique_code`
JOIN `companies` c ON c.`id` = a.`company_id` AND c.`external_key` = 'caetano-sn-public'
WHERE NOT EXISTS (
  SELECT 1 FROM `asset_maintenance_plans` p
  WHERE p.`asset_id` = a.`id` AND p.`trigger_type` = s.`trigger_type`
);--> statement-breakpoint

INSERT INTO `asset_maintenance_plans` (
  `asset_id`, `name`, `trigger_type`, `interval_value`, `interval_unit`,
  `next_due_date`, `template_id`, `active`
)
SELECT a.`id`, 'Vérification périodique · 5 ans', 'time', 60, 'months', '',
  (
    SELECT l.`template_id` FROM `asset_type_template_links` l
    WHERE l.`asset_type_id` = a.`asset_type_id`
    ORDER BY l.`required` DESC, l.`id` LIMIT 1
  ), true
FROM `maintenance_assets` a
JOIN `companies` c ON c.`id` = a.`company_id`
WHERE c.`external_key` = 'caetano-sn-public'
AND a.`unique_code` = 'CPM15'
AND NOT EXISTS (
  SELECT 1 FROM `asset_maintenance_plans` p
  WHERE p.`asset_id` = a.`id` AND p.`name` = 'Vérification périodique · 5 ans'
);--> statement-breakpoint

UPDATE `interventions`
SET `status` = 'cancelled'
WHERE `auto_scheduled` = true
AND `schedule_origin` = 'initial_setup'
AND `asset_id` IN (
  SELECT a.`id`
  FROM `maintenance_assets` a
  JOIN `caetano_equipment_2026_seed` s ON s.`unique_code` = a.`unique_code`
  JOIN `companies` c ON c.`id` = a.`company_id`
  WHERE c.`external_key` = 'caetano-sn-public'
)
AND `recurrence_key` <> (
  SELECT 'asset:' || a.`id` || ':' || substr(s.`next_date`, 1, 10)
  FROM `maintenance_assets` a
  JOIN `caetano_equipment_2026_seed` s ON s.`unique_code` = a.`unique_code`
  WHERE a.`id` = `interventions`.`asset_id`
);--> statement-breakpoint

UPDATE `asset_actions`
SET `status` = 'completed', `completed_at` = CURRENT_TIMESTAMP
WHERE `source_type` = 'regulatory_schedule'
AND `source_id` IN (
  SELECT `id` FROM `interventions` WHERE `status` = 'cancelled'
);--> statement-breakpoint

INSERT OR IGNORE INTO `interventions` (
  `company_id`, `client_id`, `site_id`, `asset_id`, `title`, `intervention_type`,
  `status`, `priority`, `scheduled_at`, `control_due_at`, `auto_scheduled`,
  `schedule_origin`, `recurrence_key`, `site`, `report`
)
SELECT a.`company_id`, a.`client_id`, a.`site_id`, a.`id`,
  s.`operation` || ' · ' || a.`name`, 'preventive_control', 'planned',
  CASE WHEN date(s.`next_date`) < date('now') THEN 'high' ELSE 'normal' END,
  s.`next_date` || 'T08:00:00.000Z', s.`next_date`, true, 'initial_setup',
  'asset:' || a.`id` || ':' || s.`next_date`,
  a.`location`, 'Intervention générée depuis le registre de maintenance Caetano 2026.'
FROM `caetano_equipment_2026_seed` s
JOIN `maintenance_assets` a ON a.`unique_code` = s.`unique_code`
JOIN `companies` c ON c.`id` = a.`company_id`
WHERE c.`external_key` = 'caetano-sn-public'
AND s.`regulatory_required` = 1
AND s.`trigger_type` = 'time'
AND s.`next_date` <> '';--> statement-breakpoint

INSERT INTO `asset_actions` (
  `asset_id`, `action_type`, `title`, `description`, `status`, `priority`,
  `due_date`, `source_type`, `source_id`
)
SELECT i.`asset_id`, 'inspection', 'Contrôle programmé',
  i.`title`, 'open', i.`priority`, substr(i.`control_due_at`, 1, 10),
  'regulatory_schedule', i.`id`
FROM `interventions` i
JOIN `maintenance_assets` a ON a.`id` = i.`asset_id`
JOIN `companies` c ON c.`id` = a.`company_id`
WHERE c.`external_key` = 'caetano-sn-public'
AND i.`auto_scheduled` = true
AND i.`status` = 'planned'
AND NOT EXISTS (
  SELECT 1 FROM `asset_actions` x
  WHERE x.`source_type` = 'regulatory_schedule' AND x.`source_id` = i.`id`
);--> statement-breakpoint

INSERT INTO `asset_actions` (
  `asset_id`, `action_type`, `title`, `description`, `status`, `priority`,
  `due_date`, `source_type`, `source_id`
)
SELECT a.`id`, 'corrective',
  CASE WHEN s.`status` = 'out_of_service'
    THEN 'Diagnostic et remise en service'
    ELSE 'Action corrective issue de l’inventaire' END,
  CASE WHEN s.`observations` <> '' THEN s.`observations`
    ELSE 'Équipement indiqué hors service dans le registre 2026.' END,
  'open', CASE WHEN s.`status` = 'out_of_service' THEN 'high' ELSE 'normal' END,
  date('now'), 'caetano_import_2026', s.`source_row`
FROM `caetano_equipment_2026_seed` s
JOIN `maintenance_assets` a ON a.`unique_code` = s.`unique_code`
JOIN `companies` c ON c.`id` = a.`company_id`
WHERE c.`external_key` = 'caetano-sn-public'
AND s.`status` IN ('attention','out_of_service')
AND NOT EXISTS (
  SELECT 1 FROM `asset_actions` x
  WHERE x.`asset_id` = a.`id`
    AND x.`source_type` = 'caetano_import_2026'
    AND x.`source_id` = s.`source_row`
);--> statement-breakpoint

INSERT INTO `audit_events` (
  `entity_type`, `entity_id`, `action`, `actor`, `metadata_json`
)
SELECT 'company', c.`id`, 'caetano_equipment_register_2026_imported',
  'system:migration',
  json_object(
    'source', 'Liste Équipements avec Entretien 2026.csv',
    'equipmentCount', 52,
    'sourceSiteCount', 11,
    'maintenancePlans', (SELECT count(*) FROM `caetano_equipment_2026_seed`)
  )
FROM `companies` c
WHERE c.`external_key` = 'caetano-sn-public';--> statement-breakpoint

DROP TABLE `caetano_equipment_2026_seed`;
