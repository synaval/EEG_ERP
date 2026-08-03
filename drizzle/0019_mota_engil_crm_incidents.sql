CREATE TABLE `hse_zones` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `site_id` integer NOT NULL REFERENCES `client_sites`(`id`),
  `parent_id` integer,
  `code` text NOT NULL,
  `name` text NOT NULL,
  `zone_type` text DEFAULT 'operational' NOT NULL,
  `status` text DEFAULT 'active' NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE UNIQUE INDEX `hse_zones_company_code_idx` ON `hse_zones` (`company_id`,`code`);
--> statement-breakpoint
CREATE TABLE `hse_activities` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `process_id` integer REFERENCES `management_processes`(`id`),
  `department_id` integer REFERENCES `company_departments`(`id`),
  `zone_id` integer REFERENCES `hse_zones`(`id`),
  `code` text NOT NULL,
  `name` text NOT NULL,
  `phase` text DEFAULT 'operations' NOT NULL,
  `description` text DEFAULT '' NOT NULL,
  `status` text DEFAULT 'active' NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE UNIQUE INDEX `hse_activities_company_code_idx` ON `hse_activities` (`company_id`,`code`);
--> statement-breakpoint
CREATE TABLE `critical_risks` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `site_id` integer REFERENCES `client_sites`(`id`),
  `zone_id` integer REFERENCES `hse_zones`(`id`),
  `activity_id` integer REFERENCES `hse_activities`(`id`),
  `code` text NOT NULL,
  `name` text NOT NULL,
  `fatal_hazard` text NOT NULL,
  `scenario` text NOT NULL,
  `maximum_consequence` text NOT NULL,
  `risk_owner` text NOT NULL,
  `threats_json` text DEFAULT '[]' NOT NULL,
  `consequences_json` text DEFAULT '[]' NOT NULL,
  `status` text DEFAULT 'active' NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE UNIQUE INDEX `critical_risks_company_code_idx` ON `critical_risks` (`company_id`,`code`);
--> statement-breakpoint
CREATE TABLE `critical_controls` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `risk_id` integer NOT NULL REFERENCES `critical_risks`(`id`),
  `asset_id` integer REFERENCES `maintenance_assets`(`id`),
  `code` text NOT NULL,
  `name` text NOT NULL,
  `control_class` text DEFAULT 'system' NOT NULL,
  `control_type` text DEFAULT 'preventive' NOT NULL,
  `objective` text NOT NULL,
  `performance_requirement` text NOT NULL,
  `owner` text NOT NULL,
  `verification_frequency` text NOT NULL,
  `support_activities` text DEFAULT '' NOT NULL,
  `health` text DEFAULT 'unknown' NOT NULL,
  `last_verified_at` text DEFAULT '' NOT NULL,
  `status` text DEFAULT 'active' NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE UNIQUE INDEX `critical_controls_company_code_idx` ON `critical_controls` (`company_id`,`code`);
--> statement-breakpoint
CREATE TABLE `critical_verifications` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `control_id` integer NOT NULL REFERENCES `critical_controls`(`id`),
  `site_id` integer REFERENCES `client_sites`(`id`),
  `zone_id` integer REFERENCES `hse_zones`(`id`),
  `asset_id` integer REFERENCES `maintenance_assets`(`id`),
  `verification_level` text NOT NULL,
  `result` text NOT NULL,
  `evidence` text NOT NULL,
  `verifier` text NOT NULL,
  `latitude` text DEFAULT '' NOT NULL,
  `longitude` text DEFAULT '' NOT NULL,
  `verified_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `incident_reports` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `report_number` text NOT NULL,
  `site_id` integer NOT NULL REFERENCES `client_sites`(`id`),
  `zone_id` integer REFERENCES `hse_zones`(`id`),
  `activity_id` integer REFERENCES `hse_activities`(`id`),
  `process_id` integer REFERENCES `management_processes`(`id`),
  `department_id` integer REFERENCES `company_departments`(`id`),
  `asset_id` integer REFERENCES `maintenance_assets`(`id`),
  `critical_risk_id` integer REFERENCES `critical_risks`(`id`),
  `title` text NOT NULL,
  `event_type` text DEFAULT 'incident' NOT NULL,
  `classification` text DEFAULT 'near_miss' NOT NULL,
  `severity` text DEFAULT 'high' NOT NULL,
  `occurred_at` text NOT NULL,
  `reported_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
  `reported_by` text NOT NULL,
  `persons_involved` text DEFAULT '' NOT NULL,
  `description` text NOT NULL,
  `immediate_actions` text DEFAULT '' NOT NULL,
  `immediate_causes` text DEFAULT '' NOT NULL,
  `root_causes` text DEFAULT '' NOT NULL,
  `lessons_learned` text DEFAULT '' NOT NULL,
  `investigation_method` text DEFAULT 'ICAM / 5 Pourquoi' NOT NULL,
  `investigator` text DEFAULT '' NOT NULL,
  `status` text DEFAULT 'investigation' NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE UNIQUE INDEX `incident_reports_company_number_idx` ON `incident_reports` (`company_id`,`report_number`);
--> statement-breakpoint
CREATE TABLE `incident_control_failures` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `incident_id` integer NOT NULL REFERENCES `incident_reports`(`id`),
  `control_id` integer NOT NULL REFERENCES `critical_controls`(`id`),
  `failure_status` text DEFAULT 'failed' NOT NULL,
  `failure_mode` text NOT NULL,
  `cause` text DEFAULT '' NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE UNIQUE INDEX `incident_control_failure_pair_idx` ON `incident_control_failures` (`incident_id`,`control_id`);
--> statement-breakpoint
CREATE TABLE `incident_actions` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `incident_id` integer NOT NULL REFERENCES `incident_reports`(`id`),
  `control_id` integer REFERENCES `critical_controls`(`id`),
  `title` text NOT NULL,
  `action_type` text DEFAULT 'corrective' NOT NULL,
  `owner` text NOT NULL,
  `due_date` text NOT NULL,
  `status` text DEFAULT 'open' NOT NULL,
  `effectiveness_review` text DEFAULT '' NOT NULL,
  `closed_at` text DEFAULT '' NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint

INSERT OR IGNORE INTO `companies` (`name`,`trade_name`,`category`,`industry`,`country`,`priority`,`status`,`recommended_offer`,`management_system_type`,`external_source`,`external_key`,`notes`)
VALUES ('Mota-Engil Sénégal','Mota-Engil','client','Construction, infrastructures et opérations minières','Sénégal','strategic','active','CRM Engine™ + GMAO + HSE intégré','QHSE intégré','crm-engine-seed','tenant:mota-engil-sn','Tenant pilote CRM — informations administratives à compléter par le client');
--> statement-breakpoint
INSERT OR IGNORE INTO `clients` (`company_id`,`name`,`company`,`job_title`,`status`,`external_source`,`external_key`)
SELECT id,'Point focal Mota-Engil','Mota-Engil Sénégal','Administration tenant','client','crm-engine-seed','mota-engil:contact:admin' FROM companies WHERE external_key='tenant:mota-engil-sn';
--> statement-breakpoint
INSERT OR IGNORE INTO `client_sites` (`company_id`,`name`,`site_code`,`site_type`,`country`,`timezone`,`status`,`external_key`,`notes`)
SELECT id,'Opérations Mota-Engil — Sénégal','ME-SN-OPS','operational','Sénégal','Africa/Dakar','active','mota-engil:site:ops','Site de référence CRM ; localisation précise à compléter' FROM companies WHERE external_key='tenant:mota-engil-sn';
--> statement-breakpoint

INSERT OR IGNORE INTO `company_departments` (`company_id`,`code`,`name`,`department_type`,`description`) SELECT id,'DIR','Direction','direction','Gouvernance, ressources et revue de performance' FROM companies WHERE external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `company_departments` (`company_id`,`code`,`name`,`department_type`,`description`) SELECT id,'QHSE','QHSE','support','Pilotage HSE, risques critiques, enquêtes et conformité' FROM companies WHERE external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `company_departments` (`company_id`,`code`,`name`,`department_type`,`description`) SELECT id,'OPS','Opérations minières','operations','Production, chargement, transport et terrassement' FROM companies WHERE external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `company_departments` (`company_id`,`code`,`name`,`department_type`,`description`) SELECT id,'MNT','Maintenance','support','Fiabilité des engins, équipements et outillages' FROM companies WHERE external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `company_departments` (`company_id`,`code`,`name`,`department_type`,`description`) SELECT id,'FOR','Forage & dynamitage','operations','Forage, explosifs, tir et contrôle post-tir' FROM companies WHERE external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `company_departments` (`company_id`,`code`,`name`,`department_type`,`description`) SELECT id,'LOG','Logistique & carburant','support','Stockage, levage, transport, trafic et ravitaillement' FROM companies WHERE external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `company_departments` (`company_id`,`code`,`name`,`department_type`,`description`) SELECT id,'GEO','Géotechnique & topographie','operations','Pentes, fosse, drainage et levés topographiques' FROM companies WHERE external_key='tenant:mota-engil-sn';
--> statement-breakpoint

INSERT OR IGNORE INTO `management_processes` (`company_id`,`department_id`,`code`,`name`,`process_type`,`purpose`,`risks`,`interactions`)
SELECT c.id,d.id,'PIL-QHSE','Piloter le système QHSE et le CRM','management','Prévenir les événements majeurs et assurer la performance des contrôles critiques','Risques critiques, conformité, incidents','Tous les processus opérationnels et supports' FROM companies c JOIN company_departments d ON d.company_id=c.id AND d.code='QHSE' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `management_processes` (`company_id`,`department_id`,`code`,`name`,`process_type`,`purpose`,`risks`,`interactions`)
SELECT c.id,d.id,'OPS-MINE','Exécuter les opérations minières','core','Réaliser les activités de production en maîtrisant les risques critiques','Collision, renversement, éboulement, poussières','Maintenance, forage, QHSE, logistique' FROM companies c JOIN company_departments d ON d.company_id=c.id AND d.code='OPS' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `management_processes` (`company_id`,`department_id`,`code`,`name`,`process_type`,`purpose`,`risks`,`interactions`)
SELECT c.id,d.id,'MNT-ASSET','Maintenir les actifs','support','Assurer disponibilité, intégrité et conformité des actifs','Énergie dangereuse, ligne de feu, défaillance équipement','Opérations, achats, QHSE' FROM companies c JOIN company_departments d ON d.company_id=c.id AND d.code='MNT' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `management_processes` (`company_id`,`department_id`,`code`,`name`,`process_type`,`purpose`,`risks`,`interactions`)
SELECT c.id,d.id,'FOR-BLAST','Forer et réaliser les tirs','core','Réaliser les opérations de forage et dynamitage en sécurité','Explosion, projections, ratés, foudre','Opérations, géotechnique, QHSE' FROM companies c JOIN company_departments d ON d.company_id=c.id AND d.code='FOR' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `management_processes` (`company_id`,`department_id`,`code`,`name`,`process_type`,`purpose`,`risks`,`interactions`)
SELECT c.id,d.id,'LOG-FLOW','Gérer les flux et le trafic','support','Organiser les flux, stocks, levages, déplacements et carburant','Collision, chute de charge, incendie','Opérations, maintenance, QHSE' FROM companies c JOIN company_departments d ON d.company_id=c.id AND d.code='LOG' WHERE c.external_key='tenant:mota-engil-sn';
--> statement-breakpoint

INSERT OR IGNORE INTO `hse_zones` (`company_id`,`site_id`,`code`,`name`,`zone_type`) SELECT c.id,s.id,'ZN-FOSSE','Fosse & voies de roulage','mining' FROM companies c JOIN client_sites s ON s.company_id=c.id WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `hse_zones` (`company_id`,`site_id`,`code`,`name`,`zone_type`) SELECT c.id,s.id,'ZN-ROM','ROM Pad & stocks','stockpile' FROM companies c JOIN client_sites s ON s.company_id=c.id WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `hse_zones` (`company_id`,`site_id`,`code`,`name`,`zone_type`) SELECT c.id,s.id,'ZN-ATELIER','Atelier maintenance','workshop' FROM companies c JOIN client_sites s ON s.company_id=c.id WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `hse_zones` (`company_id`,`site_id`,`code`,`name`,`zone_type`) SELECT c.id,s.id,'ZN-EXPLOSIFS','Magasin et zone de tir','restricted' FROM companies c JOIN client_sites s ON s.company_id=c.id WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `hse_zones` (`company_id`,`site_id`,`code`,`name`,`zone_type`) SELECT c.id,s.id,'ZN-CARB','Aire de ravitaillement','fuel' FROM companies c JOIN client_sites s ON s.company_id=c.id WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `hse_zones` (`company_id`,`site_id`,`code`,`name`,`zone_type`) SELECT c.id,s.id,'ZN-STOCK','Magasin & stockage','warehouse' FROM companies c JOIN client_sites s ON s.company_id=c.id WHERE c.external_key='tenant:mota-engil-sn';
--> statement-breakpoint

INSERT OR IGNORE INTO `hse_activities` (`company_id`,`process_id`,`department_id`,`zone_id`,`code`,`name`,`phase`) SELECT c.id,p.id,d.id,z.id,'ACT-TRAFFIC','Chargement, transport et manœuvres','production' FROM companies c JOIN management_processes p ON p.company_id=c.id AND p.code='OPS-MINE' JOIN company_departments d ON d.company_id=c.id AND d.code='OPS' JOIN hse_zones z ON z.company_id=c.id AND z.code='ZN-FOSSE' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `hse_activities` (`company_id`,`process_id`,`department_id`,`zone_id`,`code`,`name`,`phase`) SELECT c.id,p.id,d.id,z.id,'ACT-LINEBORING','Line boring et extraction d’axes','maintenance' FROM companies c JOIN management_processes p ON p.company_id=c.id AND p.code='MNT-ASSET' JOIN company_departments d ON d.company_id=c.id AND d.code='MNT' JOIN hse_zones z ON z.company_id=c.id AND z.code='ZN-ATELIER' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `hse_activities` (`company_id`,`process_id`,`department_id`,`zone_id`,`code`,`name`,`phase`) SELECT c.id,p.id,d.id,z.id,'ACT-ROM-WALK','Déplacement piéton au ROM Pad','production' FROM companies c JOIN management_processes p ON p.company_id=c.id AND p.code='OPS-MINE' JOIN company_departments d ON d.company_id=c.id AND d.code='OPS' JOIN hse_zones z ON z.company_id=c.id AND z.code='ZN-ROM' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `hse_activities` (`company_id`,`process_id`,`department_id`,`zone_id`,`code`,`name`,`phase`) SELECT c.id,p.id,d.id,z.id,'ACT-BLAST','Forage, chargement et tir','forage_dynamitage' FROM companies c JOIN management_processes p ON p.company_id=c.id AND p.code='FOR-BLAST' JOIN company_departments d ON d.company_id=c.id AND d.code='FOR' JOIN hse_zones z ON z.company_id=c.id AND z.code='ZN-EXPLOSIFS' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `hse_activities` (`company_id`,`process_id`,`department_id`,`zone_id`,`code`,`name`,`phase`) SELECT c.id,p.id,d.id,z.id,'ACT-FUEL','Ravitaillement des engins','fuel' FROM companies c JOIN management_processes p ON p.company_id=c.id AND p.code='LOG-FLOW' JOIN company_departments d ON d.company_id=c.id AND d.code='LOG' JOIN hse_zones z ON z.company_id=c.id AND z.code='ZN-CARB' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `hse_activities` (`company_id`,`process_id`,`department_id`,`zone_id`,`code`,`name`,`phase`) SELECT c.id,p.id,d.id,z.id,'ACT-STORAGE','Empilage et manutention des matériaux','installation' FROM companies c JOIN management_processes p ON p.company_id=c.id AND p.code='LOG-FLOW' JOIN company_departments d ON d.company_id=c.id AND d.code='LOG' JOIN hse_zones z ON z.company_id=c.id AND z.code='ZN-STOCK' WHERE c.external_key='tenant:mota-engil-sn';
--> statement-breakpoint

INSERT OR IGNORE INTO `asset_types` (`company_id`,`code`,`name`,`icon`,`description`) SELECT id,'HAUL-TRUCK','Camion minier','truck','Engin mobile lourd de transport' FROM companies WHERE external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `asset_types` (`company_id`,`code`,`name`,`icon`,`description`) SELECT id,'DOZER','Bulldozer','machine','Engin de terrassement et gestion de stocks' FROM companies WHERE external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `asset_types` (`company_id`,`code`,`name`,`icon`,`description`) SELECT id,'EXCAVATOR','Excavatrice','machine','Engin d’excavation et chargement' FROM companies WHERE external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `asset_types` (`company_id`,`code`,`name`,`icon`,`description`) SELECT id,'DRILL','Foreuse','machine','Équipement de forage' FROM companies WHERE external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `asset_types` (`company_id`,`code`,`name`,`icon`,`description`) SELECT id,'WORKSHOP-TOOL','Outillage atelier','tool','Outillage de maintenance et extraction' FROM companies WHERE external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `asset_types` (`company_id`,`code`,`name`,`icon`,`description`) SELECT id,'LIFTING','Appareil de levage','lifting','Engin ou accessoire soumis à contrôle' FROM companies WHERE external_key='tenant:mota-engil-sn';
--> statement-breakpoint

INSERT OR IGNORE INTO `maintenance_assets` (`client_id`,`company_id`,`site_id`,`asset_type_id`,`unique_code`,`name`,`asset_type`,`location`,`functional_location`,`criticality`,`status`,`control_family`,`regulatory_required`,`qr_token`,`description`)
SELECT cl.id,c.id,s.id,t.id,'MEBOT-9418','Camion minier MEBOT 9418','haul_truck','Fosse','ME-SN-OPS/ZN-FOSSE','critical','operational','mobile_equipment',1,'mebot-9418','Actif cité dans le rapport de collision du 20/06/2026' FROM companies c JOIN clients cl ON cl.company_id=c.id JOIN client_sites s ON s.company_id=c.id JOIN asset_types t ON t.company_id=c.id AND t.code='HAUL-TRUCK' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `maintenance_assets` (`client_id`,`company_id`,`site_id`,`asset_type_id`,`unique_code`,`name`,`asset_type`,`location`,`functional_location`,`criticality`,`status`,`control_family`,`regulatory_required`,`qr_token`,`description`)
SELECT cl.id,c.id,s.id,t.id,'MEBOT-9412','Camion minier MEBOT 9412','haul_truck','Fosse','ME-SN-OPS/ZN-FOSSE','critical','operational','mobile_equipment',1,'mebot-9412','Actif cité dans le rapport de collision du 20/06/2026' FROM companies c JOIN clients cl ON cl.company_id=c.id JOIN client_sites s ON s.company_id=c.id JOIN asset_types t ON t.company_id=c.id AND t.code='HAUL-TRUCK' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `maintenance_assets` (`client_id`,`company_id`,`site_id`,`asset_type_id`,`unique_code`,`name`,`asset_type`,`location`,`functional_location`,`criticality`,`status`,`control_family`,`regulatory_required`,`qr_token`,`description`)
SELECT cl.id,c.id,s.id,t.id,'ME-DOZER-REF','Bulldozer — référence ROM Pad','dozer','ROM Pad','ME-SN-OPS/ZN-ROM','critical','operational','mobile_equipment',1,'me-dozer-rom-ref','Identifiant technique définitif à confirmer par le tenant' FROM companies c JOIN clients cl ON cl.company_id=c.id JOIN client_sites s ON s.company_id=c.id JOIN asset_types t ON t.company_id=c.id AND t.code='DOZER' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `maintenance_assets` (`client_id`,`company_id`,`site_id`,`asset_type_id`,`unique_code`,`name`,`asset_type`,`location`,`functional_location`,`criticality`,`status`,`control_family`,`regulatory_required`,`qr_token`,`description`)
SELECT cl.id,c.id,s.id,t.id,'ME-LB-EXTRACT-REF','Extracteur mécanisé line boring','workshop_tool','Atelier','ME-SN-OPS/ZN-ATELIER','critical','planned','workshop_tooling',0,'me-lineboring-extractor-ref','Contrôle technique requis ; caractéristiques à valider avant mise en service' FROM companies c JOIN clients cl ON cl.company_id=c.id JOIN client_sites s ON s.company_id=c.id JOIN asset_types t ON t.company_id=c.id AND t.code='WORKSHOP-TOOL' WHERE c.external_key='tenant:mota-engil-sn';
--> statement-breakpoint

INSERT OR IGNORE INTO `critical_risks` (`company_id`,`site_id`,`zone_id`,`activity_id`,`code`,`name`,`fatal_hazard`,`scenario`,`maximum_consequence`,`risk_owner`,`threats_json`,`consequences_json`)
SELECT c.id,s.id,z.id,a.id,'MUE-MOB-01','Interaction entre équipements mobiles','Collision / écrasement','Collision pendant une manœuvre ou une circulation en fosse','Décès multiples, blessures graves et dommages majeurs','Chef de fosse','["Manœuvre sans communication positive","Distance d’exclusion non respectée","Zone temporaire non approuvée"]','["Collision","Écrasement","Perte de contrôle"]' FROM companies c JOIN client_sites s ON s.company_id=c.id JOIN hse_zones z ON z.company_id=c.id AND z.code='ZN-FOSSE' JOIN hse_activities a ON a.company_id=c.id AND a.code='ACT-TRAFFIC' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `critical_risks` (`company_id`,`site_id`,`zone_id`,`activity_id`,`code`,`name`,`fatal_hazard`,`scenario`,`maximum_consequence`,`risk_owner`,`threats_json`,`consequences_json`)
SELECT c.id,s.id,z.id,a.id,'MUE-ENE-01','Libération d’énergie stockée / ligne de feu','Énergie mécanique incontrôlée','Libération soudaine d’un composant bloqué pendant une intervention','Décès, amputation ou blessure grave','Chef de maintenance','["Énergie non identifiée","Outil inadapté","Positionnement dans la ligne de feu"]','["Impact violent","Amputation","Écrasement"]' FROM companies c JOIN client_sites s ON s.company_id=c.id JOIN hse_zones z ON z.company_id=c.id AND z.code='ZN-ATELIER' JOIN hse_activities a ON a.company_id=c.id AND a.code='ACT-LINEBORING' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `critical_risks` (`company_id`,`site_id`,`zone_id`,`activity_id`,`code`,`name`,`fatal_hazard`,`scenario`,`maximum_consequence`,`risk_owner`,`threats_json`,`consequences_json`)
SELECT c.id,s.id,z.id,a.id,'MUE-PED-01','Interaction piéton-engin en zone minière','Collision / chute / écrasement','Déplacement piéton sur un itinéraire non autorisé en zone active','Décès ou blessure grave','Chef de fosse','["Itinéraire non balisé","Transport indisponible","Supervision insuffisante"]','["Collision piéton-engin","Chute","Retard de secours"]' FROM companies c JOIN client_sites s ON s.company_id=c.id JOIN hse_zones z ON z.company_id=c.id AND z.code='ZN-ROM' JOIN hse_activities a ON a.company_id=c.id AND a.code='ACT-ROM-WALK' WHERE c.external_key='tenant:mota-engil-sn';
--> statement-breakpoint

INSERT OR IGNORE INTO `critical_controls` (`company_id`,`risk_id`,`code`,`name`,`control_class`,`control_type`,`objective`,`performance_requirement`,`owner`,`verification_frequency`,`support_activities`,`health`)
SELECT c.id,r.id,'CC-MOB-01','Communication positive avant manœuvre','action','preventive','Éviter les mouvements contradictoires','Toute manœuvre est annoncée par radio et confirmée par accusé de réception avant mouvement','Superviseur circulation','Avant chaque manœuvre','Plan de gestion du trafic ; formation radio','red' FROM companies c JOIN critical_risks r ON r.company_id=c.id AND r.code='MUE-MOB-01' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `critical_controls` (`company_id`,`risk_id`,`code`,`name`,`control_class`,`control_type`,`objective`,`performance_requirement`,`owner`,`verification_frequency`,`support_activities`,`health`)
SELECT c.id,r.id,'CC-MOB-02','Distance minimale d’exclusion','system','preventive','Éviter la collision pendant les manœuvres','Distance minimale de 20 m entre engins en interaction, vérifiée avant chaque manœuvre','Chef de fosse','Avant chaque manœuvre','Signalisation ; plan de circulation','red' FROM companies c JOIN critical_risks r ON r.company_id=c.id AND r.code='MUE-MOB-01' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `critical_controls` (`company_id`,`risk_id`,`code`,`name`,`control_class`,`control_type`,`objective`,`performance_requirement`,`owner`,`verification_frequency`,`support_activities`,`health`)
SELECT c.id,r.id,'CC-MOB-03','Zone temporaire évaluée et approuvée','system','preventive','Garantir une aire de stationnement sûre','Toute zone temporaire est évaluée, matérialisée et approuvée par le superviseur avant utilisation','Superviseur circulation','À chaque création ou modification','Plan de trafic ; inspection zone','amber' FROM companies c JOIN critical_risks r ON r.company_id=c.id AND r.code='MUE-MOB-01' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `critical_controls` (`company_id`,`risk_id`,`asset_id`,`code`,`name`,`control_class`,`control_type`,`objective`,`performance_requirement`,`owner`,`verification_frequency`,`support_activities`,`health`)
SELECT c.id,r.id,a.id,'CC-ENE-01','Extraction mécanisée à force contrôlée','object','preventive','Éviter la libération incontrôlée de l’axe','Un extracteur dédié et dimensionné est utilisé pour toute extraction d’axe bloqué ; aucun choc manuel','Responsable atelier','Avant chaque extraction','Maintenance et disponibilité de l’extracteur','red' FROM companies c JOIN critical_risks r ON r.company_id=c.id AND r.code='MUE-ENE-01' JOIN maintenance_assets a ON a.company_id=c.id AND a.unique_code='ME-LB-EXTRACT-REF' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `critical_controls` (`company_id`,`risk_id`,`code`,`name`,`control_class`,`control_type`,`objective`,`performance_requirement`,`owner`,`verification_frequency`,`support_activities`,`health`)
SELECT c.id,r.id,'CC-ENE-02','Positionnement hors ligne de feu','action','preventive','Éviter l’exposition à la trajectoire potentielle','Aucune partie du corps ne se trouve dans la trajectoire de libération ; position confirmée au Take Five','Superviseur maintenance','Avant et pendant la tâche','JHA ; formation énergie stockée','red' FROM companies c JOIN critical_risks r ON r.company_id=c.id AND r.code='MUE-ENE-01' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `critical_controls` (`company_id`,`risk_id`,`code`,`name`,`control_class`,`control_type`,`objective`,`performance_requirement`,`owner`,`verification_frequency`,`support_activities`,`health`)
SELECT c.id,r.id,'CC-PED-01','Itinéraire piéton autorisé et balisé','object','preventive','Séparer physiquement piétons et engins','Tout déplacement utilise un itinéraire balisé, inspecté et séparé des voies engins','Superviseur opérations','Avant chaque déplacement','Plan de circulation ; maintenance balisage','red' FROM companies c JOIN critical_risks r ON r.company_id=c.id AND r.code='MUE-PED-01' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `critical_controls` (`company_id`,`risk_id`,`code`,`name`,`control_class`,`control_type`,`objective`,`performance_requirement`,`owner`,`verification_frequency`,`support_activities`,`health`)
SELECT c.id,r.id,'CC-PED-02','Transport organisé des opérateurs','system','preventive','Supprimer le déplacement piéton en zone active','Un véhicule est disponible et utilisé pour toute relève ou déplacement opérationnel au ROM Pad','Responsable logistique','À chaque relève','Planning transport ; disponibilité véhicule','amber' FROM companies c JOIN critical_risks r ON r.company_id=c.id AND r.code='MUE-PED-01' WHERE c.external_key='tenant:mota-engil-sn';
--> statement-breakpoint

INSERT OR IGNORE INTO `incident_reports` (`company_id`,`report_number`,`site_id`,`zone_id`,`activity_id`,`process_id`,`department_id`,`asset_id`,`critical_risk_id`,`title`,`event_type`,`classification`,`severity`,`occurred_at`,`reported_by`,`persons_involved`,`description`,`immediate_actions`,`immediate_causes`,`root_causes`,`lessons_learned`,`investigation_method`,`investigator`,`status`)
SELECT c.id,'ME-INC-2026-001',s.id,z.id,a.id,p.id,d.id,e.id,r.id,'Collision entre les camions MEBOT 9418 et MEBOT 9412','incident','property_damage','high','2026-06-20T00:00:00Z','Équipe QHSE','Conducteurs des MEBOT 9418 et 9412','Collision lors d’une manœuvre de stationnement temporaire dans la fosse. Dégâts matériels uniquement, aucun blessé.','Suspension des aires temporaires ; retrait des équipements ; Toolbox Talk','Manœuvre sans communication positive ; absence de confirmation des mouvements ; distance d’exclusion non respectée','Supervision insuffisante et aire temporaire non formellement approuvée','Les contrôles critiques de trafic doivent être vérifiés avant chaque manœuvre et reliés au registre CRM.','ICAM / 5 Pourquoi','Équipe d’enquête Mota-Engil','actions_open' FROM companies c JOIN client_sites s ON s.company_id=c.id JOIN hse_zones z ON z.company_id=c.id AND z.code='ZN-FOSSE' JOIN hse_activities a ON a.company_id=c.id AND a.code='ACT-TRAFFIC' JOIN management_processes p ON p.company_id=c.id AND p.code='OPS-MINE' JOIN company_departments d ON d.company_id=c.id AND d.code='OPS' JOIN maintenance_assets e ON e.company_id=c.id AND e.unique_code='MEBOT-9418' JOIN critical_risks r ON r.company_id=c.id AND r.code='MUE-MOB-01' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `incident_reports` (`company_id`,`report_number`,`site_id`,`zone_id`,`activity_id`,`process_id`,`department_id`,`asset_id`,`critical_risk_id`,`title`,`event_type`,`classification`,`severity`,`occurred_at`,`reported_by`,`persons_involved`,`description`,`immediate_actions`,`immediate_causes`,`root_causes`,`lessons_learned`,`investigation_method`,`investigator`,`status`)
SELECT c.id,'ME-INC-2026-002',s.id,z.id,a.id,p.id,d.id,e.id,r.id,'Amputation partielle de l’auriculaire — Line Boring','accident','lti','critical','2026-05-01T00:00:00Z','Équipe QHSE','Aide-soudeur','Lors de l’extraction manuelle d’un axe bloqué, l’axe s’est libéré de manière incontrôlée et a entraîné une amputation partielle de l’auriculaire gauche.','Arrêt de la tâche ; prise en charge médicale ; sécurisation de la zone','Extraction manuelle ; outil inadapté ; exposition à la ligne de feu','Absence de solution mécanisée et analyse insuffisante de l’énergie stockée','Les tâches d’extraction nécessitent un outil dédié, une dissipation d’énergie et un positionnement vérifié hors ligne de feu.','ICAM','Équipe d’enquête Mota-Engil','actions_open' FROM companies c JOIN client_sites s ON s.company_id=c.id JOIN hse_zones z ON z.company_id=c.id AND z.code='ZN-ATELIER' JOIN hse_activities a ON a.company_id=c.id AND a.code='ACT-LINEBORING' JOIN management_processes p ON p.company_id=c.id AND p.code='MNT-ASSET' JOIN company_departments d ON d.company_id=c.id AND d.code='MNT' JOIN maintenance_assets e ON e.company_id=c.id AND e.unique_code='ME-LB-EXTRACT-REF' JOIN critical_risks r ON r.company_id=c.id AND r.code='MUE-ENE-01' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `incident_reports` (`company_id`,`report_number`,`site_id`,`zone_id`,`activity_id`,`process_id`,`department_id`,`asset_id`,`critical_risk_id`,`title`,`event_type`,`classification`,`severity`,`occurred_at`,`reported_by`,`persons_involved`,`description`,`immediate_actions`,`immediate_causes`,`root_causes`,`lessons_learned`,`investigation_method`,`investigator`,`status`)
SELECT c.id,'ME-INC-2026-003',s.id,z.id,a.id,p.id,d.id,e.id,r.id,'Chute d’un opérateur sur le ROM Pad','accident','mtc','high','2026-05-10T00:00:00Z','Équipe QHSE','Opérateur bulldozer','Un opérateur de bulldozer a chuté en descendant un stock de matériaux par un itinéraire non autorisé, avec lacération de la paume droite.','Premiers soins ; balisage de l’accès ; rappel des itinéraires autorisés','Utilisation d’un itinéraire non autorisé et perception insuffisante du risque','Absence de transport organisé et supervision insuffisante des déplacements','Les déplacements piétons en zone active doivent être supprimés ou physiquement séparés des engins.','5 Pourquoi + analyse vidéo','Équipe d’enquête Mota-Engil','actions_open' FROM companies c JOIN client_sites s ON s.company_id=c.id JOIN hse_zones z ON z.company_id=c.id AND z.code='ZN-ROM' JOIN hse_activities a ON a.company_id=c.id AND a.code='ACT-ROM-WALK' JOIN management_processes p ON p.company_id=c.id AND p.code='OPS-MINE' JOIN company_departments d ON d.company_id=c.id AND d.code='OPS' JOIN maintenance_assets e ON e.company_id=c.id AND e.unique_code='ME-DOZER-REF' JOIN critical_risks r ON r.company_id=c.id AND r.code='MUE-PED-01' WHERE c.external_key='tenant:mota-engil-sn';
--> statement-breakpoint

INSERT OR IGNORE INTO `incident_control_failures` (`company_id`,`incident_id`,`control_id`,`failure_mode`,`cause`) SELECT c.id,i.id,cc.id,'Communication positive non réalisée','Mouvement engagé sans confirmation radio' FROM companies c JOIN incident_reports i ON i.company_id=c.id AND i.report_number='ME-INC-2026-001' JOIN critical_controls cc ON cc.company_id=c.id AND cc.code='CC-MOB-01' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `incident_control_failures` (`company_id`,`incident_id`,`control_id`,`failure_mode`,`cause`) SELECT c.id,i.id,cc.id,'Distance minimale non respectée','Aucune confirmation des 20 m avant la manœuvre' FROM companies c JOIN incident_reports i ON i.company_id=c.id AND i.report_number='ME-INC-2026-001' JOIN critical_controls cc ON cc.company_id=c.id AND cc.code='CC-MOB-02' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `incident_control_failures` (`company_id`,`incident_id`,`control_id`,`failure_mode`,`cause`) SELECT c.id,i.id,cc.id,'Contrôle technique indisponible','Extraction manuelle réalisée sans extracteur dédié' FROM companies c JOIN incident_reports i ON i.company_id=c.id AND i.report_number='ME-INC-2026-002' JOIN critical_controls cc ON cc.company_id=c.id AND cc.code='CC-ENE-01' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `incident_control_failures` (`company_id`,`incident_id`,`control_id`,`failure_mode`,`cause`) SELECT c.id,i.id,cc.id,'Exposition à la ligne de feu','Position des mains dans la trajectoire de libération' FROM companies c JOIN incident_reports i ON i.company_id=c.id AND i.report_number='ME-INC-2026-002' JOIN critical_controls cc ON cc.company_id=c.id AND cc.code='CC-ENE-02' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `incident_control_failures` (`company_id`,`incident_id`,`control_id`,`failure_mode`,`cause`) SELECT c.id,i.id,cc.id,'Itinéraire autorisé non utilisé','Accès alternatif non balisé emprunté par l’opérateur' FROM companies c JOIN incident_reports i ON i.company_id=c.id AND i.report_number='ME-INC-2026-003' JOIN critical_controls cc ON cc.company_id=c.id AND cc.code='CC-PED-01' WHERE c.external_key='tenant:mota-engil-sn';
INSERT OR IGNORE INTO `incident_control_failures` (`company_id`,`incident_id`,`control_id`,`failure_mode`,`cause`) SELECT c.id,i.id,cc.id,'Transport opérateur indisponible','Absence de véhicule pour la relève' FROM companies c JOIN incident_reports i ON i.company_id=c.id AND i.report_number='ME-INC-2026-003' JOIN critical_controls cc ON cc.company_id=c.id AND cc.code='CC-PED-02' WHERE c.external_key='tenant:mota-engil-sn';
--> statement-breakpoint

INSERT INTO `incident_actions` (`company_id`,`incident_id`,`control_id`,`title`,`action_type`,`owner`,`due_date`,`status`) SELECT c.id,i.id,cc.id,'Formaliser la communication positive et l’accusé de réception avant manœuvre','control_restoration','Superviseur circulation','2026-08-15','open' FROM companies c JOIN incident_reports i ON i.company_id=c.id AND i.report_number='ME-INC-2026-001' JOIN critical_controls cc ON cc.company_id=c.id AND cc.code='CC-MOB-01' WHERE c.external_key='tenant:mota-engil-sn';
INSERT INTO `incident_actions` (`company_id`,`incident_id`,`control_id`,`title`,`action_type`,`owner`,`due_date`,`status`) SELECT c.id,i.id,cc.id,'Mettre en service un extracteur mécanisé validé','control_restoration','Responsable atelier','2026-08-10','open' FROM companies c JOIN incident_reports i ON i.company_id=c.id AND i.report_number='ME-INC-2026-002' JOIN critical_controls cc ON cc.company_id=c.id AND cc.code='CC-ENE-01' WHERE c.external_key='tenant:mota-engil-sn';
INSERT INTO `incident_actions` (`company_id`,`incident_id`,`control_id`,`title`,`action_type`,`owner`,`due_date`,`status`) SELECT c.id,i.id,cc.id,'Rétablir un transport systématique pour les relèves au ROM Pad','control_restoration','Responsable logistique','2026-08-12','open' FROM companies c JOIN incident_reports i ON i.company_id=c.id AND i.report_number='ME-INC-2026-003' JOIN critical_controls cc ON cc.company_id=c.id AND cc.code='CC-PED-02' WHERE c.external_key='tenant:mota-engil-sn';
