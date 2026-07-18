-- Référentiel Caetano Sénégal.
-- Les données d'identité et de localisation proviennent des pages publiques caetano.sn.
-- Les documents commerciaux et le contrôle ci-dessous sont explicitement non contractuels.

INSERT INTO `companies` (
  `name`, `trade_name`, `tier`, `category`, `industry`, `website`, `address`,
  `country`, `priority`, `status`, `recommended_offer`, `notes`, `email`, `phone`,
  `mobile`, `city`, `region`, `billing_address`, `management_system_type`,
  `certification_scope`, `external_source`, `external_key`
)
SELECT
  'Caetano Sénégal', 'Caetano Sénégal', 'Stratégique', 'Grand compte',
  'Distribution automobile, après-vente, pièces et location', 'https://www.caetano.sn',
  'Km 4,5, boulevard du Centenaire de la Commune de Dakar', 'Sénégal', 'critical',
  'client', 'Contrôle réglementaire, maintenance multitechnique, HSE et gestion du parc d’actifs',
  'Compte enrichi à partir des sources publiques officielles caetano.sn le 18/07/2026. Groupe d’entreprises appartenant au groupe portugais Salvador Caetano. Activités publiques : véhicules neufs et d’occasion, entretien, location, collision, assistance en pièces et service après-vente. Marques publiées : Ford, Ford Trucks, Hyundai, Hyundai Material Handling, Renault, Isuzu, JMC, Jetour, Mahindra, BAIC, CAMC et Tatra. Les données fiscales, bancaires, effectifs et signataires restent à compléter sur justificatifs.',
  'info@caetano.sn', '+221 33 849 31 31', '+221 77 113 48 65', 'Dakar', 'Dakar',
  'Km 4,5, boulevard du Centenaire de la Commune de Dakar, Sénégal',
  'Qualité, HSE et maintenance',
  'Vente, service après-vente, ateliers, pièces, location et activités automobiles',
  'caetano.sn', 'caetano-sn-public'
WHERE NOT EXISTS (
  SELECT 1 FROM `companies`
  WHERE lower(`name`) LIKE 'caetano%' OR `website` LIKE '%caetano.sn%'
);--> statement-breakpoint

UPDATE `companies`
SET
  `trade_name` = 'Caetano Sénégal',
  `tier` = 'Stratégique',
  `category` = 'Grand compte',
  `industry` = 'Distribution automobile, après-vente, pièces et location',
  `website` = 'https://www.caetano.sn',
  `address` = 'Km 4,5, boulevard du Centenaire de la Commune de Dakar',
  `country` = 'Sénégal',
  `priority` = 'critical',
  `status` = 'client',
  `recommended_offer` = 'Contrôle réglementaire, maintenance multitechnique, HSE et gestion du parc d’actifs',
  `notes` = 'Compte enrichi à partir des sources publiques officielles caetano.sn le 18/07/2026. Groupe d’entreprises appartenant au groupe portugais Salvador Caetano. Activités publiques : véhicules neufs et d’occasion, entretien, location, collision, assistance en pièces et service après-vente. Marques publiées : Ford, Ford Trucks, Hyundai, Hyundai Material Handling, Renault, Isuzu, JMC, Jetour, Mahindra, BAIC, CAMC et Tatra. Les données fiscales, bancaires, effectifs et signataires restent à compléter sur justificatifs.',
  `email` = 'info@caetano.sn',
  `phone` = '+221 33 849 31 31',
  `mobile` = '+221 77 113 48 65',
  `city` = 'Dakar',
  `region` = 'Dakar',
  `billing_address` = 'Km 4,5, boulevard du Centenaire de la Commune de Dakar, Sénégal',
  `management_system_type` = 'Qualité, HSE et maintenance',
  `certification_scope` = 'Vente, service après-vente, ateliers, pièces, location et activités automobiles',
  `external_source` = 'caetano.sn',
  `external_key` = 'caetano-sn-public'
WHERE `id` = (
  SELECT `id` FROM `companies`
  WHERE lower(`name`) LIKE 'caetano%' OR `website` LIKE '%caetano.sn%'
  ORDER BY `id` LIMIT 1
);--> statement-breakpoint

INSERT INTO `clients` (
  `company_id`, `name`, `company`, `job_title`, `email`, `phone`, `status`,
  `external_source`, `external_key`
)
SELECT `id`, 'Accueil Caetano Sénégal', 'Caetano Sénégal', 'Accueil / standard public',
  'info@caetano.sn', '+221 33 849 31 31', 'client', 'caetano.sn',
  'caetano-sn-main-contact'
FROM `companies` WHERE `external_key` = 'caetano-sn-public'
AND NOT EXISTS (SELECT 1 FROM `clients` WHERE `external_key` = 'caetano-sn-main-contact');--> statement-breakpoint

INSERT INTO `client_sites` (
  `company_id`, `primary_contact_id`, `name`, `address`, `city`, `country`,
  `site_code`, `site_type`, `phone`, `email`, `latitude`, `longitude`, `notes`,
  `external_key`
)
SELECT c.`id`, cl.`id`, s.`name`,
  'Km 4,5, boulevard du Centenaire de la Commune de Dakar', 'Dakar', 'Sénégal',
  s.`code`, s.`type`, '+221 33 849 31 31', 'info@caetano.sn', s.`lat`, s.`lng`,
  s.`notes`, s.`external_key`
FROM `companies` c
JOIN `clients` cl ON cl.`external_key` = 'caetano-sn-main-contact'
JOIN (
  SELECT 'Siège & centre multimarque' name, 'CAE-DKR' code, 'headquarters' type, '14.7062845' lat, '-17.4354686' lng, 'Site principal public. Horaires officiels : lundi-jeudi 08h-12h30 / 13h30-17h ; vendredi 08h-13h / 14h30-17h30 ; samedi 09h-13h.' notes, 'caetano-sn-site-main' external_key
  UNION ALL SELECT 'Showroom Hyundai', 'CAE-HYU', 'showroom', '14.7062845', '-17.4354686', 'Localisation et coordonnées publiées sur caetano.sn.', 'caetano-sn-site-hyundai'
  UNION ALL SELECT 'Showroom Ford', 'CAE-FOR', 'showroom', '14.7063692', '-17.4354531', 'Localisation et coordonnées publiées sur caetano.sn.', 'caetano-sn-site-ford'
  UNION ALL SELECT 'Showroom Renault', 'CAE-REN', 'showroom', '14.7054664', '-17.4355158', 'Localisation et coordonnées publiées sur caetano.sn.', 'caetano-sn-site-renault'
  UNION ALL SELECT 'Showroom Jetour', 'CAE-JET', 'showroom', '14.7058695', '-17.4356689', 'Localisation et coordonnées publiées sur caetano.sn.', 'caetano-sn-site-jetour'
  UNION ALL SELECT 'Showroom JMC', 'CAE-JMC', 'showroom', '14.7063692', '-17.4354531', 'Localisation et coordonnées publiées sur caetano.sn.', 'caetano-sn-site-jmc'
  UNION ALL SELECT 'Showroom Isuzu', 'CAE-ISU', 'showroom', '14.6891480', '-17.4374680', 'Localisation liée depuis la page officielle caetano.sn.', 'caetano-sn-site-isuzu'
  UNION ALL SELECT 'Showroom Mahindra', 'CAE-MAH', 'showroom', '14.7062845', '-17.4354686', 'Localisation et coordonnées publiées sur caetano.sn.', 'caetano-sn-site-mahindra'
  UNION ALL SELECT 'Showroom BAIC', 'CAE-BAI', 'showroom', '14.7058695', '-17.4356689', 'Localisation et coordonnées publiées sur caetano.sn.', 'caetano-sn-site-baic'
  UNION ALL SELECT 'Caetano Express', 'CAE-EXP', 'service', '14.7058695', '-17.4356689', 'Service rapide public. Horaires officiels : lundi-jeudi 08h-12h30 / 13h30-17h ; vendredi 08h-13h / 14h30-17h30.', 'caetano-sn-site-express'
  UNION ALL SELECT 'Caetano Parts', 'CAE-PAR', 'parts', '14.7062845', '-17.4354686', 'Pôle pièces, accessoires, batteries, huiles, consommables et pneus. Localisation opérationnelle à confirmer.', 'caetano-sn-site-parts'
) s
WHERE c.`external_key` = 'caetano-sn-public'
AND NOT EXISTS (SELECT 1 FROM `client_sites` x WHERE x.`external_key` = s.`external_key`);--> statement-breakpoint

INSERT OR IGNORE INTO `company_departments` (
  `company_id`, `site_id`, `code`, `name`, `department_type`, `description`
)
SELECT c.`id`, s.`id`, d.`code`, d.`name`, d.`type`, d.`description`
FROM `companies` c
JOIN `client_sites` s ON s.`external_key` = 'caetano-sn-site-main'
JOIN (
  SELECT 'DIR' code, 'Direction & administration' name, 'department' type, 'Pilotage du compte, achats, contrats et facturation.' description
  UNION ALL SELECT 'VENTES', 'Ventes & showrooms', 'department', 'Vente de véhicules neufs et d’occasion et gestion des marques.'
  UNION ALL SELECT 'SAV-MECA', 'Atelier mécanique & entretien', 'workshop', 'Entretien, diagnostic, réparation et service après-vente.'
  UNION ALL SELECT 'SAV-COLL', 'Atelier collision & carrosserie', 'workshop', 'Collision, carrosserie et cabine de peinture.'
  UNION ALL SELECT 'PARTS', 'Caetano Parts', 'department', 'Pièces d’origine, aftermarket, accessoires et consommables.'
  UNION ALL SELECT 'EXPRESS', 'Caetano Express', 'workshop', 'Prestations d’entretien rapide.'
  UNION ALL SELECT 'HSEQ', 'Qualité, HSE & conformité', 'department', 'Contrôles réglementaires, sécurité, environnement et amélioration.'
) d
WHERE c.`external_key` = 'caetano-sn-public';--> statement-breakpoint

INSERT OR IGNORE INTO `asset_types` (`company_id`, `code`, `name`, `icon`, `description`, `fields_json`)
SELECT c.`id`, t.`code`, t.`name`, t.`icon`, t.`description`, t.`fields`
FROM `companies` c
JOIN (
  SELECT 'PONT-ELEVATEUR' code, 'Pont élévateur' name, 'lifting' icon, 'Appareils de levage d’atelier soumis aux vérifications et essais adaptés.' description, '["Capacité (kg)","Nombre de colonnes","Technologie","Hauteur de levée"]' fields
  UNION ALL SELECT 'COMPRESSEUR', 'Compresseur / réservoir', 'equipment', 'Production et stockage d’air comprimé.', '["Pression maximale (bar)","Volume du réservoir (L)","Puissance (kW)","Date d’épreuve"]'
  UNION ALL SELECT 'CABINE-PEINTURE', 'Cabine de peinture', 'equipment', 'Cabine, ventilation, filtration et sécurité incendie.', '["Dimensions","Débit d’air","Type de filtration","Zone ATEX"]'
  UNION ALL SELECT 'GROUPE-ELECTROGENE', 'Groupe électrogène', 'energy', 'Production électrique de secours.', '["Puissance (kVA)","Carburant","Autonomie","Compteur horaire"]'
  UNION ALL SELECT 'BATIMENT', 'Bâtiment / infrastructure', 'equipment', 'Bâtiments, ateliers, réseaux et équipements de sécurité.', '["Surface (m²)","Usage","Année de construction","Effectif maximal"]'
  UNION ALL SELECT 'EXTINCTEUR', 'Extincteur', 'fire', 'Moyens mobiles de première intervention incendie.', '["Agent extincteur","Capacité","Classe de feu","Date de fabrication"]'
) t
WHERE c.`external_key` = 'caetano-sn-public';--> statement-breakpoint

INSERT OR IGNORE INTO `inspection_templates` (`code`, `name`, `category`, `validity_months`) VALUES
  ('CAE-PONT-LEVAGE', 'Caetano · Contrôle pont élévateur', 'vgp_lifting', 12),
  ('CAE-COMPRESSEUR', 'Caetano · Contrôle compresseur et réservoir', 'vgp_pressure', 12),
  ('CAE-CABINE-PEINTURE', 'Caetano · Contrôle cabine de peinture', 'hse_equipment', 6),
  ('CAE-GROUPE-ELECTROGENE', 'Caetano · Contrôle groupe électrogène', 'electrical', 6),
  ('CAE-BATIMENT', 'Caetano · Inspection bâtiment et atelier', 'building', 12),
  ('CAE-EXTINCTEUR', 'Caetano · Vérification extincteur', 'fire_safety', 12);--> statement-breakpoint

INSERT INTO `inspection_template_items` (`template_id`, `code`, `section`, `label`, `description`, `critical`, `required`, `sort_order`)
SELECT t.`id`, i.`code`, i.`section`, i.`label`, i.`description`, i.`critical`, 1, i.`sort_order`
FROM `inspection_templates` t
JOIN (
  SELECT 'CAE-PONT-LEVAGE' template_code, 'IDENT' code, 'Identification' section, 'Plaque, charge maximale et numéro de série lisibles' label, 'Comparer la plaque à la fiche actif et à la notice.' description, 1 critical, 1 sort_order
  UNION ALL SELECT 'CAE-PONT-LEVAGE','STRUCT','Structure','Colonnes, bras, chemins de roulement, soudures et ancrages','Rechercher corrosion, fissure, déformation et desserrage.',1,2
  UNION ALL SELECT 'CAE-PONT-LEVAGE','LEVAGE','Organes de levage','Câbles, chaînes, vis, écrous porteurs, vérins et flexibles','Contrôler l’usure, les fuites et les protections.',1,3
  UNION ALL SELECT 'CAE-PONT-LEVAGE','SECURITE','Dispositifs de sécurité','Verrouillages, synchronisation, fins de course et arrêt d’urgence','Tester tous les dispositifs de retenue et de coupure.',1,4
  UNION ALL SELECT 'CAE-PONT-LEVAGE','ESSAI-VIDE','Essais','Essai de fonctionnement à vide','Vérifier montée, descente, synchronisation et bruit anormal.',1,5
  UNION ALL SELECT 'CAE-PONT-LEVAGE','ESSAI-CHARGE','Essais','Essai avec charge adaptée et contrôle de stabilité','Consigner la charge et les mesures appliquées.',1,6
  UNION ALL SELECT 'CAE-PONT-LEVAGE','ZONE','Environnement','Sol, dégagements, éclairage, signalisation et accès','Confirmer la sécurité de la zone de travail.',0,7

  UNION ALL SELECT 'CAE-COMPRESSEUR','IDENT','Identification','Plaque, pression maximale, volume et numéro de série','Comparer aux documents disponibles.',1,1
  UNION ALL SELECT 'CAE-COMPRESSEUR','RESERVOIR','Réservoir','Absence de corrosion, choc, fuite ou déformation','Examiner corps, fonds, soudures et piquages.',1,2
  UNION ALL SELECT 'CAE-COMPRESSEUR','SECURITE','Sécurités','Soupape, pressostat, manomètre et purge fonctionnels','Vérifier étalonnage et absence d’obstruction.',1,3
  UNION ALL SELECT 'CAE-COMPRESSEUR','RESEAU','Réseau','Flexibles, raccords, vannes, supports et protections','Contrôler les fuites et la tenue mécanique.',1,4
  UNION ALL SELECT 'CAE-COMPRESSEUR','ELEC','Électricité','Protection, câblage, mise à la terre et arrêt d’urgence','Réaliser les contrôles électriques adaptés.',1,5
  UNION ALL SELECT 'CAE-COMPRESSEUR','DOC','Documentation','Registre, notice, entretien et contrôles antérieurs disponibles','Noter les échéances réglementaires à confirmer.',0,6

  UNION ALL SELECT 'CAE-CABINE-PEINTURE','STRUCT','Enceinte','Parois, portes, vitrages et étanchéité en bon état','Contrôler l’intégrité de la cabine.',0,1
  UNION ALL SELECT 'CAE-CABINE-PEINTURE','VENT','Ventilation','Extraction, apport d’air et pressions fonctionnels','Mesurer ou vérifier les indicateurs disponibles.',1,2
  UNION ALL SELECT 'CAE-CABINE-PEINTURE','FILTRES','Filtration','Filtres présents, propres et remplacés selon le plan','Relever la date ou le différentiel de pression.',1,3
  UNION ALL SELECT 'CAE-CABINE-PEINTURE','ATEX','Risque incendie / ATEX','Équipements, éclairage et matériels compatibles avec la zone','Vérifier l’absence de source d’inflammation.',1,4
  UNION ALL SELECT 'CAE-CABINE-PEINTURE','INCENDIE','Incendie','Extincteurs, coupure d’urgence et consignes accessibles','Tester les coupures et contrôler la signalisation.',1,5
  UNION ALL SELECT 'CAE-CABINE-PEINTURE','DECHETS','Environnement','Stockage des produits et déchets maîtrisé','Contrôler contenants, rétention et évacuation.',0,6

  UNION ALL SELECT 'CAE-GROUPE-ELECTROGENE','IDENT','Identification','Plaque, puissance, carburant et numéro de série','Comparer à la fiche actif.',0,1
  UNION ALL SELECT 'CAE-GROUPE-ELECTROGENE','NIVEAUX','Moteur','Huile, refroidissement, carburant et batterie conformes','Rechercher fuite, corrosion et niveau insuffisant.',1,2
  UNION ALL SELECT 'CAE-GROUPE-ELECTROGENE','ELEC','Électricité','Tableau, câbles, protections et mise à la terre','Contrôler serrage, enveloppes et continuité.',1,3
  UNION ALL SELECT 'CAE-GROUPE-ELECTROGENE','ECHAP','Échappement / ventilation','Évacuation des gaz et ventilation du local efficaces','Vérifier échauffement et obstruction.',1,4
  UNION ALL SELECT 'CAE-GROUPE-ELECTROGENE','ESSAI','Essais','Démarrage automatique et essai de prise de charge','Relever tension, fréquence et comportement.',1,5
  UNION ALL SELECT 'CAE-GROUPE-ELECTROGENE','AUTONOMIE','Disponibilité','Carburant, autonomie et compteur horaire renseignés','Mettre à jour le relevé d’utilisation.',0,6

  UNION ALL SELECT 'CAE-BATIMENT','STRUCT','Structure','Structure, toiture, murs et planchers sans désordre apparent','Signaler fissure, infiltration ou corrosion.',1,1
  UNION ALL SELECT 'CAE-BATIMENT','CIRC','Circulation','Allées, sorties, portes et accès de secours dégagés','Contrôler le balisage et l’accessibilité.',1,2
  UNION ALL SELECT 'CAE-BATIMENT','ELEC','Installations','Tableaux, prises, câbles et protections en bon état','Identifier les anomalies visibles.',1,3
  UNION ALL SELECT 'CAE-BATIMENT','INCENDIE','Incendie','Détection, alarme, extinction et signalisation disponibles','Vérifier les échéances et l’accessibilité.',1,4
  UNION ALL SELECT 'CAE-BATIMENT','VENT','Hygiène','Ventilation, éclairage, bruit et propreté maîtrisés','Évaluer les conditions de travail.',0,5
  UNION ALL SELECT 'CAE-BATIMENT','ENV','Environnement','Déchets, effluents, stockage et rétention maîtrisés','Consigner toute pollution ou fuite.',0,6

  UNION ALL SELECT 'CAE-EXTINCTEUR','IDENT','Identification','Numéro unique, agent, capacité et classe de feu lisibles','Comparer au QR code et à la fiche actif.',1,1
  UNION ALL SELECT 'CAE-EXTINCTEUR','ACCESS','Implantation','Accessible, visible, signalé et fixé correctement','Vérifier distance d’accès et absence d’obstacle.',1,2
  UNION ALL SELECT 'CAE-EXTINCTEUR','ETAT','État général','Corps, flexible, diffuseur, poignée et goupille en bon état','Rechercher corrosion, choc ou fuite.',1,3
  UNION ALL SELECT 'CAE-EXTINCTEUR','PRESSION','Charge / pression','Indicateur dans la zone correcte ou masse conforme','Appliquer la méthode adaptée au type.',1,4
  UNION ALL SELECT 'CAE-EXTINCTEUR','SCELLE','Scellé','Scellé et dispositif anti-déclenchement intacts','Remplacer si nécessaire.',0,5
  UNION ALL SELECT 'CAE-EXTINCTEUR','DATE','Échéance','Maintenance et épreuve dans les délais','Renseigner la prochaine échéance.',1,6
) i ON i.`template_code` = t.`code`
WHERE NOT EXISTS (
  SELECT 1 FROM `inspection_template_items` x
  WHERE x.`template_id` = t.`id` AND x.`code` = i.`code`
);--> statement-breakpoint

INSERT OR IGNORE INTO `asset_type_template_links` (`asset_type_id`, `template_id`, `required`)
SELECT a.`id`, t.`id`, 1
FROM `asset_types` a
JOIN `inspection_templates` t ON t.`code` = CASE a.`code`
  WHEN 'PONT-ELEVATEUR' THEN 'CAE-PONT-LEVAGE'
  WHEN 'COMPRESSEUR' THEN 'CAE-COMPRESSEUR'
  WHEN 'CABINE-PEINTURE' THEN 'CAE-CABINE-PEINTURE'
  WHEN 'GROUPE-ELECTROGENE' THEN 'CAE-GROUPE-ELECTROGENE'
  WHEN 'BATIMENT' THEN 'CAE-BATIMENT'
  WHEN 'EXTINCTEUR' THEN 'CAE-EXTINCTEUR' END
JOIN `companies` c ON c.`id` = a.`company_id`
WHERE c.`external_key` = 'caetano-sn-public';--> statement-breakpoint

INSERT INTO `maintenance_assets` (
  `client_id`, `company_id`, `site_id`, `asset_type_id`, `unique_code`, `name`,
  `asset_type`, `manufacturer`, `model`, `serial_number`, `location`, `description`,
  `attributes_json`, `latitude`, `longitude`, `maintenance_plan`, `status`,
  `control_family`, `control_frequency_months`, `compliance_status`, `qr_token`
)
SELECT cl.`id`, c.`id`, s.`id`, at.`id`, a.`code`, a.`name`, at.`name`, '', '', '',
  a.`location`, a.`description`, a.`attributes`, s.`latitude`, s.`longitude`,
  'regulatory', 'attention', a.`control_family`, a.`frequency`, 'unknown', a.`qr_token`
FROM `companies` c
JOIN `clients` cl ON cl.`external_key` = 'caetano-sn-main-contact'
JOIN (
  SELECT 'CAE-EXT-001' code, 'Extincteur 1' name, 'EXTINCTEUR' type_code, 'caetano-sn-site-renault' site_key, 'Atelier Renault / Isuzu' location, 'Actif repris des références fournies par EEG. Agent, capacité et numéro de série à relever sur site.' description, '{"Agent extincteur":"À relever","Capacité":"À relever","Classe de feu":"À relever"}' attributes, 'fire_safety' control_family, 12 frequency, 'caetano-ext-001-2026' qr_token
  UNION ALL SELECT 'CAE-EXT-2C-M3','Extincteur 2C/M3','EXTINCTEUR','caetano-sn-site-hyundai','Atelier Hyundai / BAIC','Actif repris des références fournies par EEG. Caractéristiques à relever sur site.','{"Agent extincteur":"À relever","Capacité":"À relever"}','fire_safety',12,'caetano-ext-2c-m3-2026'
  UNION ALL SELECT 'CAE-EXT-2D-M4','Extincteur 2D/M4','EXTINCTEUR','caetano-sn-site-isuzu','Atelier Isuzu','Actif repris des références fournies par EEG. Caractéristiques à relever sur site.','{"Agent extincteur":"À relever","Capacité":"À relever"}','fire_safety',12,'caetano-ext-2d-m4-2026'
  UNION ALL SELECT 'CAE-EXT-34B','Extincteur 34B','EXTINCTEUR','caetano-sn-site-parts','Caetano Parts','Actif repris des références fournies par EEG. Caractéristiques à relever sur site.','{"Agent extincteur":"À relever","Capacité":"À relever"}','fire_safety',12,'caetano-ext-34b-2026'
  UNION ALL SELECT 'CAE-BP1','Pont élévateur à 2 colonnes BP1','PONT-ELEVATEUR','caetano-sn-site-hyundai','Atelier Hyundai / BAIC','Actif repris des références fournies par EEG. Marque, capacité et série à confirmer sur site.','{"Nombre de colonnes":"2","Capacité (kg)":"À relever"}','vgp_lifting',12,'caetano-bp1-2026'
  UNION ALL SELECT 'CAE-BP7','Pont élévateur à ciseaux BP7','PONT-ELEVATEUR','caetano-sn-site-renault','Atelier Renault','Actif repris des références fournies par EEG. Caractéristiques à confirmer sur site.','{"Technologie":"Ciseaux","Capacité (kg)":"À relever"}','vgp_lifting',12,'caetano-bp7-2026'
  UNION ALL SELECT 'CAE-C-B','Compresseur C/B','COMPRESSEUR','caetano-sn-site-main','Local compresseur','Actif repris des références fournies par EEG. Pression, volume et série à confirmer sur site.','{"Pression maximale (bar)":"À relever","Volume du réservoir (L)":"À relever"}','vgp_pressure',12,'caetano-compresseur-cb-2026'
  UNION ALL SELECT 'CAE-P1','Pont élévateur P1','PONT-ELEVATEUR','caetano-sn-site-hyundai','Atelier Hyundai / BAIC','Pont deux colonnes repris du parc EEG. Caractéristiques à confirmer.','{"Nombre de colonnes":"2"}','vgp_lifting',12,'caetano-p1-2026'
  UNION ALL SELECT 'CAE-P2','Pont élévateur P2','PONT-ELEVATEUR','caetano-sn-site-hyundai','Atelier Hyundai / BAIC','Pont quatre colonnes repris du parc EEG. Caractéristiques à confirmer.','{"Nombre de colonnes":"4"}','vgp_lifting',12,'caetano-p2-2026'
  UNION ALL SELECT 'CAE-P3','Pont élévateur P3','PONT-ELEVATEUR','caetano-sn-site-ford','Atelier Ford','Pont deux colonnes repris du parc EEG. Caractéristiques à confirmer.','{"Nombre de colonnes":"2"}','vgp_lifting',12,'caetano-p3-2026'
  UNION ALL SELECT 'CAE-P4','Pont élévateur P4','PONT-ELEVATEUR','caetano-sn-site-ford','Atelier Ford','Pont deux colonnes repris du parc EEG. Caractéristiques à confirmer.','{"Nombre de colonnes":"2"}','vgp_lifting',12,'caetano-p4-2026'
  UNION ALL SELECT 'CAE-P5','Pont élévateur P5','PONT-ELEVATEUR','caetano-sn-site-renault','Atelier Renault','Pont deux colonnes repris du parc EEG. Caractéristiques à confirmer.','{"Nombre de colonnes":"2"}','vgp_lifting',12,'caetano-p5-2026'
  UNION ALL SELECT 'CAE-P6','Pont élévateur P6','PONT-ELEVATEUR','caetano-sn-site-renault','Atelier Renault','Pont quatre colonnes repris du parc EEG. Caractéristiques à confirmer.','{"Nombre de colonnes":"4"}','vgp_lifting',12,'caetano-p6-2026'
  UNION ALL SELECT 'CAE-P7','Pont élévateur P7','PONT-ELEVATEUR','caetano-sn-site-isuzu','Atelier Isuzu','Pont deux colonnes repris du parc EEG. Caractéristiques à confirmer.','{"Nombre de colonnes":"2"}','vgp_lifting',12,'caetano-p7-2026'
  UNION ALL SELECT 'CAE-P8','Pont élévateur P8','PONT-ELEVATEUR','caetano-sn-site-isuzu','Atelier Isuzu','Pont deux colonnes repris du parc EEG. Caractéristiques à confirmer.','{"Nombre de colonnes":"2"}','vgp_lifting',12,'caetano-p8-2026'
  UNION ALL SELECT 'CAE-P9','Pont élévateur P9','PONT-ELEVATEUR','caetano-sn-site-express','Caetano Express','Pont deux colonnes repris du parc EEG. Caractéristiques à confirmer.','{"Nombre de colonnes":"2"}','vgp_lifting',12,'caetano-p9-2026'
  UNION ALL SELECT 'CAE-CAB-PEINT-01','Cabine de peinture principale','CABINE-PEINTURE','caetano-sn-site-main','Atelier collision & carrosserie','Fiche d’inventaire créée à la demande de EEG. Marque, modèle, série et mesures à confirmer avant contrôle.','{"Dimensions":"À relever","Débit d’air":"À relever","Type de filtration":"À relever"}','hse_equipment',6,'caetano-cabine-peinture-01-2026'
  UNION ALL SELECT 'CAE-GE-SEC-01','Groupe électrogène de secours','GROUPE-ELECTROGENE','caetano-sn-site-main','Local énergie','Fiche d’inventaire créée à la demande de EEG. Puissance, marque, série et compteur à confirmer.','{"Puissance (kVA)":"À relever","Carburant":"À relever","Compteur horaire":"À relever"}','electrical',6,'caetano-groupe-electrogene-01-2026'
  UNION ALL SELECT 'CAE-BAT-ATELIER-01','Bâtiment ateliers & après-vente','BATIMENT','caetano-sn-site-main','Centre multimarque','Fiche d’infrastructure créée à la demande de EEG. Surface, année et plans à compléter.','{"Surface (m²)":"À relever","Usage":"Ateliers et service après-vente"}','building',12,'caetano-batiment-ateliers-2026'
) a
JOIN `asset_types` at ON at.`company_id` = c.`id` AND at.`code` = a.`type_code`
JOIN `client_sites` s ON s.`external_key` = a.`site_key`
WHERE c.`external_key` = 'caetano-sn-public'
AND NOT EXISTS (
  SELECT 1 FROM `maintenance_assets` x
  WHERE x.`company_id` = c.`id` AND x.`unique_code` = a.`code`
);--> statement-breakpoint

INSERT INTO `asset_maintenance_plans` (`asset_id`, `name`, `trigger_type`, `interval_value`, `interval_unit`, `next_due_date`, `template_id`)
SELECT a.`id`, 'Contrôle périodique · ' || a.`name`, 'time', t.`validity_months`, 'months', '', t.`id`
FROM `maintenance_assets` a
JOIN `asset_types` at ON at.`id` = a.`asset_type_id`
JOIN `inspection_templates` t ON t.`code` = CASE at.`code`
  WHEN 'PONT-ELEVATEUR' THEN 'CAE-PONT-LEVAGE'
  WHEN 'COMPRESSEUR' THEN 'CAE-COMPRESSEUR'
  WHEN 'CABINE-PEINTURE' THEN 'CAE-CABINE-PEINTURE'
  WHEN 'GROUPE-ELECTROGENE' THEN 'CAE-GROUPE-ELECTROGENE'
  WHEN 'BATIMENT' THEN 'CAE-BATIMENT'
  WHEN 'EXTINCTEUR' THEN 'CAE-EXTINCTEUR' END
JOIN `companies` c ON c.`id` = a.`company_id`
WHERE c.`external_key` = 'caetano-sn-public'
AND NOT EXISTS (SELECT 1 FROM `asset_maintenance_plans` p WHERE p.`asset_id` = a.`id`);--> statement-breakpoint

INSERT INTO `deals` (`client_id`, `title`, `stage`, `value_xof`, `next_action`)
SELECT cl.`id`, 'Programme pilote de contrôle du parc Caetano', 'won', 0,
  'Remplacer le scénario pilote par le devis contractuel signé et les montants réels.'
FROM `clients` cl WHERE cl.`external_key` = 'caetano-sn-main-contact'
AND NOT EXISTS (SELECT 1 FROM `deals` WHERE `title` = 'Programme pilote de contrôle du parc Caetano');--> statement-breakpoint

INSERT INTO `documents` (
  `company_id`, `client_id`, `deal_id`, `kind`, `number`, `title`, `status`,
  `subtotal_xof`, `vat_xof`, `total_xof`, `deposit_percent`, `due_date`, `notes`,
  `decided_at`, `payment_token`
)
SELECT c.`id`, cl.`id`, d.`id`, 'quote', 'DEV-CAE-PILOTE-2026-001',
  'Inventaire, QR codes et contrôles périodiques du parc · scénario pilote',
  'accepted', 0, 0, 0, 0, '',
  'SCÉNARIO PILOTE NON CONTRACTUEL. Cette pièce démontre la traçabilité devis → acceptation → intervention → facture. Remplacer le signataire, les lignes, les prix, les dates et la pièce signée par le devis réel avant toute utilisation commerciale.',
  '2026-07-18T00:00:00.000Z', 'caetano-quote-pilot-payment-token'
FROM `companies` c
JOIN `clients` cl ON cl.`external_key` = 'caetano-sn-main-contact'
JOIN `deals` d ON d.`title` = 'Programme pilote de contrôle du parc Caetano'
WHERE c.`external_key` = 'caetano-sn-public'
AND NOT EXISTS (SELECT 1 FROM `documents` WHERE `number` = 'DEV-CAE-PILOTE-2026-001');--> statement-breakpoint

INSERT INTO `document_lines` (`document_id`, `description`, `quantity`, `unit`, `unit_price_xof`, `vat_rate`, `line_total_xof`, `sort_order`)
SELECT d.`id`, l.`description`, l.`quantity`, l.`unit`, 0, 18, 0, l.`sort_order`
FROM `documents` d
JOIN (
  SELECT 'Inventaire terrain, identification et création des fiches actifs' description, 19 quantity, 'actif' unit, 1 sort_order
  UNION ALL SELECT 'Génération et pose des QR codes / macarons', 19, 'actif', 2
  UNION ALL SELECT 'Paramétrage des checklists adaptées aux six familles d’actifs', 6, 'modèle', 3
  UNION ALL SELECT 'Contrôles périodiques et rapports numériques signés', 1, 'forfait', 4
) l
WHERE d.`number` = 'DEV-CAE-PILOTE-2026-001'
AND NOT EXISTS (SELECT 1 FROM `document_lines` x WHERE x.`document_id` = d.`id`);--> statement-breakpoint

INSERT OR IGNORE INTO `quote_decisions` (
  `document_id`, `decision`, `signer_name`, `signer_email`, `comment`, `decided_at`
)
SELECT `id`, 'accepted', 'Validation pilote à remplacer', '',
  'Décision de démonstration non contractuelle créée pour matérialiser le workflow demandé.',
  '2026-07-18T00:00:00.000Z'
FROM `documents` WHERE `number` = 'DEV-CAE-PILOTE-2026-001';--> statement-breakpoint

INSERT INTO `projects` (`company_id`, `client_id`, `name`, `status`, `progress`, `budget_xof`, `cost_xof`, `manager`, `deadline`)
SELECT c.`id`, cl.`id`, 'Programme pilote de contrôle du parc Caetano', 'active', 20, 0, 0,
  'Équipe Exploit Engineering', ''
FROM `companies` c JOIN `clients` cl ON cl.`external_key` = 'caetano-sn-main-contact'
WHERE c.`external_key` = 'caetano-sn-public'
AND NOT EXISTS (SELECT 1 FROM `projects` WHERE `name` = 'Programme pilote de contrôle du parc Caetano');--> statement-breakpoint

INSERT INTO `interventions` (
  `company_id`, `client_id`, `site_id`, `project_id`, `asset_id`, `title`,
  `intervention_type`, `status`, `priority`, `technician`, `scheduled_at`, `site`, `report`
)
SELECT c.`id`, cl.`id`, s.`id`, p.`id`, a.`id`,
  'INT-PILOTE-CAE-2026-001 · Préparation VGP pont élévateur BP1',
  'vgp', 'completed', 'normal', 'Équipe EEG · scénario pilote',
  '2026-07-18T08:00:00.000Z', s.`name`,
  'RAPPORT PILOTE NON CONTRACTUEL. La fiche, la checklist et le rapport ont été générés pour démontrer le workflow. Aucun verdict réglementaire réel n’est émis : tous les points restent à contrôler physiquement, documenter, signer et verrouiller par un technicien habilité.'
FROM `companies` c
JOIN `clients` cl ON cl.`external_key` = 'caetano-sn-main-contact'
JOIN `client_sites` s ON s.`external_key` = 'caetano-sn-site-hyundai'
JOIN `projects` p ON p.`name` = 'Programme pilote de contrôle du parc Caetano'
JOIN `maintenance_assets` a ON a.`company_id` = c.`id` AND a.`unique_code` = 'CAE-BP1'
WHERE c.`external_key` = 'caetano-sn-public'
AND NOT EXISTS (SELECT 1 FROM `interventions` WHERE `title` LIKE 'INT-PILOTE-CAE-2026-001%');--> statement-breakpoint

INSERT INTO `inspection_runs` (
  `intervention_id`, `asset_id`, `template_id`, `status`, `verdict`, `inspector_name`,
  `started_at`, `completed_at`, `next_due_date`, `report_hash`
)
SELECT i.`id`, a.`id`, t.`id`, 'completed', 'pending',
  'Scénario pilote · contrôleur à renseigner', '2026-07-18T08:00:00.000Z',
  '2026-07-18T09:00:00.000Z', '', 'DEMO-NON-CONTRACTUEL-CAE-BP1'
FROM `interventions` i
JOIN `maintenance_assets` a ON a.`id` = i.`asset_id`
JOIN `inspection_templates` t ON t.`code` = 'CAE-PONT-LEVAGE'
WHERE i.`title` LIKE 'INT-PILOTE-CAE-2026-001%'
AND NOT EXISTS (SELECT 1 FROM `inspection_runs` r WHERE r.`intervention_id` = i.`id`);--> statement-breakpoint

INSERT OR IGNORE INTO `inspection_responses` (`run_id`, `item_id`, `result`, `observation`)
SELECT r.`id`, ti.`id`, 'na',
  'À contrôler sur site. Réponse initiale de démonstration sans valeur réglementaire.'
FROM `inspection_runs` r
JOIN `inspection_template_items` ti ON ti.`template_id` = r.`template_id`
JOIN `interventions` i ON i.`id` = r.`intervention_id`
WHERE i.`title` LIKE 'INT-PILOTE-CAE-2026-001%';--> statement-breakpoint

INSERT INTO `documents` (
  `company_id`, `client_id`, `deal_id`, `kind`, `number`, `title`, `status`,
  `subtotal_xof`, `vat_xof`, `total_xof`, `deposit_percent`, `due_date`, `notes`,
  `payment_token`
)
SELECT q.`company_id`, q.`client_id`, q.`deal_id`, 'invoice', 'FAC-CAE-PILOTE-2026-001',
  'Facture liée au programme pilote Caetano', 'issued', 0, 0, 0, 0, '',
  'SCÉNARIO PILOTE NON CONTRACTUEL. Facture à remplacer par la facture réelle issue du devis signé. Aucun montant n’est exigible sur cette pièce.',
  'caetano-invoice-pilot-payment-token'
FROM `documents` q WHERE q.`number` = 'DEV-CAE-PILOTE-2026-001'
AND NOT EXISTS (SELECT 1 FROM `documents` WHERE `number` = 'FAC-CAE-PILOTE-2026-001');--> statement-breakpoint

INSERT INTO `document_lines` (`document_id`, `description`, `quantity`, `unit`, `unit_price_xof`, `vat_rate`, `line_total_xof`, `sort_order`)
SELECT f.`id`, ql.`description`, ql.`quantity`, ql.`unit`, 0, ql.`vat_rate`, 0, ql.`sort_order`
FROM `documents` f
JOIN `documents` q ON q.`number` = 'DEV-CAE-PILOTE-2026-001'
JOIN `document_lines` ql ON ql.`document_id` = q.`id`
WHERE f.`number` = 'FAC-CAE-PILOTE-2026-001'
AND NOT EXISTS (SELECT 1 FROM `document_lines` x WHERE x.`document_id` = f.`id`);--> statement-breakpoint

INSERT INTO `intervention_documents` (`intervention_id`, `document_id`)
SELECT i.`id`, d.`id`
FROM `interventions` i
JOIN `documents` d ON d.`number` IN ('DEV-CAE-PILOTE-2026-001','FAC-CAE-PILOTE-2026-001')
WHERE i.`title` LIKE 'INT-PILOTE-CAE-2026-001%'
AND NOT EXISTS (
  SELECT 1 FROM `intervention_documents` x
  WHERE x.`intervention_id` = i.`id` AND x.`document_id` = d.`id`
);--> statement-breakpoint

INSERT INTO `audit_events` (`entity_type`, `entity_id`, `action`, `actor`, `metadata_json`)
SELECT 'company', c.`id`, 'public_profile_enriched', 'eeg-data-import',
  '{"source":"https://www.caetano.sn","verifiedAt":"2026-07-18","scope":"identity, sites, services, brands"}'
FROM `companies` c WHERE c.`external_key` = 'caetano-sn-public';--> statement-breakpoint

INSERT INTO `audit_events` (`entity_type`, `entity_id`, `action`, `actor`, `metadata_json`)
SELECT 'document', d.`id`, 'pilot_workflow_created', 'eeg-data-import',
  '{"nonContractual":true,"chain":"quote_accepted_to_intervention_to_invoice"}'
FROM `documents` d WHERE d.`number` = 'DEV-CAE-PILOTE-2026-001';
