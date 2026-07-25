export const COMPANY_PERMISSIONS = [
  ["company.identity.read", "Consulter l’identité de l’entreprise", "Entreprise"],
  ["company.identity.write", "Modifier l’identité et le logo", "Entreprise"],
  ["company.organization.read", "Consulter sites et organisation", "Organisation"],
  ["company.organization.write", "Gérer sites et départements", "Organisation"],
  ["company.processes.read", "Consulter les processus", "Management"],
  ["company.processes.write", "Gérer les processus et leurs interactions", "Management"],
  ["company.users.read", "Consulter les utilisateurs et rôles", "Administration"],
  ["company.users.manage", "Inviter, suspendre et habiliter les utilisateurs", "Administration"],
  ["admin.audit.read", "Consulter le journal d’audit", "Administration"],
  ["crm.read", "Consulter clients et contacts", "CRM"],
  ["crm.write", "Gérer clients et contacts", "CRM"],
  ["sales.read", "Consulter devis, factures et paiements", "Ventes"],
  ["sales.write", "Créer et modifier les documents commerciaux", "Ventes"],
  ["sales.approve", "Valider les offres et remises", "Ventes"],
  ["projects.read", "Consulter les projets", "Projets"],
  ["projects.write", "Gérer projets, tâches et budgets", "Projets"],
  ["interventions.read", "Consulter le planning et les interventions", "Interventions"],
  ["interventions.write", "Planifier et affecter les interventions", "Interventions"],
  ["interventions.execute", "Exécuter checklists, GPS et rapports", "Interventions"],
  ["maintenance.read", "Consulter les actifs et échéances", "Maintenance"],
  ["maintenance.write", "Gérer actifs, plans et contrôles", "Maintenance"],
  ["purchases.read", "Consulter achats et prestataires externes", "Achats"],
  ["purchases.write", "Gérer consultations, fournisseurs et contrôles", "Achats"],
  ["purchases.evaluate", "Évaluer les offres et les prestataires", "Achats"],
  ["purchases.approve", "Attribuer les consultations et qualifier les prestataires", "Achats"],
  ["documents.read", "Consulter les pièces jointes", "Documents"],
  ["documents.write", "Déposer et classer les documents", "Documents"],
  ["finance.read", "Consulter les données financières", "Finance"],
  ["finance.write", "Gérer règlements et comptabilité", "Finance"],
  ["hse.read", "Consulter HSE et qualité", "QHSE"],
  ["hse.write", "Gérer incidents, audits et actions", "QHSE"],
] as const;

export type CompanyPermission = (typeof COMPANY_PERMISSIONS)[number][0];

const all = COMPANY_PERMISSIONS.map(([key]) => key);
const readOnly = all.filter((key) => key.endsWith(".read"));

export const DEFAULT_COMPANY_ROLES = [
  {
    code: "company_admin",
    name: "Administrateur entreprise",
    description: "Administration complète du compte, des utilisateurs et des opérations.",
    permissions: all,
  },
  {
    code: "direction",
    name: "Direction",
    description: "Pilotage global, validation commerciale et lecture de l’audit.",
    permissions: [
      ...readOnly,
      "sales.approve",
      "projects.write",
      "finance.write",
      "purchases.evaluate",
      "purchases.approve",
    ],
  },
  {
    code: "qhse_manager",
    name: "Responsable QHSE",
    description: "Processus, contrôles, HSE, documents et rapports réglementaires.",
    permissions: [
      "company.identity.read", "company.organization.read", "company.processes.read",
      "company.processes.write", "crm.read", "projects.read", "interventions.read",
      "interventions.execute", "maintenance.read", "maintenance.write",
      "purchases.read", "purchases.evaluate",
      "documents.read", "documents.write", "hse.read", "hse.write", "admin.audit.read",
    ],
  },
  {
    code: "operations_manager",
    name: "Responsable opérations",
    description: "Planification, projets, maintenance et interventions.",
    permissions: [
      "company.identity.read", "company.organization.read", "crm.read", "projects.read",
      "projects.write", "interventions.read", "interventions.write", "interventions.execute",
      "maintenance.read", "maintenance.write", "purchases.read", "purchases.write",
      "purchases.evaluate", "documents.read", "documents.write",
    ],
  },
  {
    code: "technician",
    name: "Technicien",
    description: "Accès terrain limité aux interventions et actifs affectés.",
    permissions: [
      "company.identity.read", "company.organization.read", "crm.read",
      "interventions.read", "interventions.execute", "maintenance.read",
      "purchases.read", "documents.read", "documents.write", "hse.read",
    ],
  },
  {
    code: "client_viewer",
    name: "Lecteur client",
    description: "Consultation sécurisée des projets, interventions et documents.",
    permissions: [
      "company.identity.read", "company.organization.read", "company.processes.read",
      "crm.read", "sales.read", "projects.read", "interventions.read",
      "maintenance.read", "purchases.read", "documents.read", "hse.read",
    ],
  },
] as const;
