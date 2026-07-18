CREATE TABLE `client_sites` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`company_id` integer NOT NULL,
	`primary_contact_id` integer,
	`name` text NOT NULL,
	`address` text DEFAULT '' NOT NULL,
	`city` text DEFAULT '' NOT NULL,
	`country` text DEFAULT 'Sénégal' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`external_key` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`primary_contact_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `client_sites_external_key_unique` ON `client_sites` (`external_key`);--> statement-breakpoint
CREATE TABLE `companies` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`tier` text DEFAULT '' NOT NULL,
	`category` text DEFAULT '' NOT NULL,
	`industry` text DEFAULT '' NOT NULL,
	`website` text DEFAULT '' NOT NULL,
	`address` text DEFAULT '' NOT NULL,
	`country` text DEFAULT 'Sénégal' NOT NULL,
	`priority` text DEFAULT 'normal' NOT NULL,
	`status` text DEFAULT 'prospect' NOT NULL,
	`recommended_offer` text DEFAULT '' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`external_source` text DEFAULT '' NOT NULL,
	`external_key` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `companies_name_unique` ON `companies` (`name`);--> statement-breakpoint
CREATE UNIQUE INDEX `companies_external_key_unique` ON `companies` (`external_key`);--> statement-breakpoint
CREATE TABLE `intervention_documents` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`intervention_id` integer NOT NULL,
	`document_id` integer NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`intervention_id`) REFERENCES `interventions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`document_id`) REFERENCES `documents`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `clients` ADD `company_id` integer REFERENCES companies(id);--> statement-breakpoint
ALTER TABLE `clients` ADD `job_title` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `clients` ADD `secondary_email` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `clients` ADD `external_source` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `clients` ADD `external_key` text;--> statement-breakpoint
CREATE UNIQUE INDEX `clients_external_key_unique` ON `clients` (`external_key`);--> statement-breakpoint
ALTER TABLE `documents` ADD `company_id` integer REFERENCES companies(id);--> statement-breakpoint
ALTER TABLE `interventions` ADD `company_id` integer REFERENCES companies(id);--> statement-breakpoint
ALTER TABLE `interventions` ADD `site_id` integer REFERENCES client_sites(id);--> statement-breakpoint
ALTER TABLE `projects` ADD `company_id` integer REFERENCES companies(id);
--> statement-breakpoint
-- Rattachement des données historiques EEG aux nouveaux comptes entreprise.
INSERT INTO `companies` (`name`,`status`,`country`,`external_source`,`external_key`) SELECT `company`,'client','Sénégal','EEG historique','legacy-' || lower(hex(`company`)) FROM `clients` WHERE trim(`company`) <> '' GROUP BY `company` ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `clients` SET `company_id` = (SELECT `id` FROM `companies` WHERE `companies`.`name` = `clients`.`company` LIMIT 1) WHERE `company_id` IS NULL AND trim(`company`) <> '';
--> statement-breakpoint
UPDATE `documents` SET `company_id` = (SELECT `company_id` FROM `clients` WHERE `clients`.`id` = `documents`.`client_id`) WHERE `company_id` IS NULL;
--> statement-breakpoint
UPDATE `projects` SET `company_id` = (SELECT `company_id` FROM `clients` WHERE `clients`.`id` = `projects`.`client_id`) WHERE `company_id` IS NULL;
--> statement-breakpoint
UPDATE `interventions` SET `company_id` = (SELECT `company_id` FROM `clients` WHERE `clients`.`id` = `interventions`.`client_id`) WHERE `company_id` IS NULL;
--> statement-breakpoint
-- Import idempotent de la campagne Guinée : comptes classés comme prospects.
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Winning Consortium Simandou (WCS)','TIER 1','Mégaprojet minier','Mines / Fer','www.wcsglobal.com','Camayenne corniche sud, Commune de Dixinn, BP 4357 Conakry','Guinée','critical','prospect','Due Diligence ESG + Sécurité Simandou + Formation locale | Due Diligence ESG + Sécurité Simandou','Consortium sino-singapourien. Blocs 1-2 Simandou. 1,8 Mds tonnes fer. | Président du consortium. Contact stratégique.','Nordik Guinée 2026','nordik-guinee-2026-company-65ec1f74c3da') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-65ec1f74c3da',`external_source`='Nordik Guinée 2026' WHERE `name`='Winning Consortium Simandou (WCS)' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Ismaël Diakité','Winning Consortium Simandou (WCS)','Senior Representative','info@winningafrica.net','presse@compagniedutransguineen.com','+224 623 91 00 10','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-001' FROM `companies` WHERE `name`='Winning Consortium Simandou (WCS)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Sun Xiushun','Winning Consortium Simandou (WCS)','Président','info@winningafrica.net','','+224 613 55 55 55','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-002' FROM `companies` WHERE `name`='Winning Consortium Simandou (WCS)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Winning Consortium Simandou (WCS) · Site principal','Camayenne corniche sud, Commune de Dixinn, BP 4357 Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-e2239f5f7a8c' FROM `companies` c WHERE c.`name`='Winning Consortium Simandou (WCS)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Rio Tinto Simfer','TIER 1','Mégaprojet minier','Mines / Fer','simfer-sa.com','Tours Cocotiers, Coléah Route du Niger, Matam, BP 848 Conakry','Guinée','critical','prospect','Offre ESG complète + Bilan carbone + Formation SST | Offre ESG complète','DG Simfer. Coentreprise Rio Tinto/Chinalco/État. Blocs 3-4. | Porte d''entrée médias/communication.','Nordik Guinée 2026','nordik-guinee-2026-company-cde6613d9ffc') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-cde6613d9ffc',`external_source`='Nordik Guinée 2026' WHERE `name`='Rio Tinto Simfer' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Chris Aitchison','Rio Tinto Simfer','Directeur Général Simfer','simandou.df@riotinto.com','Djontan.Diarra@riotinto.com','+224 458 615','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-003' FROM `companies` WHERE `name`='Rio Tinto Simfer' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Abdourahama Diallo','Rio Tinto Simfer','Contact médias','Abdourahama.Diallo@riotinto.com','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-004' FROM `companies` WHERE `name`='Rio Tinto Simfer' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Rio Tinto Simfer · Site principal','Tours Cocotiers, Coléah Route du Niger, Matam, BP 848 Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-fc11601f9237' FROM `companies` c WHERE c.`name`='Rio Tinto Simfer' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Compagnie des Bauxites de Guinée (CBG)','TIER 1','Mégaprojet minier','Mines / Bauxite','www.cbg-guinee.com','Kamsar (BP 100) / Bureau Conakry: Immeuble Serhou Guirassy, Quartier Minière, Dixinn, BP 523','Guinée','critical','prospect','Offre ESG avancée (déjà certifié ISO 14001/9001/45001) | Offre ESG avancée','DG CBG. 15M+ tonnes/an. 49% État / 51% Halco Mining. Récompensé MIGA 2024. | Contact relations gouvernementales.','Nordik Guinée 2026','nordik-guinee-2026-company-ad7d3de1fd0e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-ad7d3de1fd0e',`external_source`='Nordik Guinée 2026' WHERE `name`='Compagnie des Bauxites de Guinée (CBG)' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Karifa Condé','Compagnie des Bauxites de Guinée (CBG)','Directeur Général','info@cbg-guinee.com','','+224 629 006 098','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-005' FROM `companies` WHERE `name`='Compagnie des Bauxites de Guinée (CBG)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Fanta Konaté','Compagnie des Bauxites de Guinée (CBG)','Cheffe bureau liaison Conakry','info@cbg-guinee.com','','+224 304 211 91','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-006' FROM `companies` WHERE `name`='Compagnie des Bauxites de Guinée (CBG)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Compagnie des Bauxites de Guinée (CBG) · Site 1','Kamsar (BP 100) / Bureau Conakry: Immeuble Serhou Guirassy, Quartier Minière, Dixinn, BP 523','Conakry','Guinée','active','nordik-guinee-2026-site-650b2453325a' FROM `companies` c WHERE c.`name`='Compagnie des Bauxites de Guinée (CBG)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Compagnie des Bauxites de Guinée (CBG) · Site 2','Immeuble Serhou Guirassy, Quartier Minière, Dixinn, BP 523 Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-bc062cc589ac' FROM `companies` c WHERE c.`name`='Compagnie des Bauxites de Guinée (CBG)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Emirates Global Aluminium (EGA) / GAC','TIER 1','Mégaprojet minier','Mines / Bauxite','www.ega.ae','Siège Abu Dhabi / Filiale Kamsar, Boké','Guinée','critical','prospect','Offre ESG corrective + Renégociation sociale | Offre ESG corrective + Transition légale','GAC : concession révoquée 2025. Opportunité transition. | Nouvelle entité publique. 10M tonnes visées 2026.','Nordik Guinée 2026','nordik-guinee-2026-company-988c23d1e98f') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-988c23d1e98f',`external_source`='Nordik Guinée 2026' WHERE `name`='Emirates Global Aluminium (EGA) / GAC' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Abdulla Kalban','Emirates Global Aluminium (EGA) / GAC','Président-DG EGA','csr@ega.ae','','+971 4 884 6666','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-007' FROM `companies` WHERE `name`='Emirates Global Aluminium (EGA) / GAC' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Patrice L''Huillier','Emirates Global Aluminium (EGA) / GAC','DG Nimba Mining (ex-GAC)','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-008' FROM `companies` WHERE `name`='Emirates Global Aluminium (EGA) / GAC' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Emirates Global Aluminium (EGA) / GAC · Site 1','Siège Abu Dhabi / Filiale Kamsar, Boké','Conakry','Guinée','active','nordik-guinee-2026-site-f012c6573a25' FROM `companies` c WHERE c.`name`='Emirates Global Aluminium (EGA) / GAC' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Emirates Global Aluminium (EGA) / GAC · Site 2','Kamsar, Boké','Conakry','Guinée','active','nordik-guinee-2026-site-b78c9c1d050d' FROM `companies` c WHERE c.`name`='Emirates Global Aluminium (EGA) / GAC' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Rusal Guinée / Friguia','TIER 1','Mégaprojet minier','Mines / Alumine','','Fria (raffinerie d''alumine)','Guinée','medium','prospect','Offre sécurité et maintenance (si opportunité légale)','Entreprise russe sous sanctions. Approche prudente.','Nordik Guinée 2026','nordik-guinee-2026-company-31b137607fd8') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-31b137607fd8',`external_source`='Nordik Guinée 2026' WHERE `name`='Rusal Guinée / Friguia' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Pavel Vassiliev','Rusal Guinée / Friguia','Directeur Général Rusal Guinée','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-009' FROM `companies` WHERE `name`='Rusal Guinée / Friguia' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Rusal Guinée / Friguia · Site principal','Fria (raffinerie d''alumine)','Conakry','Guinée','active','nordik-guinee-2026-site-d8f113f6ec26' FROM `companies` c WHERE c.`name`='Rusal Guinée / Friguia' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('SOGEAC (Aéroport de Conakry)','TIER 2','Infrastructure','Transport / Aéroport','aeroportahmedsekoutoure.com','Aéroport Ahmed Sékou Touré, G''Bessia, Conakry','Guinée','high','prospect','Offre Sécurité & Maintenance + Formation agents | Offre Sécurité & Maintenance','Capital: État 34%, ADP 33%, Africa50 33%. Terminal 1M€. | Nouvelle direction nommée août 2025.','Nordik Guinée 2026','nordik-guinee-2026-company-b888792e59f5') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-b888792e59f5',`external_source`='Nordik Guinée 2026' WHERE `name`='SOGEAC (Aéroport de Conakry)' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Namory Camara','SOGEAC (Aéroport de Conakry)','DG SOGEAC / PCA FER','','','+224 656 99 60 50','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-010' FROM `companies` WHERE `name`='SOGEAC (Aéroport de Conakry)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Oumar Saïd Koulibaly','SOGEAC (Aéroport de Conakry)','DG (mention 2025)','','','+224 620 71 70 72','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-011' FROM `companies` WHERE `name`='SOGEAC (Aéroport de Conakry)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'SOGEAC (Aéroport de Conakry) · Site principal','Aéroport Ahmed Sékou Touré, G''Bessia, Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-e98529b18959' FROM `companies` c WHERE c.`name`='SOGEAC (Aéroport de Conakry)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Compagnie du TransGuinéen (CTG)','TIER 2','Infrastructure','Transport / Ferroviaire','ctg.gn','Conakry','Guinée','high','prospect','Offre sécurité ferroviaire + Formation conducteurs','Actionnariat: État 15%, WCS 42,5%, Simfer 42,5%. Contrat Wabtec 248M$.','Nordik Guinée 2026','nordik-guinee-2026-company-5fb70e77f5f4') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-5fb70e77f5f4',`external_source`='Nordik Guinée 2026' WHERE `name`='Compagnie du TransGuinéen (CTG)' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Robin Lu','Compagnie du TransGuinéen (CTG)','CEO','presse@compagniedutransguineen.com','','+224 628 33 58 98','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-012' FROM `companies` WHERE `name`='Compagnie du TransGuinéen (CTG)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Compagnie du TransGuinéen (CTG) · Site principal','Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-75599e00a756' FROM `companies` c WHERE c.`name`='Compagnie du TransGuinéen (CTG)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('ACGP (Administration Contrôle Grands Projets)','TIER 2','Infrastructure','Infrastructure publique','acgp.gov.gn','Commune de Kaloum, Conakry','Guinée','high','prospect','Partenaire stratégique contrôle-qualité + Formation SMQ | Partenaire formation SMQ','Maître d''œuvre public. Projets: Kaléta, Souapiti, RN1, 306 infrastructures. | Contact opérationnel.','Nordik Guinée 2026','nordik-guinee-2026-company-245d1954999b') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-245d1954999b',`external_source`='Nordik Guinée 2026' WHERE `name`='ACGP (Administration Contrôle Grands Projets)' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Ibrahima Sory Diallo','ACGP (Administration Contrôle Grands Projets)','Administrateur Général','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-013' FROM `companies` WHERE `name`='ACGP (Administration Contrôle Grands Projets)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Ousmane Diawara','ACGP (Administration Contrôle Grands Projets)','Secrétaire Général','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-014' FROM `companies` WHERE `name`='ACGP (Administration Contrôle Grands Projets)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'ACGP (Administration Contrôle Grands Projets) · Site principal','Commune de Kaloum, Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-1765971ff201' FROM `companies` c WHERE c.`name`='ACGP (Administration Contrôle Grands Projets)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Port Autonome de Conakry','TIER 2','Infrastructure','Transport / Maritime','','Kaloum, Conakry','Guinée','medium','prospect','Offre sécurité portuaire + Formation','Projet extension portuaire. Déguerpissement en cours.','Nordik Guinée 2026','nordik-guinee-2026-company-59db7a23b03c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-59db7a23b03c',`external_source`='Nordik Guinée 2026' WHERE `name`='Port Autonome de Conakry' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','Port Autonome de Conakry','Direction','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-015' FROM `companies` WHERE `name`='Port Autonome de Conakry' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Port Autonome de Conakry · Site principal','Kaloum, Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-a2529c697d9c' FROM `companies` c WHERE c.`name`='Port Autonome de Conakry' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Grands Moulins de Conakry (GMC)','TIER 3','Agro-industrie','Agro-industrie / Farine','','Kagbelen, Dubréka','Guinée','medium','prospect','Offre formation HACCP + Sécurité industrielle | Offre formation HACCP + SST','Groupe TAFAGUI. Marque Bravo. Réputation sociale sensible. | Contact RH pour formation.','Nordik Guinée 2026','nordik-guinee-2026-company-9f3782482344') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-9f3782482344',`external_source`='Nordik Guinée 2026' WHERE `name`='Grands Moulins de Conakry (GMC)' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Ibrahim Thahir','Grands Moulins de Conakry (GMC)','Directeur Général','','','+224 625 25 11 39','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-016' FROM `companies` WHERE `name`='Grands Moulins de Conakry (GMC)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Alpha Amadou Diallo','Grands Moulins de Conakry (GMC)','DRH','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-017' FROM `companies` WHERE `name`='Grands Moulins de Conakry (GMC)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Grands Moulins de Conakry (GMC) · Site principal','Kagbelen, Dubréka','Conakry','Guinée','active','nordik-guinee-2026-site-388f3b52d319' FROM `companies` c WHERE c.`name`='Grands Moulins de Conakry (GMC)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Groupe Sonoco / LMA','TIER 3','Agro-industrie','Agro-industrie / Conglomérat','ecs-gn.com/sonoco','Sonoco Trade Center, KAO32, Av. William Tubman Almamya, Kaloum, BP 1492','Guinée','high','prospect','Offre ESG + Bilan carbone + Formation SST | Offre ESG + Bilan carbone','Groupe diversifié: LMA, Agro Food, Metal Import, Soha Constructions. 670Mds GNF investis. | DG opérationnel. Inauguration usine Salam 2021.','Nordik Guinée 2026','nordik-guinee-2026-company-70f5fd878790') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-70f5fd878790',`external_source`='Nordik Guinée 2026' WHERE `name`='Groupe Sonoco / LMA' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Mamadou Saliou Diallo','Groupe Sonoco / LMA','PDG','contact@groupesonoco.com','','+224 621 001 900','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-018' FROM `companies` WHERE `name`='Groupe Sonoco / LMA' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Abdoul Karim Diallo','Groupe Sonoco / LMA','Directeur Général','contact@groupesonoco.com','','+224 621 001 900','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-019' FROM `companies` WHERE `name`='Groupe Sonoco / LMA' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Groupe Sonoco / LMA · Site principal','Sonoco Trade Center, KAO32, Av. William Tubman Almamya, Kaloum, BP 1492','Conakry','Guinée','active','nordik-guinee-2026-site-ea831fb92369' FROM `companies` c WHERE c.`name`='Groupe Sonoco / LMA' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Guicopres (Groupe Sonoco)','TIER 3','Agro-industrie','Agro-industrie / Presse','','Conakry','Guinée','medium','prospect','Offre ESG + Formation','Filiale presse du groupe Sonoco.','Nordik Guinée 2026','nordik-guinee-2026-company-82dee7c60225') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-82dee7c60225',`external_source`='Nordik Guinée 2026' WHERE `name`='Guicopres (Groupe Sonoco)' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Kerfala Camara KPC','Guicopres (Groupe Sonoco)','PDG','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-020' FROM `companies` WHERE `name`='Guicopres (Groupe Sonoco)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Guicopres (Groupe Sonoco) · Site principal','Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-c889f83d35ae' FROM `companies` c WHERE c.`name`='Guicopres (Groupe Sonoco)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('AFG Bank Guinée (ex Société Générale)','TIER 3','Banque','Finance / Banque','afgbank.gn','Conakry','Guinée','high','prospect','Offre conformité bancaire + Formation anti-blanchiment | Offre conformité bancaire','Ex-SG Guinée. Rachat par AFG Holding (Atlantic Group) août 2025. 1ère banque du pays. | Ancien DG devenu conseiller transition. | Président du groupe. Contact stratégique.','Nordik Guinée 2026','nordik-guinee-2026-company-0d7ca0eaea95') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-0d7ca0eaea95',`external_source`='Nordik Guinée 2026' WHERE `name`='AFG Bank Guinée (ex Société Générale)' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Yéo Sionle','AFG Bank Guinée (ex Société Générale)','Directeur Général AFG','assistance@atlantic-group.net','','+224 664 888 444','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-021' FROM `companies` WHERE `name`='AFG Bank Guinée (ex Société Générale)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Thierno Diallo','AFG Bank Guinée (ex Société Générale)','Directeur Général (ex)','assistance@atlantic-group.net','','+224 664 444 445','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-022' FROM `companies` WHERE `name`='AFG Bank Guinée (ex Société Générale)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Léon Konan Koffi','AFG Bank Guinée (ex Société Générale)','Président CA AFG Holding','l.yatassaye@atlantic-group.net','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-023' FROM `companies` WHERE `name`='AFG Bank Guinée (ex Société Générale)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'AFG Bank Guinée (ex Société Générale) · Site 1','Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-fe692bddb8c6' FROM `companies` c WHERE c.`name`='AFG Bank Guinée (ex Société Générale)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'AFG Bank Guinée (ex Société Générale) · Site 2','Abidjan / Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-5e56ac987950' FROM `companies` c WHERE c.`name`='AFG Bank Guinée (ex Société Générale)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Orange Guinée','TIER 3','Télécoms','Télécommunications','www.orange-guinee.com','Côté Corniche, Landréah, Dixinn, BP 4549','Guinée','high','prospect','Partenariat ESG + Formation numérique + Équipements QUALIVISTA | Partenariat ESG','Leader télécoms. Nouveau siège Koloma 18 000m². Actions reboisement. | Contact service client pour approche B2B.','Nordik Guinée 2026','nordik-guinee-2026-company-187e88c96dd7') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-187e88c96dd7',`external_source`='Nordik Guinée 2026' WHERE `name`='Orange Guinée' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Mohamed Lamine Keïta','Orange Guinée','Directeur RSE & Communication','contact@orange-guinee.com','serviceclientogn@orange-sonatel.com','+224 620 00 00 00','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-024' FROM `companies` WHERE `name`='Orange Guinée' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','Orange Guinée','Service Client','serviceclientogn@orange-sonatel.com','','+224 624 93 00 00','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-025' FROM `companies` WHERE `name`='Orange Guinée' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Orange Guinée · Site principal','Côté Corniche, Landréah, Dixinn, BP 4549','Conakry','Guinée','active','nordik-guinee-2026-site-23b2a55dadbf' FROM `companies` c WHERE c.`name`='Orange Guinée' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('MTN Guinée','TIER 3','Télécoms','Télécommunications','','Conakry','Guinée','medium','prospect','Partenariat ESG + Formation','Concurrent Orange. Opportunité moins évidente.','Nordik Guinée 2026','nordik-guinee-2026-company-2b126d5d1c92') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-2b126d5d1c92',`external_source`='Nordik Guinée 2026' WHERE `name`='MTN Guinée' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','MTN Guinée','Direction','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-026' FROM `companies` WHERE `name`='MTN Guinée' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'MTN Guinée · Site principal','Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-fbf55aecbcd6' FROM `companies` c WHERE c.`name`='MTN Guinée' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Société Minière de Dinguiraye (SMD) / Nordgold','TIER 3','Agro-industrie','Mines / Or','','Dinguiraye','Guinée','medium','prospect','Offre ESG + Sécurité + Formation','Filiale Nordgold. Actions communautaires.','Nordik Guinée 2026','nordik-guinee-2026-company-70924879393b') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-70924879393b',`external_source`='Nordik Guinée 2026' WHERE `name`='Société Minière de Dinguiraye (SMD) / Nordgold' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','Société Minière de Dinguiraye (SMD) / Nordgold','Direction','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-027' FROM `companies` WHERE `name`='Société Minière de Dinguiraye (SMD) / Nordgold' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Société Minière de Dinguiraye (SMD) / Nordgold · Site principal','Dinguiraye','Conakry','Guinée','active','nordik-guinee-2026-site-bf52fb1e5ba0' FROM `companies` c WHERE c.`name`='Société Minière de Dinguiraye (SMD) / Nordgold' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Compagnie des Bauxites de Kindia (CBK)','TIER 3','Agro-industrie','Mines / Bauxite','','Kindia','Guinée','medium','prospect','Offre ESG + Formation','Héritage coopération Guinée-URSS.','Nordik Guinée 2026','nordik-guinee-2026-company-a1073d0960de') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-a1073d0960de',`external_source`='Nordik Guinée 2026' WHERE `name`='Compagnie des Bauxites de Kindia (CBK)' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','Compagnie des Bauxites de Kindia (CBK)','Direction','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-028' FROM `companies` WHERE `name`='Compagnie des Bauxites de Kindia (CBK)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Compagnie des Bauxites de Kindia (CBK) · Site principal','Kindia','Conakry','Guinée','active','nordik-guinee-2026-site-9b0e073e3c0a' FROM `companies` c WHERE c.`name`='Compagnie des Bauxites de Kindia (CBK)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('SMB (Société Minière de Boké)','TIER 3','Agro-industrie','Mines / Bauxite','','Boké','Guinée','medium','prospect','Offre ESG + Formation','Acteur majeur bauxite.','Nordik Guinée 2026','nordik-guinee-2026-company-7a5fcdecd614') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-7a5fcdecd614',`external_source`='Nordik Guinée 2026' WHERE `name`='SMB (Société Minière de Boké)' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','SMB (Société Minière de Boké)','Direction','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-029' FROM `companies` WHERE `name`='SMB (Société Minière de Boké)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'SMB (Société Minière de Boké) · Site principal','Boké','Conakry','Guinée','active','nordik-guinee-2026-site-18e6bb59b6fc' FROM `companies` c WHERE c.`name`='SMB (Société Minière de Boké)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('SOBRAGUI','TIER 3','Agro-industrie','Brasserie / Boissons','','Matoto, Conakry','Guinée','medium','prospect','Offre HACCP + Sécurité + Formation','Brasseries de Guinée.','Nordik Guinée 2026','nordik-guinee-2026-company-5e23bdb93bcc') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-5e23bdb93bcc',`external_source`='Nordik Guinée 2026' WHERE `name`='SOBRAGUI' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','SOBRAGUI','Direction','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-030' FROM `companies` WHERE `name`='SOBRAGUI' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'SOBRAGUI · Site principal','Matoto, Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-e6d283dc61d2' FROM `companies` c WHERE c.`name`='SOBRAGUI' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Ministère des Mines et de la Géologie','TIER 4','Administration','Administration publique','mines.gov.gn','Boulevard du Commerce, BP 295, Almamya, Conakry','Guinée','critical','prospect','Mission d''appui technique + Formation cadres | Mission d''appui technique','Ministre depuis 2024. Vision métaux critiques. | SG opérationnel. Mining Indaba 2026.','Nordik Guinée 2026','nordik-guinee-2026-company-fdbf91e7d677') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-fdbf91e7d677',`external_source`='Nordik Guinée 2026' WHERE `name`='Ministère des Mines et de la Géologie' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Bouna Sylla','Ministère des Mines et de la Géologie','Ministre','contact@mines.gov.gn','info@mines.gov.gn','+224 627 541 078','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-031' FROM `companies` WHERE `name`='Ministère des Mines et de la Géologie' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Aboubacar Kourouma','Ministère des Mines et de la Géologie','Secrétaire Général','contact@mines.gov.gn','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-032' FROM `companies` WHERE `name`='Ministère des Mines et de la Géologie' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Ministère des Mines et de la Géologie · Site principal','Boulevard du Commerce, BP 295, Almamya, Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-04eb28bbce83' FROM `companies` c WHERE c.`name`='Ministère des Mines et de la Géologie' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Ministère de l''Environnement et du Développement Durable','TIER 4','Administration','Administration publique','medd.gov.gn','Coleyah Lansabouyi, BP 761, Conakry','Guinée','critical','prospect','Partenariat ESG stratégique + Mise en conformité CDN 3.0 | Partenariat ESG | Partenariat ESG + Évaluations environnementales','Ministre depuis 2025. CDN 3.0 validée oct 2025. Réduction GES 20% d''ici 2035. | SG opérationnel. | Agence Guinéenne d''Évaluations Environnementales. Nommé mai 2025.','Nordik Guinée 2026','nordik-guinee-2026-company-c94a75b4ff7a') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-c94a75b4ff7a',`external_source`='Nordik Guinée 2026' WHERE `name`='Ministère de l''Environnement et du Développement Durable' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Djami Diallo','Ministère de l''Environnement et du Développement Durable','Ministre','contact@medd.gov.gn','','+224 622 43 69 36','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-033' FROM `companies` WHERE `name`='Ministère de l''Environnement et du Développement Durable' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Dr Karim Samoura','Ministère de l''Environnement et du Développement Durable','Secrétaire Général','contact@medd.gov.gn','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-034' FROM `companies` WHERE `name`='Ministère de l''Environnement et du Développement Durable' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Saïd Cissé','Ministère de l''Environnement et du Développement Durable','DG AGEE','contact@medd.gov.gn','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-035' FROM `companies` WHERE `name`='Ministère de l''Environnement et du Développement Durable' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Ministère de l''Environnement et du Développement Durable · Site principal','Coleyah Lansabouyi, BP 761, Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-298f94036037' FROM `companies` c WHERE c.`name`='Ministère de l''Environnement et du Développement Durable' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Primature / Cabinet Présidentiel','TIER 4','Administration','Administration publique','gouvernement.gov.gn','Palais du Peuple, Conakry','Guinée','critical','prospect','Positionnement Nordik comme expert-conseil privilégié','Contact stratégique suprême. Comité Simandou.','Nordik Guinée 2026','nordik-guinee-2026-company-7a6f90a56b94') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-7a6f90a56b94',`external_source`='Nordik Guinée 2026' WHERE `name`='Primature / Cabinet Présidentiel' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Djiba Diakié','Primature / Cabinet Présidentiel','Ministre Directeur de Cabinet / Président Comité Stratégique Simandou','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-036' FROM `companies` WHERE `name`='Primature / Cabinet Présidentiel' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Primature / Cabinet Présidentiel · Site principal','Palais du Peuple, Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-b0e20f7d9a5b' FROM `companies` c WHERE c.`name`='Primature / Cabinet Présidentiel' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Ministère des Transports','TIER 4','Administration','Administration publique','','Conakry','Guinée','high','prospect','Mission d''appui technique + Formation','Ministre porte-parole. Forum Simandou 2040.','Nordik Guinée 2026','nordik-guinee-2026-company-73acac75cde2') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-73acac75cde2',`external_source`='Nordik Guinée 2026' WHERE `name`='Ministère des Transports' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Ousmane Gaoual Diallo','Ministère des Transports','Ministre','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-037' FROM `companies` WHERE `name`='Ministère des Transports' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Ministère des Transports · Site principal','Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-76ca37c0147a' FROM `companies` c WHERE c.`name`='Ministère des Transports' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Ministère du Commerce, de l''Industrie et des PME','TIER 4','Administration','Administration publique','','Conakry','Guinée','medium','prospect','Mission d''appui PME','Promotion industrie locale.','Nordik Guinée 2026','nordik-guinee-2026-company-61e8356e7c22') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-61e8356e7c22',`external_source`='Nordik Guinée 2026' WHERE `name`='Ministère du Commerce, de l''Industrie et des PME' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Bernard Goumou','Ministère du Commerce, de l''Industrie et des PME','Ministre','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-038' FROM `companies` WHERE `name`='Ministère du Commerce, de l''Industrie et des PME' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Ministère du Commerce, de l''Industrie et des PME · Site principal','Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-0e3b5aa72c56' FROM `companies` c WHERE c.`name`='Ministère du Commerce, de l''Industrie et des PME' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('SOGUIPAMI','TIER 4','Administration','Administration publique / Patrimoine minier','www.soguipami.net','Immeuble Fria Base, Kaloum, BP 931, Conakry','Guinée','high','prospect','Mission d''appui technique','Gestion actions État dans projets miniers. Contact CBG/EGA.','Nordik Guinée 2026','nordik-guinee-2026-company-28378c417d16') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-28378c417d16',`external_source`='Nordik Guinée 2026' WHERE `name`='SOGUIPAMI' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','SOGUIPAMI','DG','infos@soguipami.net','','+224 669 30 16 16','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-039' FROM `companies` WHERE `name`='SOGUIPAMI' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'SOGUIPAMI · Site principal','Immeuble Fria Base, Kaloum, BP 931, Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-64b11769feae' FROM `companies` c WHERE c.`name`='SOGUIPAMI' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('ANAIM (Agence Nationale d''Aménagement des Infrastructures Minières)','TIER 4','Administration','Administration publique','','Conakry','Guinée','medium','prospect','Mission d''appui technique','Infrastructures minières.','Nordik Guinée 2026','nordik-guinee-2026-company-10b950e3475a') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-10b950e3475a',`external_source`='Nordik Guinée 2026' WHERE `name`='ANAIM (Agence Nationale d''Aménagement des Infrastructures Minières)' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','ANAIM (Agence Nationale d''Aménagement des Infrastructures Minières)','Direction','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-040' FROM `companies` WHERE `name`='ANAIM (Agence Nationale d''Aménagement des Infrastructures Minières)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'ANAIM (Agence Nationale d''Aménagement des Infrastructures Minières) · Site principal','Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-bc241d3f9706' FROM `companies` c WHERE c.`name`='ANAIM (Agence Nationale d''Aménagement des Infrastructures Minières)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('ANAFIC','TIER 4','Administration','Administration publique','','Conakry','Guinée','medium','prospect','Mission d''appui technique','Affectation FODEL.','Nordik Guinée 2026','nordik-guinee-2026-company-a94b069d3e59') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-a94b069d3e59',`external_source`='Nordik Guinée 2026' WHERE `name`='ANAFIC' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','ANAFIC','Direction','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-041' FROM `companies` WHERE `name`='ANAFIC' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'ANAFIC · Site principal','Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-be97b9406a85' FROM `companies` c WHERE c.`name`='ANAFIC' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Banque Mondiale / IFC','TIER 5','ONG / Partenaire','Finance / Développement','www.worldbank.org/guinea','Conakry','Guinée','high','prospect','Partenariat ESG + Appui technique','Programme Simandou. Financement infrastructures.','Nordik Guinée 2026','nordik-guinee-2026-company-5725af75193c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-5725af75193c',`external_source`='Nordik Guinée 2026' WHERE `name`='Banque Mondiale / IFC' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','Banque Mondiale / IFC','Représentation Guinée','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-042' FROM `companies` WHERE `name`='Banque Mondiale / IFC' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Banque Mondiale / IFC · Site principal','Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-a3eb09f22c81' FROM `companies` c WHERE c.`name`='Banque Mondiale / IFC' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Africa50','TIER 5','ONG / Partenaire','Finance / Infrastructure','www.africa50.com','Casablanca / Conakry','Guinée','high','prospect','Partenariat ESG','Co-investisseur SOGEAC (33%).','Nordik Guinée 2026','nordik-guinee-2026-company-dc7bf3bb9bc1') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-dc7bf3bb9bc1',`external_source`='Nordik Guinée 2026' WHERE `name`='Africa50' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','Africa50','Direction','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-043' FROM `companies` WHERE `name`='Africa50' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Africa50 · Site principal','Casablanca / Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-2cd15dfaf6d6' FROM `companies` c WHERE c.`name`='Africa50' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Banque Africaine de Développement (BAD)','TIER 5','ONG / Partenaire','Finance / Développement','www.afdb.org','Abidjan / Conakry','Guinée','high','prospect','Partenariat ESG + Appui technique','Partenaire technique et financier.','Nordik Guinée 2026','nordik-guinee-2026-company-0020d55fbcac') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-0020d55fbcac',`external_source`='Nordik Guinée 2026' WHERE `name`='Banque Africaine de Développement (BAD)' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','Banque Africaine de Développement (BAD)','Représentation Guinée','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-044' FROM `companies` WHERE `name`='Banque Africaine de Développement (BAD)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Banque Africaine de Développement (BAD) · Site principal','Abidjan / Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-cfb995032b9f' FROM `companies` c WHERE c.`name`='Banque Africaine de Développement (BAD)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('SNU / UNFPA','TIER 5','ONG / Partenaire','ONG / Développement','','Conakry','Guinée','medium','prospect','Partenariat ESG + Biodiversité','Coordination ONU. CDN 3.0.','Nordik Guinée 2026','nordik-guinee-2026-company-7c127394d62b') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-7c127394d62b',`external_source`='Nordik Guinée 2026' WHERE `name`='SNU / UNFPA' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Kristèle Younès','SNU / UNFPA','Coordonnatrice Résidente SNU','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-045' FROM `companies` WHERE `name`='SNU / UNFPA' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'SNU / UNFPA · Site principal','Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-6b5153aac676' FROM `companies` c WHERE c.`name`='SNU / UNFPA' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Rotary Club Conakry','TIER 5','ONG / Partenaire','ONG / Environnement','','Conakry','Guinée','medium','prospect','Partenariat RSE + Reboisement','Actions environnementales. Partenaire potentiel RSE.','Nordik Guinée 2026','nordik-guinee-2026-company-bfaef9a9b830') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-bfaef9a9b830',`external_source`='Nordik Guinée 2026' WHERE `name`='Rotary Club Conakry' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Tidjani Diallo','Rotary Club Conakry','Président','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-046' FROM `companies` WHERE `name`='Rotary Club Conakry' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Rotary Club Conakry · Site principal','Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-5730115f0e66' FROM `companies` c WHERE c.`name`='Rotary Club Conakry' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Enabel / Terre des Hommes','TIER 5','ONG / Partenaire','ONG / Développement','','Conakry','Guinée','medium','prospect','Partenariat ESG','Projets santé, éducation, environnement.','Nordik Guinée 2026','nordik-guinee-2026-company-ae1d6102694a') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-ae1d6102694a',`external_source`='Nordik Guinée 2026' WHERE `name`='Enabel / Terre des Hommes' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','Enabel / Terre des Hommes','Direction','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-047' FROM `companies` WHERE `name`='Enabel / Terre des Hommes' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Enabel / Terre des Hommes · Site principal','Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-67c31e4a2b3e' FROM `companies` c WHERE c.`name`='Enabel / Terre des Hommes' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Fondation Atlantic Group','TIER 5','ONG / Partenaire','Fondation / ESG','','Abidjan','Guinée','medium','prospect','Partenariat ESG','Fondation groupe AFG. Initiatives éducation/environnement.','Nordik Guinée 2026','nordik-guinee-2026-company-4ae384ba5acd') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-4ae384ba5acd',`external_source`='Nordik Guinée 2026' WHERE `name`='Fondation Atlantic Group' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','Fondation Atlantic Group','Direction','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-048' FROM `companies` WHERE `name`='Fondation Atlantic Group' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Fondation Atlantic Group · Site principal','Abidjan','Conakry','Guinée','active','nordik-guinee-2026-site-ac620c365b88' FROM `companies` c WHERE c.`name`='Fondation Atlantic Group' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('WCS (Wildlife Conservation Society)','TIER 5','ONG / Partenaire','ONG / Biodiversité','','Conakry','Guinée','medium','prospect','Partenariat biodiversité + ESG','Présence Guinée. Partenaire biodiversité.','Nordik Guinée 2026','nordik-guinee-2026-company-247cffc09795') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-247cffc09795',`external_source`='Nordik Guinée 2026' WHERE `name`='WCS (Wildlife Conservation Society)' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','WCS (Wildlife Conservation Society)','Direction','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-049' FROM `companies` WHERE `name`='WCS (Wildlife Conservation Society)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'WCS (Wildlife Conservation Society) · Site principal','Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-9fc04380669d' FROM `companies` c WHERE c.`name`='WCS (Wildlife Conservation Society)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Société Financière Internationale (SFI)','TIER 5','ONG / Partenaire','Finance / Développement','','Conakry / Washington','Guinée','high','prospect','Partenariat ESG + Normes environnementales','Standards CBG. Financement projets.','Nordik Guinée 2026','nordik-guinee-2026-company-520c44c43e33') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-520c44c43e33',`external_source`='Nordik Guinée 2026' WHERE `name`='Société Financière Internationale (SFI)' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','Société Financière Internationale (SFI)','Direction','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-050' FROM `companies` WHERE `name`='Société Financière Internationale (SFI)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Société Financière Internationale (SFI) · Site principal','Conakry / Washington','Conakry','Guinée','active','nordik-guinee-2026-site-764289d15132' FROM `companies` c WHERE c.`name`='Société Financière Internationale (SFI)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `companies` (`name`,`tier`,`category`,`industry`,`website`,`address`,`country`,`priority`,`status`,`recommended_offer`,`notes`,`external_source`,`external_key`) VALUES ('Exportation et Développement Canada (EDC)','TIER 5','ONG / Partenaire','Finance / Développement','','Ottawa / Conakry','Guinée','medium','prospect','Partenariat ESG','Prêt GAC 150M$.','Nordik Guinée 2026','nordik-guinee-2026-company-fe112b1eb0b9') ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE `companies` SET `external_key`='nordik-guinee-2026-company-fe112b1eb0b9',`external_source`='Nordik Guinée 2026' WHERE `name`='Exportation et Développement Canada (EDC)' AND (`external_key` IS NULL OR `external_key`='');
--> statement-breakpoint
INSERT INTO `clients` (`company_id`,`name`,`company`,`job_title`,`email`,`secondary_email`,`phone`,`status`,`external_source`,`external_key`) SELECT `id`,'Contact à qualifier','Exportation et Développement Canada (EDC)','Direction','','','','prospect','Nordik Guinée 2026','nordik-guinee-2026-contact-051' FROM `companies` WHERE `name`='Exportation et Développement Canada (EDC)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO `client_sites` (`company_id`,`primary_contact_id`,`name`,`address`,`city`,`country`,`status`,`external_key`) SELECT c.`id`,(SELECT cl.`id` FROM `clients` cl WHERE cl.`company_id`=c.`id` ORDER BY cl.`id` LIMIT 1),'Exportation et Développement Canada (EDC) · Site principal','Ottawa / Conakry','Conakry','Guinée','active','nordik-guinee-2026-site-4a9c1979dccc' FROM `companies` c WHERE c.`name`='Exportation et Développement Canada (EDC)' LIMIT 1 ON CONFLICT DO NOTHING;
--> statement-breakpoint
