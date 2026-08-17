"use client";

import {
  FormEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  flushOperations,
  offlineQueueChangedEvent,
  queueOperation,
  queuedOperations,
} from "../../lib/offline";
import {
  AppSkeleton,
  Command,
  CommandPalette,
  Pagination,
  SortHeader,
  SortState,
  ToastStack,
  sortRows,
  searchToRoute,
  useModalA11y,
  usePreferences,
  useToasts,
  useUrlRoute,
} from "./ux";
import CompanyAdminPanel from "./CompanyAdminPanel";
import AssetManagement from "./AssetManagement";
import StandardsCompliance from "./StandardsCompliance";
import ProcurementCompliance from "./ProcurementCompliance";
import CriticalRiskManagement from "./CriticalRiskManagement";
import IntegratedManagementSuite from "./IntegratedManagementSuite";

type Client = {
  id: number;
  companyId: number | null;
  name: string;
  company: string;
  jobTitle: string;
  email: string;
  secondaryEmail: string;
  phone: string;
  status: string;
};
type Deal = {
  id: number;
  clientId: number;
  title: string;
  stage: string;
  valueXof: number;
  nextAction: string;
};
type Document = {
  id: number;
  sourceDocumentId: number | null;
  companyId: number | null;
  clientId: number;
  dealId: number | null;
  kind: string;
  number: string;
  title: string;
  status: string;
  subtotalXof: number;
  vatXof: number;
  totalXof: number;
  depositPercent: number;
  dueDate: string;
  notes: string;
  paymentToken: string;
  decidedAt: string;
  rejectionReason: string;
};
type Project = {
  id: number;
  companyId: number | null;
  clientId: number;
  name: string;
  status: string;
  progress: number;
  budgetXof: number;
  costXof: number;
  manager: string;
  deadline: string;
};
type TenantOption = {
  id: number;
  name: string;
  legalName: string;
  category: string;
  industry: string;
  status: string;
};
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
type SearchResult = {
  id: string;
  module: string;
  kind: string;
  title: string;
  detail: string;
  term: string;
};
type Store = {
  companies: Row[];
  clients: Client[];
  clientSites: Row[];
  deals: Deal[];
  documents: Document[];
  payments: Row[];
  quoteRequests: Row[];
  projects: Project[];
  tasks: Row[];
  interventions: Row[];
  assets: Row[];
  inventory: Row[];
  tickets: Row[];
  hseEvents: Row[];
  suppliers: Row[];
  salesOrders: Row[];
  purchaseOrders: Row[];
  employees: Row[];
  leaveRequests: Row[];
  timeEntries: Row[];
  qualityRecords: Row[];
  fleetVehicles: Row[];
  expenses: Row[];
  workOrders: Row[];
  ledgerAccounts: Row[];
  journalEntries: Row[];
  journalLines: Row[];
  interventionDocuments: Row[];
  documentLines: Row[];
  quoteDecisions: Row[];
  syncConnectors: Row[];
  syncRuns: Row[];
  exportJobs: Row[];
  access: {
    isSuperAdmin: boolean;
    memberships: Array<{
      companyId: number;
      roleName: string;
      permissions: string[];
    }>;
  };
  scope: {
    mode: "network" | "tenant";
    activeCompanyId: number | null;
  };
  tenantOptions: TenantOption[];
};
type Row = Record<string, string | number | null> & { id: number };
type Option = [string, string];
type Field = {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  options?: Option[];
  rows?: number;
  defaultValue?: string;
};
type FormConfig = {
  title: string;
  action: string;
  submit: string;
  fields: Field[];
};
type ModuleTab = { id: string; label: string; count?: number };

const blank: Store = {
  companies: [],
  clients: [],
  clientSites: [],
  deals: [],
  documents: [],
  payments: [],
  quoteRequests: [],
  projects: [],
  tasks: [],
  interventions: [],
  assets: [],
  inventory: [],
  tickets: [],
  hseEvents: [],
  suppliers: [],
  salesOrders: [],
  purchaseOrders: [],
  employees: [],
  leaveRequests: [],
  timeEntries: [],
  qualityRecords: [],
  fleetVehicles: [],
  expenses: [],
  workOrders: [],
  ledgerAccounts: [],
  journalEntries: [],
  journalLines: [],
  interventionDocuments: [],
  documentLines: [],
  quoteDecisions: [],
  syncConnectors: [],
  syncRuns: [],
  exportJobs: [],
  access: { isSuperAdmin: false, memberships: [] },
  scope: { mode: "tenant", activeCompanyId: null },
  tenantOptions: [],
};
const location = {
  origin: "https://exploit-engineering.nordikperform.chatgpt.site",
};
const money = (n: unknown) => `${Number(n || 0).toLocaleString("fr-FR")} FCFA`;
const label = (value: unknown) => String(value || "—").replaceAll("_", " ");
const byId = <T extends { id: number }>(rows: T[], id: unknown) =>
  rows.find((row) => row.id === Number(id));

const modules = [
  ["home", "Applications", "▦"],
  ["dashboard", "Direction", "⌂"],
  ["crm", "CRM", "◇"],
  ["sales", "Ventes", "▧"],
  ["purchases", "Achats", "⇄"],
  ["projects", "Projets", "◫"],
  ["field", "Interventions", "⌖"],
  ["maintenance", "Maintenance", "⚙"],
  ["production", "Production", "◈"],
  ["stock", "Stock", "▤"],
  ["finance", "Finance", "◎"],
  ["hr", "RH & temps", "♙"],
  ["quality", "Qualité", "✓"],
  ["hse", "HSE", "△"],
  ["fleet", "Parc", "▱"],
  ["support", "SAV", "!"],
  ["datahub", "Data Hub", "↻"],
  ["assistant", "EEG AI", "✦"],
] as const;

const moduleGroups = [
  { label: "Pilotage", ids: ["home", "dashboard", "quality", "datahub", "assistant"] },
  { label: "HSE", ids: ["hse"] },
  { label: "Opérations & actifs", ids: ["projects", "field", "maintenance", "production", "stock", "fleet"] },
  { label: "Capital humain", ids: ["hr"] },
  { label: "Gestion & support", ids: ["crm", "sales", "purchases", "finance", "support"] },
] as const;

function VectorIcon({ name }: { name: string }) {
  const common = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (name) {
    case "home": return <svg {...common}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>;
    case "hse-risks": case "hse": return <svg {...common}><path d="M12 3 4.5 6v5.5c0 4.7 3 8.2 7.5 9.5 4.5-1.3 7.5-4.8 7.5-9.5V6L12 3Z"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>;
    case "hse-chemicals": return <svg {...common}><path d="M9 3h6"/><path d="M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M8 15h8"/></svg>;
    case "hse-events": return <svg {...common}><path d="M8.5 3h7L21 8.5v7L15.5 21h-7L3 15.5v-7L8.5 3Z"/><path d="M12 7v6"/><path d="M12 17h.01"/></svg>;
    case "hse-visits": return <svg {...common}><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5"/><path d="m8.5 11 1.5 1.5 3-3"/><path d="M8.5 16h7"/></svg>;
    case "hse-emergency": return <svg {...common}><path d="M6 18v-5a6 6 0 0 1 12 0v5"/><path d="M4 18h16v3H4z"/><path d="M12 2v3M4.9 5.9l2.2 2.2M19.1 5.9l-2.2 2.2"/></svg>;
    case "hse-ppe": return <svg {...common}><circle cx="12" cy="8" r="4"/><path d="M8.5 11 7 21l5-3 5 3-1.5-10"/></svg>;
    case "hse-permits": case "sales": return <svg {...common}><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>;
    case "hse-hazop": case "projects": return <svg {...common}><rect x="3" y="4" width="7" height="7" rx="1"/><rect x="14" y="13" width="7" height="7" rx="1"/><path d="M10 7.5h4v9h-4"/></svg>;
    case "field": return <svg {...common}><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="8"/></svg>;
    case "maintenance": case "production": return <svg {...common}><circle cx="12" cy="12" r="3"/><path d="M19 15.5 21 17l-4 4-1.5-2a8 8 0 0 1-3.5 1l-1 2H6l-.5-2.5A8 8 0 0 1 3 17l1.5-2A8 8 0 0 1 4 11L2 9l4-4 2 1.5A8 8 0 0 1 11 5l1-3h4l.5 3a8 8 0 0 1 3 2L22 8v5l-3 1a8 8 0 0 1 0 1.5Z"/></svg>;
    case "crm": case "hr": return <svg {...common}><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2"/><path d="M3 20a6 6 0 0 1 12 0M14 16a5 5 0 0 1 7 4"/></svg>;
    case "stock": case "purchases": return <svg {...common}><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></svg>;
    case "finance": return <svg {...common}><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M7 15h4"/></svg>;
    case "quality": return <svg {...common}><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></svg>;
    case "fleet": return <svg {...common}><path d="M5 17h14l-1.5-7h-11L5 17ZM7 10l2-4h6l2 4"/><circle cx="8" cy="18" r="1.5"/><circle cx="16" cy="18" r="1.5"/></svg>;
    case "datahub": return <svg {...common}><ellipse cx="12" cy="5" rx="7" ry="3"/><path d="M5 5v7c0 1.7 3.1 3 7 3s7-1.3 7-3V5M5 12v7c0 1.7 3.1 3 7 3s7-1.3 7-3v-7"/></svg>;
    case "assistant": return <svg {...common}><path d="m12 3 1.2 4.8L18 9l-4.8 1.2L12 15l-1.2-4.8L6 9l4.8-1.2L12 3ZM19 15l.6 2.4L22 18l-2.4.6L19 21l-.6-2.4L16 18l2.4-.6L19 15Z"/></svg>;
    default: return <svg {...common}><circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8v8"/></svg>;
  }
}

const hseSidebarItems = [
  { id: "hse-risks", label: "Risques SST", icon: "△" },
  { id: "hse-chemicals", label: "Produits chimiques", icon: "⚗" },
  { id: "hse-events", label: "Événements SSE", icon: "!" },
] as const;
const hsePlanItems = [
  { id: "hse-permits", label: "PTW — Permis de Travail", icon: "▧" },
  { id: "hse-hira", label: "HIRA", icon: "△" },
  { id: "hse-hazop", label: "HAZOP", icon: "⌬" },
  { id: "hse-fmea", label: "AMDEC / FMEA", icon: "⚙" },
  { id: "hse-moc", label: "Management of Change", icon: "↻" },
  { id: "hse-bowtie", label: "Bowtie", icon: "◇" },
  { id: "hse-duerp", label: "DUERP", icon: "▤" },
] as const;
const hseSidebarTail = [
  { id: "hse-visits", label: "Visites SSE", icon: "▣" },
  { id: "hse-emergency", label: "Tests situation urgence", icon: "⌁" },
  { id: "hse-ppe", label: "EPI & Habilitations", icon: "♢" },
] as const;

const tenantModuleIds = new Set([
  "home",
  "dashboard",
  "crm",
  "sales",
  "purchases",
  "projects",
  "field",
  "maintenance",
  "stock",
  "finance",
  "quality",
  "hse",
  "support",
]);

const tenantActionIds = new Set([
  "client",
  "site",
  "deal",
  "salesOrder",
  "document",
  "project",
  "task",
  "intervention",
  "expense",
  "quality",
  "hse",
  "ticket",
  "supplier",
  "purchaseOrder",
  "inventory",
]);

const moduleCopy: Record<string, [string, string]> = {
  home: [
    "Applications EEG",
    "Un système métier unifié, organisé par processus",
  ],
  dashboard: [
    "Cockpit de direction",
    "Vision consolidée des ventes, opérations, finances et risques",
  ],
  crm: [
    "CRM & relation client",
    "Prospects, clients, opportunités et demandes web",
  ],
  sales: [
    "Ventes & facturation",
    "Un flux continu du devis au règlement, sans ressaisie",
  ],
  purchases: [
    "Achats & fournisseurs",
    "Fournisseurs, engagements et réceptions",
  ],
  projects: [
    "Gestion de projets",
    "Budgets, avancement, tâches, charges et échéances",
  ],
  field: [
    "Interventions terrain",
    "Planification, affectation et suivi opérationnel",
  ],
  maintenance: [
    "Actifs & maintenance",
    "Cycle de vie, inspections, anomalies et maintenance préventive",
  ],
  production: [
    "Ordres de travail",
    "Fabrication, préparation et exécution des ouvrages",
  ],
  stock: [
    "Stocks & consommables",
    "Disponibilités, emplacements et seuils d’alerte",
  ],
  finance: [
    "Pilotage financier",
    "Encaissements, dépenses, facturation et marges",
  ],
  hr: [
    "Ressources humaines",
    "Collaborateurs, congés, qualifications et temps",
  ],
  quality: [
    "Qualité & conformité",
    "Inspections, non-conformités et actions correctives",
  ],
  hse: [
    "HSE & risques critiques",
    "Prévenir les événements à conséquences majeures par la maîtrise des contrôles critiques",
  ],
  fleet: ["Parc automobile", "Affectations, disponibilité et entretiens"],
  support: [
    "Service après-vente",
    "Tickets, priorités, affectations et résolution",
  ],
  datahub: [
    "Data Hub & exports",
    "Synchronisations incrémentales, traçabilité et données décisionnelles",
  ],
  assistant: [
    "Assistant EEG AI",
    "Analyse opérationnelle sécurisée à partir des indicateurs de la plateforme",
  ],
};

/* Sections de navigation interne des modules trop denses.
   HSE aligne le cycle PDCA d'ISO 45001 — évaluer, exécuter, contrôler,
   réagir — qui est la façon dont un responsable HSE raisonne réellement.
   Un module absent de cette table garde sa barre d'onglets simple. */
const moduleTabSections: Record<string, Array<{ label: string; ids: string[] }>> = {
  hse: [
    { label: "Pilotage", ids: ["hse-suite", "crm-overview", "reference-system"] },
    { label: "Évaluer", ids: ["hse-risks", "mue", "hse-duerp", "controls", "hse-moc"] },
    { label: "Analyses", ids: ["hse-hira", "hse-hazop", "hse-fmea", "bowtie", "hse-bowtie"] },
    {
      label: "Exécuter",
      ids: ["hse-permits", "hse-loto", "hse-jsa", "hse-talks", "hse-ppe", "hse-chemicals", "hse-contractors"],
    },
    {
      label: "Contrôler",
      ids: ["hse-inspections", "hse-visits", "verify", "hse-observations", "hse-environment"],
    },
    {
      label: "Réagir",
      ids: ["hse-events", "overview", "critical", "closed", "incident-register", "incident-reports", "crm-actions", "hse-emergency"],
    },
  ],
  maintenance: [
    { label: "Pilotage", ids: ["performance", "coverage"] },
    { label: "Parc", ids: ["overview", "hierarchy", "connectivity", "types"] },
    { label: "Maintenance", ids: ["corrective", "schedule", "plans"] },
    { label: "Terrain", ids: ["inspections", "actions", "spares"] },
  ],
  hr: [
    { label: "Vue générale", ids: ["overview"] },
    { label: "Personnel", ids: ["employees", "contracts", "skills", "authorizations"] },
    { label: "Temps", ids: ["attendance", "leave"] },
    { label: "Cycle de vie", ids: ["recruitment", "onboarding", "offboarding"] },
    { label: "Développement", ids: ["training", "performance", "medical"] },
  ],
};

function moduleTabs(module: string, s: Store): ModuleTab[] {
  const openInterventions = s.interventions.filter(
    (row) => !["completed", "cancelled"].includes(String(row.status)),
  ).length;
  const configs: Record<string, ModuleTab[]> = {
    dashboard: [
      { id: "overview", label: "Vue générale" },
      {
        id: "operations",
        label: "Opérations",
        count:
          openInterventions +
          s.projects.filter((row) => row.status !== "completed").length,
      },
      {
        id: "alerts",
        label: "Alertes",
        count:
          s.hseEvents.filter((row) => row.status !== "closed").length +
          s.qualityRecords.filter((row) => row.status !== "closed").length,
      },
    ],
    crm: [
      { id: "overview", label: "Vue générale" },
      {
        id: "companies",
        label: "Comptes entreprise",
        count: s.companies.length,
      },
      { id: "contacts", label: "Contacts", count: s.clients.length },
      { id: "pipeline", label: "Pipeline", count: s.deals.length },
      { id: "requests", label: "Demandes web", count: s.quoteRequests.length },
    ],
    sales: [
      { id: "overview", label: "Vue générale" },
      { id: "orders", label: "Commandes", count: s.salesOrders.length },
      { id: "documents", label: "Devis & factures", count: s.documents.length },
      { id: "payments", label: "Paiements", count: s.payments.length },
    ],
    purchases: [
      { id: "overview", label: "Couverture §8.4" },
      { id: "consultations", label: "DRP & AO" },
      { id: "evaluations", label: "Évaluations" },
      {
        id: "suppliers",
        label: "Prestataires",
        count: s.suppliers.length,
      },
      { id: "risks", label: "Risques" },
      { id: "controls", label: "Contrôles" },
      { id: "evidence", label: "Preuves" },
      { id: "orders", label: "Commandes", count: s.purchaseOrders.length },
    ],
    projects: [
      { id: "overview", label: "Vue générale" },
      { id: "projects", label: "Projets", count: s.projects.length },
      {
        id: "tasks",
        label: "Tâches",
        count: s.tasks.filter((row) => row.status !== "done").length,
      },
    ],
    field: [
      { id: "overview", label: "Toutes", count: s.interventions.length },
      { id: "open", label: "À traiter", count: openInterventions },
      {
        id: "urgent",
        label: "Prioritaires",
        count: s.interventions.filter(
          (row) =>
            ["high", "critical"].includes(String(row.priority)) &&
            row.status !== "completed",
        ).length,
      },
      {
        id: "completed",
        label: "Terminées",
        count: s.interventions.filter((row) => row.status === "completed")
          .length,
      },
    ],
    maintenance: [
      { id: "overview", label: "Actifs", count: s.assets.length },
      { id: "corrective", label: "Maintenance corrective" },
      { id: "schedule", label: "Préventif & échéancier" },
      { id: "spares", label: "Pièces, stocks & achats" },
      { id: "performance", label: "KPI & TRS" },
      { id: "hierarchy", label: "Arborescence technique" },
      { id: "connectivity", label: "RFID & IoT" },
      { id: "actions", label: "Actions" },
      { id: "inspections", label: "Inspections" },
      { id: "plans", label: "Plans préventifs" },
      { id: "coverage", label: "Couverture GMAO · 100%" },
      { id: "types", label: "Paramètres" },
    ],
    production: [
      { id: "overview", label: "Tous les ordres", count: s.workOrders.length },
      {
        id: "active",
        label: "En cours",
        count: s.workOrders.filter((row) => row.status !== "completed").length,
      },
      {
        id: "completed",
        label: "Terminés",
        count: s.workOrders.filter((row) => row.status === "completed").length,
      },
    ],
    stock: [
      { id: "overview", label: "Inventaire", count: s.inventory.length },
      {
        id: "alerts",
        label: "Alertes stock",
        count: s.inventory.filter(
          (row) => Number(row.quantity) <= Number(row.minimumStock),
        ).length,
      },
    ],
    finance: [
      { id: "overview", label: "Synthèse" },
      { id: "journal", label: "Journal", count: s.journalEntries.length },
      {
        id: "accounts",
        label: "Plan de comptes",
        count: s.ledgerAccounts.length,
      },
      { id: "expenses", label: "Dépenses", count: s.expenses.length },
    ],
    hr: [
      { id: "overview", label: "Vue générale" },
      { id: "employees", label: "Collaborateurs", count: s.employees.length },
      { id: "contracts", label: "Contrats" },
      { id: "attendance", label: "Temps & présence", count: s.timeEntries.length },
      { id: "leave", label: "Congés & absences", count: s.leaveRequests.filter((row) => row.status === "pending").length },
      { id: "recruitment", label: "Recrutement" },
      { id: "onboarding", label: "Onboarding" },
      { id: "offboarding", label: "Offboarding" },
      { id: "skills", label: "Compétences" },
      { id: "training", label: "Formations" },
      { id: "performance", label: "Performance" },
      { id: "medical", label: "Santé au travail" },
      { id: "authorizations", label: "Habilitations" },
    ],
    quality: [
      {
        id: "standards",
        label: "Couverture normative",
      },
      {
        id: "overview",
        label: "Tous les contrôles",
        count: s.qualityRecords.length,
      },
      {
        id: "open",
        label: "Ouverts",
        count: s.qualityRecords.filter((row) => row.status !== "closed").length,
      },
      {
        id: "closed",
        label: "Clôturés",
        count: s.qualityRecords.filter((row) => row.status === "closed").length,
      },
    ],
    hse: [
      { id: "crm-overview", label: "CRM Cockpit" },
      { id: "mue", label: "Risques critiques" },
      { id: "bowtie", label: "Bowtie" },
      { id: "controls", label: "Contrôles critiques" },
      { id: "verify", label: "CCV Flash terrain" },
      { id: "incident-register", label: "Registre accidents" },
      { id: "incident-reports", label: "Rapports d’enquête" },
      { id: "reference-system", label: "Référentiel opérationnel" },
      { id: "crm-actions", label: "Actions & Stop Work" },
      { id: "hse-suite", label: "HSE Control Center" },
      { id: "hse-risks", label: "Risques SST" },
      { id: "hse-events", label: "Événements SSE" },
      { id: "hse-inspections", label: "Inspections" },
      { id: "hse-permits", label: "Permis de travail" },
      { id: "hse-hira", label: "HIRA" },
      { id: "hse-hazop", label: "HAZOP" },
      { id: "hse-fmea", label: "AMDEC / FMEA" },
      { id: "hse-moc", label: "Management of Change" },
      { id: "hse-bowtie", label: "Bowtie éditable" },
      { id: "hse-duerp", label: "DUERP" },
      { id: "hse-visits", label: "Visites SSE" },
      { id: "hse-loto", label: "LOTO" },
      { id: "hse-jsa", label: "JSA / Take 5" },
      { id: "hse-talks", label: "Causeries" },
      { id: "hse-observations", label: "Observations" },
      { id: "hse-chemicals", label: "Produits chimiques" },
      { id: "hse-ppe", label: "EPI" },
      { id: "hse-emergency", label: "Urgences" },
      { id: "hse-environment", label: "Environnement" },
      { id: "hse-contractors", label: "Sous-traitants" },
      { id: "overview", label: "Registre HSE", count: s.hseEvents.length },
      {
        id: "critical",
        label: "Prioritaires",
        count: s.hseEvents.filter(
          (row) =>
            ["high", "critical"].includes(String(row.severity)) &&
            row.status !== "closed",
        ).length,
      },
      {
        id: "closed",
        label: "Clôturés",
        count: s.hseEvents.filter((row) => row.status === "closed").length,
      },
    ],
    fleet: [
      { id: "overview", label: "Tout le parc", count: s.fleetVehicles.length },
      {
        id: "available",
        label: "Disponibles",
        count: s.fleetVehicles.filter((row) => row.status === "available")
          .length,
      },
      {
        id: "maintenance",
        label: "Maintenance",
        count: s.fleetVehicles.filter((row) => row.status === "maintenance")
          .length,
      },
    ],
    support: [
      { id: "overview", label: "Tous les tickets", count: s.tickets.length },
      {
        id: "open",
        label: "À traiter",
        count: s.tickets.filter(
          (row) => !["resolved", "closed"].includes(String(row.status)),
        ).length,
      },
      {
        id: "resolved",
        label: "Résolus",
        count: s.tickets.filter((row) =>
          ["resolved", "closed"].includes(String(row.status)),
        ).length,
      },
    ],
    datahub: [
      { id: "overview", label: "Vue générale" },
      { id: "architecture", label: "Architecture & CI/CD" },
      {
        id: "connectors",
        label: "Connecteurs",
        count: s.syncConnectors.length,
      },
      { id: "history", label: "Historique", count: s.syncRuns.length },
      { id: "exports", label: "Exports", count: s.exportJobs.length },
    ],
  };
  return configs[module] || [];
}

export default function EegErpApp({ userName }: { userName: string }) {
  const [store, setStore] = useState<Store>(blank);
  const [module, setModule] = useState("home");
  const [view, setView] = useState("overview");
  const [modal, setModal] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<string[]>(["Pilotage"]);
  const [hsePlansOpen, setHsePlansOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState("");
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [fieldRecord, setFieldRecord] = useState<Row | null>(null);
  const [companyRecord, setCompanyRecord] = useState<Row | null>(null);
  const [quoteClientId, setQuoteClientId] = useState<number | null>(null);
  const [quoteDealId, setQuoteDealId] = useState<number | null>(null);
  const [quoteTitle, setQuoteTitle] = useState("");
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const { toasts, push: pushToast, dismiss: dismissToast } = useToasts();
  const { theme, cycleTheme, field, toggleField } = usePreferences();
  useUrlRoute(
    useMemo(() => ({ module, view, tenant: tenantId }), [module, view, tenantId]),
    useCallback((route) => {
      setModule(route.module);
      setView(route.view);
      setTenantId(route.tenant);
      setModal(null);
    }, []),
  );
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCmdkOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 900px)");
    const adapt = (event: MediaQueryListEvent | MediaQueryList) => {
      if (event.matches) setSidebarCollapsed(true);
    };
    adapt(media);
    media.addEventListener("change", adapt);
    return () => media.removeEventListener("change", adapt);
  }, []);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const tenantQuery = tenantId
        ? `?tenantId=${encodeURIComponent(tenantId)}`
        : "";
      const r = await fetch(`/api/erp${tenantQuery}`, { cache: "no-store" });
      const b = await r.json();
      if (r.ok) {
        setStore(b);
        setError("");
      } else setError(b.error || "Chargement impossible");
    } catch {
      setOnline(false);
      setError(
        "Mode hors ligne actif. Les dernières données disponibles restent affichées.",
      );
    } finally {
      setLoading(false);
    }
  }, [tenantId]);
  const syncOffline = useCallback(async () => {
    if (!navigator.onLine) {
      setOnline(false);
      return;
    }
    setSyncing(true);
    setOnline(true);
    try {
      const result = await flushOperations();
      setPending(result.pending);
      await load();
      setLastSync(
        new Intl.DateTimeFormat("fr", {
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date()),
      );
    } finally {
      setSyncing(false);
    }
  }, [load]);
  useEffect(() => {
    const initial = setTimeout(() => void load(), 0);
    return () => clearTimeout(initial);
  }, [load]);
  useEffect(() => {
    // Hydratation depuis l'URL au montage : un lien partagé ouvre le bon écran.
    const route = searchToRoute(window.location.search);
    if (route.module && modules.some(([id]) => id === route.module)) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setModule(route.module);
      setView(route.view || (route.module === "hse" ? "crm-overview" : "overview"));
      /* eslint-enable react-hooks/set-state-in-effect */
    }
    if (route.tenant) setTenantId(route.tenant);
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator &&
        Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    setInstalled(standalone);
    const promptInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const installedApp = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };
    const onlineAgain = () => void syncOffline();
    const offline = () => setOnline(false);
    const queueChanged = (event: Event) =>
      setPending(
        Number((event as CustomEvent<{ count: number }>).detail?.count || 0),
      );
    const serviceWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type === "EEG_SYNC_REQUEST") void syncOffline();
    };
    window.addEventListener("beforeinstallprompt", promptInstall);
    window.addEventListener("appinstalled", installedApp);
    window.addEventListener("online", onlineAgain);
    window.addEventListener("offline", offline);
    window.addEventListener(offlineQueueChangedEvent, queueChanged);
    navigator.serviceWorker?.addEventListener("message", serviceWorkerMessage);
    const initial = setTimeout(() => {
      setOnline(navigator.onLine);
      setPending(queuedOperations().length);
      if ("serviceWorker" in navigator) {
        void navigator.serviceWorker.register("/sw.js").then((registration) => {
          void registration.update();
          if (registration.waiting)
            registration.waiting.postMessage({ type: "SKIP_WAITING" });
        });
      }
      if (navigator.onLine) void syncOffline();
    }, 0);
    return () => {
      clearTimeout(initial);
      window.removeEventListener("beforeinstallprompt", promptInstall);
      window.removeEventListener("appinstalled", installedApp);
      window.removeEventListener("online", onlineAgain);
      window.removeEventListener("offline", offline);
      window.removeEventListener(offlineQueueChangedEvent, queueChanged);
      navigator.serviceWorker?.removeEventListener(
        "message",
        serviceWorkerMessage,
      );
    };
  }, [syncOffline]);
  async function installApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") setInstallPrompt(null);
  }
  const config = useMemo(() => formConfigs(store), [store]);
  async function post(payload: Record<string, unknown>) {
    setError("");
    const scopedPayload = store.scope.activeCompanyId
      ? {
          ...payload,
          companyId:
            payload.companyId === undefined
              ? store.scope.activeCompanyId
              : payload.companyId,
          tenantScopeId: store.scope.activeCompanyId,
        }
      : payload;
    const saveOffline = () => {
      const count = queueOperation(scopedPayload);
      setPending(count);
      setOnline(false);
      pushToast(
        "Saisie enregistrée sur cet appareil",
        "info",
        `Envoi automatique au retour du réseau · ${count} en attente`,
      );
      setModal(null);
      return true;
    };
    if (!navigator.onLine) return saveOffline();
    try {
      const r = await fetch("/api/erp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(scopedPayload),
      });
      const b = await r.json();
      if (!r.ok) {
        const message = b.error || "L’opération a échoué";
        setError(message);
        pushToast("Enregistrement refusé", "error", message);
        return false;
      }
      await load();
      setModal(null);
      // Les configurations sont indexées par écran, pas par action : on
      // retrouve le libellé exact pour que la confirmation nomme l'objet créé.
      const saved = Object.values(config).find(
        (entry) => entry.action === payload.action,
      );
      pushToast(saved ? `${saved.submit} — enregistré` : "Enregistré", "ok");
      return true;
    } catch {
      return saveOffline();
    }
  }
  const [title, subtitle] = moduleCopy[module] || moduleCopy.home;
  const actions = (moduleActions[module] || []).filter(
    (action) =>
      store.scope.mode === "network" || tenantActionIds.has(action),
  );
  const visibleModules =
    store.scope.mode === "tenant"
      ? modules.filter(([id]) => tenantModuleIds.has(id))
      : modules;
  const tabs = useMemo(() => moduleTabs(module, store), [module, store]);
  const activeTenant = store.tenantOptions.find(
    (tenant) => tenant.id === store.scope.activeCompanyId,
  );
  const searchResults = useMemo<SearchResult[]>(() => {
    const needle = query.trim().toLowerCase();
    if (needle.length < 3) return [];
    const results: SearchResult[] = [];
    const add = (
      rows: Array<Record<string, unknown>>,
      targetModule: string,
      kind: string,
      title: (row: Record<string, unknown>) => string,
      detail: (row: Record<string, unknown>) => string,
    ) => {
      rows.forEach((row) => {
        if (
          results.length < 9 &&
          JSON.stringify(row).toLowerCase().includes(needle)
        ) {
          const resultTitle = title(row);
          results.push({
            id: `${targetModule}-${row.id}`,
            module: targetModule,
            kind,
            title: resultTitle,
            detail: detail(row),
            term: resultTitle,
          });
        }
      });
    };
    add(
      store.assets as Array<Record<string, unknown>>,
      "maintenance",
      "Équipement",
      (row) => String(row.name || row.uniqueCode || "Équipement"),
      (row) =>
        [row.uniqueCode, row.serialNumber, row.location]
          .filter(Boolean)
          .join(" · "),
    );
    add(
      store.interventions as Array<Record<string, unknown>>,
      "field",
      "Intervention",
      (row) => String(row.title || "Intervention"),
      (row) => [row.site, row.technician, row.status].filter(Boolean).join(" · "),
    );
    add(
      store.companies as Array<Record<string, unknown>>,
      "crm",
      "Client",
      (row) => String(row.name || "Client"),
      (row) => [row.industry, row.country, row.status].filter(Boolean).join(" · "),
    );
    add(
      store.projects as unknown as Array<Record<string, unknown>>,
      "projects",
      "Projet",
      (row) => String(row.name || "Projet"),
      (row) => [row.manager, row.deadline, row.status].filter(Boolean).join(" · "),
    );
    add(
      store.documents as unknown as Array<Record<string, unknown>>,
      "sales",
      "Document",
      (row) => String(row.number || row.title || "Document"),
      (row) => [row.title, row.kind, row.status].filter(Boolean).join(" · "),
    );
    return results.slice(0, 9);
  }, [query, store]);
  const initials = userName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "EE";
  const navigate = useCallback((target: string) => {
    setModule(target);
    setView(target === "hse" ? "crm-overview" : "overview");
    setQuery("");
    setFabOpen(false);
    if (window.matchMedia("(max-width: 900px)").matches) setSidebarCollapsed(true);
    const parent = moduleGroups.find((group) => (group.ids as readonly string[]).includes(target));
    if (parent) setOpenGroups((current) => current.includes(parent.label) ? current : [...current, parent.label]);
  }, []);
  const toggleGroup = (label: string) => setOpenGroups((current) => current.includes(label) ? current.filter((item) => item !== label) : [...current, label]);
  const navigateHse = (targetView: string) => {
    setModule("hse");
    setView(targetView);
    setQuery("");
    if (window.matchMedia("(max-width: 900px)").matches) setSidebarCollapsed(true);
    setOpenGroups((current) => current.includes("HSE") ? current : [...current, "HSE"]);
    setFabOpen(false);
  };
  const selectSearchResult = (result: SearchResult) => {
    setModule(result.module);
    setView("overview");
    setQuery(result.term);
    setSearchFocused(false);
  };
  const handleQrResult = (rawValue: string) => {
    const value = rawValue.trim();
    if (!value) return;
    try {
      const url = new URL(value, window.location.origin);
      if (
        url.origin === window.location.origin &&
        (url.pathname.startsWith("/equipment/") ||
          url.pathname.startsWith("/erp"))
      ) {
        window.location.assign(url.href);
        return;
      }
    } catch {
      // A machine code is handled as a search term below.
    }
    setModule("maintenance");
    setView("overview");
    setQuery(value);
    setQrOpen(false);
  };
  const changeTenant = (value: string) => {
    setTenantId(value);
    setModule("dashboard");
    setView("overview");
    setQuery("");
    setModal(null);
  };
  const commands = useMemo<Command[]>(() => {
    const list: Command[] = [];
    visibleModules.forEach(([id, name]) => {
      list.push({
        id: `go-${id}`,
        label: name,
        group: "Aller à",
        hint: moduleCopy[id]?.[1],
        run: () => navigate(id),
      });
    });
    if (visibleModules.some(([id]) => id === "hse"))
      [...hseSidebarItems, ...hsePlanItems, ...hseSidebarTail].forEach((item) =>
        list.push({
          id: `hse-${item.id}`,
          label: item.label,
          group: "HSE",
          run: () => navigateHse(item.id),
        }),
      );
    actions.forEach((action) =>
      list.push({
        id: `new-${action}`,
        label: config[action]?.title || config[action]?.submit || action,
        group: "Créer",
        hint: "Nouvel enregistrement",
        run: () => setModal(action),
      }),
    );
    store.tenantOptions.forEach((tenant) =>
      list.push({
        id: `tenant-${tenant.id}`,
        label: tenant.name,
        group: "Changer de tenant",
        hint: tenant.category || tenant.industry || "",
        run: () => changeTenant(String(tenant.id)),
      }),
    );
    list.push(
      {
        id: "pref-theme",
        label: "Changer de thème (auto, clair, sombre)",
        group: "Affichage",
        hint: theme,
        run: cycleTheme,
      },
      {
        id: "pref-field",
        label: field ? "Quitter le mode gants et soleil" : "Mode gants et soleil",
        group: "Affichage",
        hint: "Texte agrandi, contraste renforcé",
        run: toggleField,
      },
      {
        id: "scan",
        label: "Scanner le QR d’un équipement",
        group: "Terrain",
        run: () => setQrOpen(true),
      },
    );
    return list;
  }, [
    visibleModules,
    actions,
    config,
    store.tenantOptions,
    theme,
    field,
    cycleTheme,
    toggleField,
    navigate,
  ]);

  const render = () => loading ? (
    <AppSkeleton />
  ) : (
    <ModuleView
      module={module}
      view={view}
      store={store}
      query={query}
      post={post}
      open={setModal}
      navigate={navigate}
      selectTenant={(id) => changeTenant(String(id))}
      evidence={setFieldRecord}
      company={setCompanyRecord}
      quote={(clientId, dealId, title) => {
        setQuoteClientId(clientId);
        setQuoteDealId(dealId || null);
        setQuoteTitle(title || "");
        setModal("document");
      }}
    />
  );

  return (
    <main className={`crm-shell erp-shell ${sidebarCollapsed ? "erp-collapsed" : ""}`}>
      <a className="erp-skip" href="#app-content">
        Aller au contenu
      </a>
      <aside className="crm-side erp-side">
        <div className="erp-suite" aria-label="Exploit Engineering Business Suite">
          <span>EE</span>
          <div>
            <b>EEG BUSINESS SUITE</b>
            <small>ERP · Opérations & QHSE</small>
          </div>
        </div>
        <button type="button" className={`erp-nav-home ${module === "home" ? "active" : ""}`} onClick={() => navigate("home")}>
          <span className="erp-nav-icon"><VectorIcon name="home" /></span><span className="erp-nav-label">Tableau de bord</span>
        </button>
        <nav aria-label="Modules ERP">
          {moduleGroups.map((group) => {
            const entries = visibleModules.filter(([id]) => id !== "home" && (group.ids as readonly string[]).includes(id));
            if (!entries.length) return null;
            const expanded = openGroups.includes(group.label) || (group.ids as readonly string[]).includes(module);
            const hasActive = entries.some(([id]) => id === module);
            return <div className={`erp-nav-group ${expanded ? "open" : ""} ${hasActive ? "has-active" : ""}`} key={group.label}>
              <button type="button" className="erp-nav-group-trigger" onClick={() => toggleGroup(group.label)} aria-expanded={expanded}>
                <span className="erp-group-dot"><VectorIcon name={group.label === "HSE" ? "hse" : group.label === "Capital humain" ? "hr" : group.label === "Opérations & actifs" ? "maintenance" : group.label === "Gestion & support" ? "finance" : "quality"} /></span>
                <span className="erp-nav-label">{group.label}</span><i>⌄</i>
              </button>
              {group.label === "HSE" ? <div className="erp-nav-children hse-sidebar-tree" hidden={!expanded}>
                <button className={module === "hse" && view === "hse-suite" ? "active" : ""} onClick={() => navigateHse("hse-suite")}><span className="erp-nav-icon"><VectorIcon name="home" /></span><span className="erp-nav-label">SECURIS™ — Vue d’ensemble</span></button>
                {hseSidebarItems.map((item) => <button key={item.id} className={module === "hse" && view === item.id ? "active" : ""} onClick={() => navigateHse(item.id)}><span className="erp-nav-icon"><VectorIcon name={item.id} /></span><span className="erp-nav-label">{item.label}</span></button>)}
                <div className={`hse-plan-tree ${hsePlansOpen ? "open" : ""}`}>
                  <button type="button" className="hse-plan-trigger" onClick={() => setHsePlansOpen((value) => !value)} aria-expanded={hsePlansOpen}><span className="erp-nav-icon"><VectorIcon name="hse" /></span><span className="erp-nav-label">Plans de sécurité</span><i>⌄</i></button>
                  <div hidden={!hsePlansOpen}>{hsePlanItems.map((item) => <button key={item.id} className={module === "hse" && view === item.id ? "active" : ""} onClick={() => navigateHse(item.id)}><span className="erp-nav-icon"><VectorIcon name={item.id} /></span><span className="erp-nav-label">{item.label}</span></button>)}</div>
                </div>
                {hseSidebarTail.map((item) => <button key={item.id} className={module === "hse" && view === item.id ? "active" : ""} onClick={() => navigateHse(item.id)}><span className="erp-nav-icon"><VectorIcon name={item.id} /></span><span className="erp-nav-label">{item.label}</span></button>)}
              </div> : <div className="erp-nav-children" hidden={!expanded}>{entries.map(([id, name]) => (
                <button key={id} className={module === id ? "active" : ""} onClick={() => navigate(id)} title={name}>
                  <span className="erp-nav-icon"><VectorIcon name={id} /></span><span className="erp-nav-label">{name}</span>
                </button>
              ))}</div>}
            </div>;
          })}
        </nav>
        <div className="crm-user">
          <small>SESSION SÉCURISÉE</small>
          <b>{userName}</b>
          <a href="/signout-with-chatgpt?return_to=/">Déconnexion</a>
        </div>
      </aside>
      <section className="crm-main erp-main">
        <header className="erp-topbar">
          <button
            type="button"
            className="erp-sidebar-toggle"
            onClick={() => setSidebarCollapsed((value) => !value)}
            aria-label={sidebarCollapsed ? "Déployer le menu" : "Réduire le menu"}
            aria-pressed={sidebarCollapsed}
          >
            ◫
          </button>
          <div className="erp-search-shell">
            <label className="erp-global-search">
              <span>⌕</span>
              <input
                aria-label="Rechercher partout"
                value={query}
                onFocus={() => setSearchFocused(true)}
                onBlur={() =>
                  window.setTimeout(() => setSearchFocused(false), 150)
                }
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Rechercher partout — équipements, documents, tâches"
              />
            </label>
            <button
              type="button"
              className="mobile-qr-trigger"
              aria-label="Scanner le QR code d’un équipement"
              title="Scanner un équipement"
              onClick={() => setQrOpen(true)}
            >
              ▣
            </button>
            {searchFocused && query.trim().length >= 3 && (
              <div className="erp-search-results">
                {searchResults.length ? (
                  searchResults.map((result) => (
                    <button
                      type="button"
                      key={result.id}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectSearchResult(result)}
                    >
                      <span>{result.kind}</span>
                      <div>
                        <b>{result.title}</b>
                        <small>{result.detail || "Ouvrir dans le module"}</small>
                      </div>
                      <i>→</i>
                    </button>
                  ))
                ) : (
                  <p>Aucun résultat pour « {query.trim()} »</p>
                )}
              </div>
            )}
          </div>
          <div className={`tenant-switcher ${store.scope.mode}`}>
            <span className="tenant-building">▥</span>
            <div>
              <small>{store.scope.mode === "network" ? "HUB CENTRAL" : "TENANT ACTIF"}</small>
              <select
                aria-label="Choisir le tenant actif"
                value={tenantId || String(store.scope.activeCompanyId || "")}
                onChange={(event) => changeTenant(event.target.value)}
                disabled={loading}
              >
                {store.access.isSuperAdmin && <option value="">Réseau EEG</option>}
                {store.tenantOptions.map((tenant) => (
                  <option key={tenant.id} value={tenant.id}>
                    {tenant.name}
                  </option>
                ))}
              </select>
            </div>
            <b>
              {store.scope.mode === "network"
                ? `${store.tenantOptions.filter((tenant) => tenant.status === "client").length} CLIENT${store.tenantOptions.filter((tenant) => tenant.status === "client").length > 1 ? "S" : ""}`
                : activeTenant?.category || activeTenant?.industry || "CLIENT"}
            </b>
          </div>
          <button
            type="button"
            className={`sync-cloud ${online ? "online" : "offline"}`}
            disabled={syncing}
            onClick={() => void syncOffline()}
            aria-label={
              online
                ? `Synchroniser${pending ? `, ${pending} saisies en attente` : ""}`
                : "Mode hors ligne, données locales sécurisées"
            }
            title={
              online
                ? pending
                  ? `${pending} saisie(s) à synchroniser`
                  : lastSync
                    ? `Synchronisé à ${lastSync}`
                    : "Données synchronisées"
                : "Mode hors ligne · données locales sécurisées"
            }
          >
            <span>{online ? "☁" : "☁"}</span>
            {pending > 0 && <b>{pending}</b>}
          </button>
          {installPrompt && !installed && (
            <button
              type="button"
              className="install-compact"
              onClick={() => void installApp()}
            >
              Installer
            </button>
          )}
          <button
            type="button"
            className="erp-pref-toggle"
            onClick={() => setCmdkOpen(true)}
            aria-label="Ouvrir la palette de commandes (Ctrl + K)"
            title="Palette de commandes · Ctrl + K"
          >
            ⌘
          </button>
          <button
            type="button"
            className="erp-pref-toggle"
            onClick={cycleTheme}
            aria-label={`Thème : ${theme === "auto" ? "automatique" : theme === "light" ? "clair" : "sombre"}. Changer.`}
            title={`Thème ${theme === "auto" ? "automatique" : theme === "light" ? "clair" : "sombre"}`}
          >
            {theme === "auto" ? "◐" : theme === "light" ? "☀" : "☾"}
          </button>
          <button
            type="button"
            className="erp-pref-toggle"
            onClick={toggleField}
            aria-pressed={field}
            aria-label="Mode gants et soleil : texte agrandi et contraste renforcé"
            title="Mode gants et soleil"
          >
            ⊕
          </button>
          <NotificationCenter tenantId={store.scope.activeCompanyId} />
          <span className="erp-avatar" title={userName}>{initials}</span>
        </header>
        {store.tenantOptions.length > 0 && (
          <div className="erp-tenant-mobile">
            <span aria-hidden="true">▥</span>
            <label>
              <small>
                {store.scope.mode === "network" ? "Hub central" : "Vous écrivez dans"}
              </small>
              <select
                aria-label="Entreprise active"
                value={tenantId || String(store.scope.activeCompanyId || "")}
                onChange={(event) => changeTenant(event.target.value)}
                disabled={loading}
              >
                {store.access.isSuperAdmin && <option value="">Réseau EEG</option>}
                {store.tenantOptions.map((tenant) => (
                  <option key={tenant.id} value={tenant.id}>
                    {tenant.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        <div id="app-content" className="erp-app-content" tabIndex={-1}>
        <section className="erp-context-header">
          <span className="erp-page-icon"><VectorIcon name={module === "hse" ? view : module} /></span>
          <div>
            <small>EXPLOIT ENGINEERING GROUP</small>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          <div className="erp-context-actions">
            {actions.map((a) => (
              <button key={a} className="primary" onClick={() => setModal(a)}>
                + {config[a]?.submit || "Créer"}
              </button>
            ))}
          </div>
        </section>
        {error && <div className="crm-error">{error}</div>}
        {!loading && tabs.length > 0 && (
          <ModuleNavbar
            module={module}
            title={title}
            tabs={tabs}
            active={view}
            change={setView}
          />
        )}
        {render()}
        </div>
      </section>
      <nav className="terrain-bottom-nav" aria-label="Navigation terrain">
        {[
          ["home", "⌂", "Accueil"],
          ["field", "⌖", "Interventions"],
          ["maintenance", "⚙", "Équipements"],
          ["crm", "◇", "CRM"],
        ].map(([id, icon, label]) => (
          <button
            key={id}
            type="button"
            className={module === id ? "active" : ""}
            onClick={() => navigate(id)}
          >
            <span>{icon}</span>
            <small>{label}</small>
          </button>
        ))}
        <button
          type="button"
          className={pending ? "pending" : ""}
          disabled={!online || syncing}
          onClick={() => void syncOffline()}
        >
          <span>{pending || "↻"}</span>
          <small>{syncing ? "Envoi…" : "Sync"}</small>
        </button>
      </nav>
      {actions.length > 0 && (
        <div className={`terrain-fab-wrap ${fabOpen ? "open" : ""}`}>
          {fabOpen && (
            <div className="terrain-fab-menu">
              {actions.map((action) => (
                <button
                  type="button"
                  key={action}
                  onClick={() => {
                    setFabOpen(false);
                    setModal(action);
                  }}
                >
                  <span>{config[action]?.submit || "Créer"}</span>
                  <b>+</b>
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="terrain-fab"
            aria-label={fabOpen ? "Fermer les actions" : "Créer"}
            aria-expanded={fabOpen}
            onClick={() => setFabOpen((value) => !value)}
          >
            {fabOpen ? "×" : "+"}
          </button>
        </div>
      )}
      {cmdkOpen && (
        <CommandPalette commands={commands} close={() => setCmdkOpen(false)} />
      )}
      <ToastStack toasts={toasts} dismiss={dismissToast} />
      {qrOpen && (
        <QrScannerModal
          close={() => setQrOpen(false)}
          select={handleQrResult}
        />
      )}
      {modal === "document" && (
        <QuoteModal
          store={store}
          initialClientId={quoteClientId}
          initialDealId={quoteDealId}
          initialTitle={quoteTitle}
          close={() => {
            setModal(null);
            setQuoteClientId(null);
            setQuoteDealId(null);
            setQuoteTitle("");
          }}
          post={post}
        />
      )}
      {modal && modal !== "document" && config[modal] && (
        <FormModal
          config={config[modal]}
          close={() => setModal(null)}
          post={post}
        />
      )}
      {fieldRecord && (
        <EvidenceModal
          intervention={fieldRecord}
          close={() => setFieldRecord(null)}
          refresh={load}
        />
      )}
      {companyRecord && (
        <CompanyDossier
          company={companyRecord}
          store={store}
          close={() => setCompanyRecord(null)}
          post={post}
          refresh={load}
          quote={(clientId) => {
            setQuoteClientId(clientId);
            setQuoteDealId(null);
            setQuoteTitle("");
            setCompanyRecord(null);
            setModal("document");
          }}
        />
      )}
    </main>
  );
}

function QrScannerModal({
  close,
  select,
}: {
  close: () => void;
  select: (value: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState("Autorisation de la caméra…");
  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let detecting = false;
    let stopped = false;
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMessage("Caméra indisponible. Saisissez le code ci-dessous.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (!videoRef.current || stopped) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        const Detector = (
          window as unknown as {
            BarcodeDetector?: new (options: {
              formats: string[];
            }) => {
              detect: (
                source: HTMLVideoElement,
              ) => Promise<Array<{ rawValue: string }>>;
            };
          }
        ).BarcodeDetector;
        if (!Detector) {
          setMessage(
            "Lecture automatique non disponible sur ce navigateur. Saisissez le code sous la caméra.",
          );
          return;
        }
        const detector = new Detector({
          formats: ["qr_code", "data_matrix", "code_128", "ean_13"],
        });
        setMessage("Cadrez le code de la machine");
        timer = window.setInterval(async () => {
          if (detecting || stopped || !videoRef.current) return;
          detecting = true;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes[0]?.rawValue) {
              stopped = true;
              select(codes[0].rawValue);
              close();
            }
          } catch {
            setMessage("Lecture en cours… maintenez le code dans le cadre.");
          } finally {
            detecting = false;
          }
        }, 450);
      } catch {
        setMessage(
          "Accès caméra refusé ou indisponible. Saisissez le code manuellement.",
        );
      }
    };
    void start();
    return () => {
      stopped = true;
      window.clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [close, select]);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("code") || "");
    if (value.trim()) select(value);
  };
  return (
    <div className="modal-bg qr-scanner-bg">
      <section className="qr-scanner-modal">
        <header>
          <div>
            <small>IDENTIFICATION TERRAIN</small>
            <h2>Scanner un équipement</h2>
          </div>
          <button type="button" onClick={close} aria-label="Fermer">
            ×
          </button>
        </header>
        <div className="qr-camera">
          <video ref={videoRef} muted playsInline />
          <i aria-hidden="true" />
        </div>
        <p>{message}</p>
        <form onSubmit={submit}>
          <label>
            Code machine, numéro de série ou lien QR
            <input
              name="code"
              placeholder="Ex. EEG-LEV-0042"
              autoComplete="off"
            />
          </label>
          <button>Ouvrir l’historique</button>
        </form>
      </section>
    </div>
  );
}

const moduleActions: Record<string, string[]> = {
  crm: ["company", "client", "site", "deal"],
  sales: ["salesOrder", "document"],
  purchases: ["supplier", "purchaseOrder"],
  projects: ["project", "task"],
  field: ["intervention"],
  maintenance: [],
  production: ["workOrder"],
  stock: ["inventory"],
  finance: ["expense", "journal", "account"],
  hr: ["employee", "timeEntry", "leave"],
  quality: ["quality"],
  hse: ["hse"],
  fleet: ["vehicle"],
  support: ["ticket"],
};

/** Ramène l'élément actif dans le champ visible d'une barre défilante.
    Le calcul porte sur `scrollLeft` plutôt que sur `scrollIntoView` : ce
    dernier remonte au plus proche ancêtre défilant et déplace aussi la page,
    ce qui est déroutant sur mobile. */
function centrerActif(barre: Element | null | undefined) {
  if (!(barre instanceof HTMLElement)) return;
  const actif = barre.querySelector<HTMLElement>(".active");
  if (!actif) return;
  const maximum = barre.scrollWidth - barre.clientWidth;
  if (maximum <= 0) return;
  const cible = actif.offsetLeft - barre.clientWidth / 2 + actif.offsetWidth / 2;
  const gauche = Math.max(0, Math.min(cible, maximum));
  if (Math.abs(barre.scrollLeft - gauche) < 2) return;
  // Positionnement instantané : un défilement animé lancé pendant un rendu est
  // interrompu par les rendus suivants, et la barre revient à zéro.
  barre.scrollLeft = gauche;
}

/** Recentre les deux barres après chaque changement de vue. */
function useCentrerBarres(module: string, active: string) {
  useEffect(() => {
    const recentrer = () => {
      centrerActif(document.querySelector(".module-navbar nav.module-sections"));
      centrerActif(
        document.querySelector(".module-navbar nav:not(.module-sections)"),
      );
    };
    recentrer();
    // Les compteurs d'onglets arrivent avec les données : on repasse une fois.
    const differe = window.setTimeout(recentrer, 260);
    return () => window.clearTimeout(differe);
  }, [module, active]);
}

function ModuleNavbar({
  module,
  title,
  tabs,
  active,
  change,
}: {
  module: string;
  title: string;
  tabs: ModuleTab[];
  active: string;
  change: (id: string) => void;
}) {
  const sections = moduleTabSections[module];
  const groups = useMemo(() => {
    if (!sections) return null;
    const known = new Set(sections.flatMap((section) => section.ids));
    const grouped = sections
      .map((section) => ({
        label: section.label,
        tabs: section.ids
          .map((id) => tabs.find((tab) => tab.id === id))
          .filter((tab): tab is ModuleTab => Boolean(tab)),
      }))
      .filter((section) => section.tabs.length > 0);
    // Un onglet ajouté plus tard sans section reste atteignable.
    const orphans = tabs.filter((tab) => !known.has(tab.id));
    return orphans.length ? [...grouped, { label: "Autres", tabs: orphans }] : grouped;
  }, [sections, tabs]);

  const current = groups?.find((group) => group.tabs.some((tab) => tab.id === active)) || groups?.[0];
  const visible = current ? current.tabs : tabs;
  useCentrerBarres(module, active);

  return (
    <div className={`module-navbar ${groups ? "has-sections" : ""}`}>
      <div className="module-breadcrumb">
        <span>Applications</span>
        <i>/</i>
        <b>{title}</b>
        {current && groups && groups.length > 1 && (
          <>
            <i>/</i>
            <em>{current.label}</em>
          </>
        )}
      </div>
      {groups && groups.length > 1 && (
        <nav
          className="module-sections"
          aria-label={`Sections ${title}`}
        >
          {groups.map((group) => {
            const isActive = group.label === current?.label;
            return (
              <button
                key={group.label}
                className={isActive ? "active" : ""}
                aria-current={isActive ? "true" : undefined}
                onClick={() => change(group.tabs[0].id)}
              >
                {group.label}
                <b>{group.tabs.length}</b>
              </button>
            );
          })}
        </nav>
      )}
      <nav
        aria-label={`Navigation ${current ? `${title} · ${current.label}` : title}`}
      >
        {visible.map((tab) => (
          <button
            key={tab.id}
            className={active === tab.id ? "active" : ""}
            aria-pressed={active === tab.id}
            onClick={() => change(tab.id)}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && <b>{tab.count}</b>}
          </button>
        ))}
      </nav>
    </div>
  );
}

function ModuleView({
  module,
  view,
  store,
  query,
  post,
  open,
  navigate,
  selectTenant,
  evidence,
  company,
  quote,
}: {
  module: string;
  view: string;
  store: Store;
  query: string;
  post: (p: Record<string, unknown>) => Promise<boolean>;
  open: (s: string) => void;
  navigate: (s: string) => void;
  selectTenant: (id: number) => void;
  evidence: (row: Row) => void;
  company: (row: Row) => void;
  quote: (clientId: number, dealId?: number, title?: string) => void;
}) {
  if (module === "home") return <AppHome store={store} navigate={navigate} />;
  if (module === "dashboard")
    return (
      <Dashboard
        store={store}
        navigate={navigate}
        selectTenant={selectTenant}
        view={view}
      />
    );
  if (module === "crm")
    return (
      <Crm
        store={store}
        query={query}
        post={post}
        company={company}
        quote={quote}
        view={view}
      />
    );
  if (module === "sales")
    return <Sales store={store} query={query} post={post} view={view} />;
  if (module === "purchases")
    return (
      <ProcurementCompliance
        view={view}
        tenantCompanyId={store.scope.activeCompanyId}
      />
    );
  if (module === "projects")
    return <Projects store={store} query={query} post={post} view={view} />;
  if (module === "field")
    return (
      <Interventions
        store={store}
        query={query}
        post={post}
        evidence={evidence}
        company={company}
        view={view}
      />
    );
  if (module === "maintenance")
    return <Maintenance store={store} query={query} view={view} open={() => open("asset")} />;
  if (module === "production")
    return <Production store={store} query={query} post={post} view={view} />;
  if (module === "stock")
    return <Stock store={store} query={query} post={post} view={view} />;
  if (module === "finance")
    return <Finance store={store} query={query} post={post} view={view} />;
  if (module === "hr")
    return <Hr store={store} query={query} post={post} view={view} />;
  if (module === "quality")
    return <Quality store={store} query={query} post={post} view={view} />;
  if (module === "hse")
    return <Hse store={store} query={query} post={post} view={view} />;
  if (module === "fleet")
    return <Fleet store={store} query={query} post={post} view={view} />;
  if (module === "support")
    return <Support store={store} query={query} post={post} view={view} />;
  if (module === "datahub")
    return <DataHub store={store} query={query} post={post} view={view} />;
  if (module === "assistant") return <AiAssistant />;
  return <button onClick={() => open("client")}>Créer une donnée</button>;
}

function AppHome({
  store,
  navigate,
}: {
  store: Store;
  navigate: (s: string) => void;
}) {
  const cards: [string, string, string, number, string][] = [
    [
      "crm",
      "CRM",
      "Comptes, contacts et opportunités",
      store.companies.length + store.clients.length + store.deals.length,
      "◇",
    ],
    [
      "sales",
      "Ventes",
      "Commandes et facturation",
      store.salesOrders.length + store.documents.length,
      "▧",
    ],
    [
      "purchases",
      "Achats",
      "Fournisseurs et commandes",
      store.suppliers.length + store.purchaseOrders.length,
      "⇄",
    ],
    [
      "projects",
      "Projets",
      "Projets et tâches",
      store.projects.length + store.tasks.length,
      "◫",
    ],
    [
      "field",
      "Interventions",
      "Opérations terrain",
      store.interventions.length,
      "⌖",
    ],
    [
      "maintenance",
      "Maintenance",
      "Équipements suivis",
      store.assets.length,
      "⚙",
    ],
    [
      "production",
      "Production",
      "Ordres de travail",
      store.workOrders.length,
      "◈",
    ],
    ["stock", "Stock", "Articles et consommables", store.inventory.length, "▤"],
    [
      "finance",
      "Finance",
      "Factures et dépenses",
      store.documents.length + store.expenses.length,
      "◎",
    ],
    [
      "hr",
      "Ressources humaines",
      "Équipe, temps et congés",
      store.employees.length,
      "♙",
    ],
    [
      "quality",
      "Qualité",
      "Contrôles et conformité",
      store.qualityRecords.length,
      "✓",
    ],
    ["hse", "HSE", "Sécurité et actions", store.hseEvents.length, "△"],
    [
      "fleet",
      "Parc automobile",
      "Véhicules et entretiens",
      store.fleetVehicles.length,
      "▱",
    ],
    ["support", "SAV", "Tickets clients", store.tickets.length, "!"],
    [
      "datahub",
      "Data Hub",
      "Synchronisations et exports",
      store.syncRuns.length + store.exportJobs.length,
      "↻",
    ],
    ["assistant", "EEG AI", "Assistant opérationnel", 0, "✦"],
  ];
  const visibleCards =
    store.scope.mode === "tenant"
      ? cards.filter(([id]) => tenantModuleIds.has(id))
      : cards;
  return (
    <>
      <section className="erp-welcome">
        <div>
          <small>EEG DIGITAL WORKSPACE</small>
          <h2>
            {store.scope.mode === "network" ? "Tout le réseau," : "Le tenant actif,"}
            <br />
            <em>un espace sans mélange.</em>
          </h2>
          <p>
            {store.scope.mode === "network"
              ? "Pilotez vos clients actifs, les tâches à faire et les alertes depuis le hub EEG."
              : "Accédez uniquement aux clients, équipements, documents et opérations de ce tenant."}
          </p>
        </div>
        <div className="erp-welcome-stat">
          <b>{visibleCards.reduce((s, c) => s + c[3], 0)}</b>
          <span>enregistrements métier suivis</span>
          <button onClick={() => navigate("dashboard")}>
            Ouvrir le cockpit →
          </button>
        </div>
      </section>
      <div className="app-grid">
        {visibleCards.map(([id, name, description, count, icon]) => (
          <button onClick={() => navigate(id)} key={id}>
            <span className="app-icon">{icon}</span>
            <div>
              <b>{name}</b>
              <small>{description}</small>
            </div>
            <strong>{count}</strong>
          </button>
        ))}
      </div>
    </>
  );
}

function Dashboard({
  store,
  navigate,
  selectTenant,
  view,
}: {
  store: Store;
  navigate: (s: string) => void;
  selectTenant: (id: number) => void;
  view: string;
}) {
  if (store.scope.mode === "network" && store.access.isSuperAdmin)
    return (
      <NetworkDashboard
        store={store}
        navigate={navigate}
        selectTenant={selectTenant}
      />
    );
  const pipeline = store.deals.reduce((s, d) => s + d.valueXof, 0),
    sales = store.salesOrders.reduce((s, r) => s + Number(r.totalXof || 0), 0),
    expenses = store.expenses.reduce((s, r) => s + Number(r.amountXof || 0), 0);
  const alerts =
    store.inventory.filter((i) => Number(i.quantity) <= Number(i.minimumStock))
      .length +
    store.hseEvents.filter((i) => i.status !== "closed").length +
    store.qualityRecords.filter((i) => i.status !== "closed").length;
  return (
    <>
      {["overview", "operations"].includes(view) && (
        <div className="kpis">
          <Kpi
            label="Pipeline commercial"
            value={money(pipeline)}
            note={`${store.deals.length} opportunités`}
          />
          <Kpi
            label="Commandes clients"
            value={money(sales)}
            note={`${store.salesOrders.length} commandes`}
          />
          <Kpi
            label="Dépenses engagées"
            value={money(expenses)}
            note={`${store.expenses.length} écritures`}
          />
          <Kpi
            label="Alertes opérationnelles"
            value={String(alerts)}
            note="Stock · Qualité · HSE"
          />
        </div>
      )}
      {["overview", "operations"].includes(view) && (
        <div className="dashboard-band">
          <article>
            <small>PROJETS ACTIFS</small>
            <b>
              {store.projects.filter((p) => p.status !== "completed").length}
            </b>
            <span>
              {store.projects.length
                ? Math.round(
                    store.projects.reduce((s, p) => s + p.progress, 0) /
                      store.projects.length,
                  )
                : 0}
              % d’avancement moyen
            </span>
            <button onClick={() => navigate("projects")}>
              Voir les projets
            </button>
          </article>
          <article>
            <small>INTERVENTIONS OUVERTES</small>
            <b>
              {
                store.interventions.filter((i) => i.status !== "completed")
                  .length
              }
            </b>
            <span>
              {
                store.interventions.filter((i) => i.priority === "critical")
                  .length
              }{" "}
              critiques
            </span>
            <button onClick={() => navigate("field")}>
              Ouvrir le planning
            </button>
          </article>
          <article>
            <small>ÉQUIPE ACTIVE</small>
            <b>{store.employees.filter((e) => e.status === "active").length}</b>
            <span>
              {store.timeEntries.reduce((s, t) => s + Number(t.hours || 0), 0)}{" "}
              heures saisies
            </span>
            <button onClick={() => navigate("hr")}>Gérer l’équipe</button>
          </article>
        </div>
      )}
      {["overview", "alerts"].includes(view) && (
        <section className="erp-panel">
          <div className="erp-panel-head">
            <div>
              <small>PILOTAGE</small>
              <h2>Échéances et points d’attention</h2>
            </div>
          </div>
          <div className="attention-grid">
            <Attention
              title="Demandes à qualifier"
              value={
                store.quoteRequests.filter((r) => r.status === "new").length
              }
              target="crm"
              navigate={navigate}
            />
            <Attention
              title="Achats en attente"
              value={
                store.purchaseOrders.filter(
                  (r) => !["received", "cancelled"].includes(String(r.status)),
                ).length
              }
              target="purchases"
              navigate={navigate}
            />
            <Attention
              title="Tickets ouverts"
              value={
                store.tickets.filter(
                  (r) => !["resolved", "closed"].includes(String(r.status)),
                ).length
              }
              target="support"
              navigate={navigate}
            />
            <Attention
              title="Congés à valider"
              value={
                store.leaveRequests.filter((r) => r.status === "pending").length
              }
              target="hr"
              navigate={navigate}
            />
          </div>
        </section>
      )}
    </>
  );
}

function NetworkDashboard({
  store,
  navigate,
  selectTenant,
}: {
  store: Store;
  navigate: (module: string) => void;
  selectTenant: (id: number) => void;
}) {
  const activeTenants = store.tenantOptions.filter(
    (tenant) => tenant.status === "client",
  );
  const activeCompanyIds = new Set(activeTenants.map((tenant) => tenant.id));
  const tenantFor = (companyId: unknown) =>
    store.tenantOptions.find((tenant) => tenant.id === Number(companyId));
  const projectCompany = new Map(
    store.projects.map((project) => [project.id, project.companyId]),
  );
  const openInterventions = store.interventions.filter(
    (row) => !["completed", "cancelled"].includes(String(row.status)),
  );
  const openTasks = store.tasks.filter((row) => row.status !== "done");
  const maintenanceAlerts = store.assets.filter((row) =>
    ["attention", "out_of_service"].includes(String(row.status)),
  );
  const priorities = [
    ...maintenanceAlerts.map((row) => ({
      id: `asset-${row.id}`,
      label: String(row.name || "Équipement"),
      detail:
        row.status === "out_of_service"
          ? "Équipement hors service"
          : "Équipement à surveiller",
      companyId: Number(row.companyId),
      target: "maintenance",
      tone: row.status === "out_of_service" ? "critical" : "warning",
    })),
    ...openInterventions
      .filter((row) => ["critical", "high"].includes(String(row.priority)))
      .map((row) => ({
        id: `intervention-${row.id}`,
        label: String(row.title || "Intervention"),
        detail: `${label(row.priority)} · ${row.scheduledAt ? new Date(String(row.scheduledAt)).toLocaleDateString("fr-FR") : "à planifier"}`,
        companyId: Number(row.companyId),
        target: "field",
        tone: row.priority === "critical" ? "critical" : "warning",
      })),
    ...openTasks
      .filter(
        (row) =>
          row.status === "blocked" ||
          Boolean(
            row.dueDate &&
              String(row.dueDate) < new Date().toISOString().slice(0, 10),
          ),
      )
      .map((row) => ({
        id: `task-${row.id}`,
        label: String(row.title || "Tâche"),
        detail: row.status === "blocked" ? "Tâche bloquée" : "Échéance dépassée",
        companyId: Number(projectCompany.get(Number(row.projectId))),
        target: "projects",
        tone: "warning",
      })),
  ].slice(0, 8);
  return (
    <div className="network-overview">
      <section className="network-hero">
        <div>
          <small>HUB CENTRAL EEG</small>
          <h2>Vue consolidée du réseau client</h2>
          <p>
            Les indicateurs sont agrégés pour le pilotage EEG. Sélectionnez un
            tenant pour entrer dans son environnement strictement isolé.
          </p>
        </div>
        <span>Isolation active · {store.tenantOptions.length} espaces séparés</span>
      </section>
      <div className="network-kpis">
        <Kpi
          label="Clients actifs"
          value={String(activeTenants.length)}
          note={`${Math.max(0, store.companies.length - activeTenants.length)} comptes en portefeuille`}
        />
        <Kpi
          label="Équipements suivis"
          value={String(
            store.assets.filter((row) =>
              activeCompanyIds.has(Number(row.companyId)),
            ).length,
          )}
          note={`${maintenanceAlerts.length} point(s) d’attention`}
        />
        <Kpi
          label="Travail à exécuter"
          value={String(openInterventions.length + openTasks.length)}
          note={`${openInterventions.length} interventions · ${openTasks.length} tâches`}
        />
        <Kpi
          label="Priorités réseau"
          value={String(priorities.length)}
          note="Critiques, retards et actifs indisponibles"
        />
      </div>
      <div className="network-main-grid">
        <section className="erp-panel tenant-network-panel">
          <div className="erp-panel-head">
            <div>
              <small>TENANTS ACTIFS</small>
              <h2>Clients pilotés par EEG</h2>
              <p>Chaque carte ouvre un périmètre de données indépendant.</p>
            </div>
          </div>
          <div className="tenant-card-grid">
            {activeTenants.map((tenant) => {
              const assets = store.assets.filter(
                (row) => Number(row.companyId) === tenant.id,
              );
              const interventions = openInterventions.filter(
                (row) => Number(row.companyId) === tenant.id,
              );
              const projects = store.projects.filter(
                (row) => Number(row.companyId) === tenant.id,
              );
              return (
                <button
                  key={tenant.id}
                  type="button"
                  className="tenant-card"
                  onClick={() => selectTenant(tenant.id)}
                >
                  <span className="tenant-card-icon">▥</span>
                  <div>
                    <small>{tenant.category || tenant.industry || "CLIENT EEG"}</small>
                    <h3>{tenant.name}</h3>
                    <p>{assets.length} actifs · {projects.length} projets</p>
                  </div>
                  <b>{interventions.length}<small>à faire</small></b>
                  <i>Ouvrir →</i>
                </button>
              );
            })}
            {!activeTenants.length && (
              <div className="network-empty">Aucun tenant client actif.</div>
            )}
          </div>
        </section>
        <section className="erp-panel network-priorities">
          <div className="erp-panel-head">
            <div>
              <small>À TRAITER</small>
              <h2>Priorités du réseau</h2>
            </div>
          </div>
          <div>
            {priorities.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.companyId) selectTenant(item.companyId);
                  navigate(item.target);
                }}
              >
                <span className={`priority-dot ${item.tone}`} />
                <div>
                  <b>{item.label}</b>
                  <small>{tenantFor(item.companyId)?.name || "Réseau EEG"} · {item.detail}</small>
                </div>
                <i>→</i>
              </button>
            ))}
            {!priorities.length && (
              <div className="network-empty">Aucune priorité critique détectée.</div>
            )}
          </div>
        </section>
      </div>
      <section className="network-shortcuts" aria-label="Fonctions majeures">
        <button onClick={() => navigate("maintenance")}><span>⚙</span><b>Équipements</b><small>Parc, contrôles et maintenance</small></button>
        <button onClick={() => navigate("field")}><span>⌖</span><b>Interventions</b><small>Planning et opérations terrain</small></button>
        <button onClick={() => navigate("crm")}><span>◇</span><b>Clients</b><small>Comptes, sites et contacts</small></button>
        <button onClick={() => navigate("projects")}><span>◫</span><b>Tâches</b><small>Projets, échéances et responsabilités</small></button>
      </section>
    </div>
  );
}

function Crm({
  store,
  query,
  post,
  company,
  quote,
  view,
}: {
  store: Store;
  query: string;
  post: Post;
  company: (row: Row) => void;
  quote: (clientId: number, dealId?: number, title?: string) => void;
  view: string;
}) {
  return (
    <Stack>
      {["overview", "companies"].includes(view) && (
        <Panel
          title="Comptes entreprise"
          note={`${store.companies.length} organisations · ${store.clients.length} contacts`}
        >
          <DataTable
            query={query}
            rows={store.companies}
            empty="Aucun compte entreprise"
          >
            <Col
              title="Entreprise"
              render={(r) => (
                <>
                  <b>{r.name}</b>
                  <small>
                    {[r.industry, r.country].filter(Boolean).join(" · ")}
                  </small>
                </>
              )}
            />
            <Col
              title="Contacts"
              render={(r) => (
                <strong>
                  {store.clients.filter((c) => c.companyId === r.id).length}
                </strong>
              )}
            />
            <Col
              title="Sites"
              render={(r) =>
                store.clientSites.filter((s) => s.companyId === r.id).length
              }
            />
            <Col
              title="Interventions"
              render={(r) =>
                store.interventions.filter((i) => i.companyId === r.id).length
              }
            />
            <Col
              title="Priorité"
              render={(r) => <Badge value={r.priority} />}
            />
            <Col
              title="Statut"
              render={(r) => (
                <Status
                  value={r.status}
                  options={[
                    ["prospect", "Prospect"],
                    ["client", "Client"],
                    ["inactive", "Inactif"],
                  ]}
                  change={(status) =>
                    post({ action: "updateCompanyStatus", id: r.id, status })
                  }
                />
              )}
            />
            <Col
              title="Dossier"
              render={(r) => (
                <button className="text-action" onClick={() => company(r)}>
                  Ouvrir
                </button>
              )}
            />
          </DataTable>
        </Panel>
      )}
      {["overview", "pipeline"].includes(view) && (
        <Panel
          title="Pipeline commercial"
          note={`${store.deals.length} opportunités`}
        >
          <DataTable
            query={query}
            rows={store.deals}
            empty="Aucune opportunité"
          >
            <Col
              title="Opportunité"
              render={(r) => (
                <>
                  <b>{r.title}</b>
                  <small>
                    {byId(store.clients, r.clientId)?.company ||
                      byId(store.clients, r.clientId)?.name}
                  </small>
                </>
              )}
            />
            <Col
              title="Valeur"
              render={(r) => <strong>{money(r.valueXof)}</strong>}
            />
            <Col title="Prochaine action" field="nextAction" />
            <Col
              title="Étape"
              render={(r) => (
                <Status
                  value={r.stage}
                  options={[
                    ["qualification", "Qualification"],
                    ["proposal", "Offre"],
                    ["negotiation", "Négociation"],
                    ["won", "Gagné"],
                    ["lost", "Perdu"],
                  ]}
                  change={(status) =>
                    post({ action: "updateDealStage", id: r.id, status })
                  }
                />
              )}
            />
            <Col
              title="Suite"
              render={(r) => {
                const document = store.documents.find(
                  (row) => row.kind === "quote" && row.dealId === r.id,
                );
                return document ? (
                  <a
                    className="text-action"
                    href={`/quote/${document.paymentToken}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Voir le devis
                  </a>
                ) : (
                  <button
                    className="text-action"
                    onClick={() =>
                      quote(Number(r.clientId), Number(r.id), String(r.title))
                    }
                  >
                    Créer le devis
                  </button>
                );
              }}
            />
          </DataTable>
        </Panel>
      )}
      {view === "requests" && (
        <Panel
          title="Demandes web"
          note="Créées automatiquement depuis le site"
        >
          <DataTable
            query={query}
            rows={store.quoteRequests}
            empty="Aucune demande web"
          >
            <Col
              title="Prospect"
              render={(r) => (
                <>
                  <b>{r.company || r.contactName}</b>
                  <small>{r.contactName}</small>
                </>
              )}
            />
            <Col title="Service" field="service" />
            <Col title="Téléphone" field="phone" />
            <Col title="Statut" render={(r) => <Badge value={r.status} />} />
            <Col
              title="Workflow"
              render={(r) => {
                const deal = store.deals.find((row) =>
                  String(row.title).includes(`#${r.id}`),
                );
                if (!deal) return <small>Opportunité à rattacher</small>;
                const document = store.documents.find(
                  (row) => row.kind === "quote" && row.dealId === deal.id,
                );
                if (document)
                  return (
                    <a
                      className="text-action"
                      href={`/quote/${document.paymentToken}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Voir le devis
                    </a>
                  );
                return (
                  <button
                    className="text-action"
                    onClick={async () => {
                      await post({
                        action: "updateDealQuoteRequestStatus",
                        id: r.id,
                        status: "qualified",
                      });
                      quote(deal.clientId, deal.id, deal.title);
                    }}
                  >
                    Qualifier et chiffrer
                  </button>
                );
              }}
            />
          </DataTable>
        </Panel>
      )}
      {view === "contacts" && (
        <Panel
          title="Contacts"
          note={`${store.clients.length} personnes rattachées`}
        >
          <DataTable
            query={query}
            rows={store.clients as unknown as Row[]}
            empty="Aucun contact"
          >
            <Col
              title="Contact"
              render={(r) => (
                <>
                  <b>{r.name}</b>
                  <small>{r.jobTitle || r.company || "Particulier"}</small>
                </>
              )}
            />
            <Col
              title="Entreprise"
              render={(r) =>
                byId(store.companies, r.companyId)?.name || r.company || "—"
              }
            />
            <Col title="E-mail" field="email" />
            <Col title="Téléphone" field="phone" />
            <Col title="Statut" render={(r) => <Badge value={r.status} />} />
          </DataTable>
        </Panel>
      )}
    </Stack>
  );
}

function Sales({
  store,
  query,
  post,
  view,
}: {
  store: Store;
  query: string;
  post: Post;
  view: string;
}) {
  const [documentFilter, setDocumentFilter] = useState("action");
  const quoteMessage = (row: Row) =>
    `Bonjour, veuillez consulter le devis ${row.number} d’Exploit Engineering : ${location.origin}/quote/${row.paymentToken}`;
  const quotes = store.documents.filter((row) => row.kind === "quote");
  const invoices = store.documents.filter((row) => row.kind === "invoice");
  const acceptedToInvoice = quotes.filter(
    (row) =>
      row.status === "accepted" &&
      !invoices.some((invoice) => invoice.sourceDocumentId === row.id),
  );
  const unpaidInvoices = invoices.filter(
    (row) => !["paid", "cancelled"].includes(row.status),
  );
  const documentRows = store.documents.filter((row) => {
    if (documentFilter === "quote") return row.kind === "quote";
    if (documentFilter === "invoice") return row.kind === "invoice";
    if (documentFilter === "action")
      return acceptedToInvoice.some((quote) => quote.id === row.id) ||
        unpaidInvoices.some((invoice) => invoice.id === row.id);
    return true;
  });
  const shareQuote = async (row: Row) => {
    await navigator.clipboard.writeText(
      `${location.origin}/quote/${row.paymentToken}`,
    );
    if (row.status === "draft")
      await post({ action: "updateDocumentStatus", id: row.id, status: "sent" });
  };
  const shareInvoice = async (row: Row) => {
    await navigator.clipboard.writeText(
      `${location.origin}/pay/${row.paymentToken}`,
    );
    if (row.status === "draft")
      await post({ action: "updateDocumentStatus", id: row.id, status: "sent" });
  };
  return (
    <Stack>
      {["overview", "orders"].includes(view) && (
        <Panel
          title="Commandes clients"
          note={`${money(store.salesOrders.reduce((s, r) => s + Number(r.totalXof || 0), 0))} engagés`}
        >
          <DataTable
            query={query}
            rows={store.salesOrders}
            empty="Aucune commande client"
          >
            <Col
              title="Commande"
              render={(r) => (
                <>
                  <b>{r.number}</b>
                  <small>{r.title}</small>
                </>
              )}
            />
            <Col
              title="Client"
              render={(r) =>
                byId(store.clients, r.clientId)?.company ||
                byId(store.clients, r.clientId)?.name
              }
            />
            <Col
              title="Montant"
              render={(r) => <strong>{money(r.totalXof)}</strong>}
            />
            <Col title="Livraison" field="deliveryDate" />
            <Col
              title="Workflow"
              render={(r) => (
                <Status
                  value={r.status}
                  options={workflow.sales}
                  change={(status) =>
                    post({ action: "updateSalesOrderStatus", id: r.id, status })
                  }
                />
              )}
            />
          </DataTable>
        </Panel>
      )}
      {["overview", "documents"].includes(view) && (
        <Panel
          title="Cycle devis → facture"
          note="Une seule saisie, puis des actions guidées jusqu’au règlement"
        >
          <div className="document-flow">
            <div><span>1</span><b>Préparer le devis</b><small>{quotes.filter((row) => row.status === "draft").length} brouillon(s)</small></div>
            <div><span>2</span><b>Partager & faire valider</b><small>{quotes.filter((row) => row.status === "sent").length} en attente</small></div>
            <div className={acceptedToInvoice.length ? "needs-action" : ""}><span>3</span><b>Facturer en un clic</b><small>{acceptedToInvoice.length} à traiter</small></div>
            <div><span>4</span><b>Encaisser</b><small>{unpaidInvoices.length} facture(s) ouverte(s)</small></div>
          </div>
          <div className="document-filters" aria-label="Filtrer les documents">
            {[["action", `À traiter (${acceptedToInvoice.length + unpaidInvoices.length})`], ["quote", `Devis (${quotes.length})`], ["invoice", `Factures (${invoices.length})`], ["all", "Tous"]].map(([id, label]) => <button key={id} className={documentFilter === id ? "active" : ""} onClick={() => setDocumentFilter(id)}>{label}</button>)}
          </div>
          <DataTable
            query={query}
            rows={documentRows as unknown as Row[]}
            empty={documentFilter === "action" ? "Aucune action en attente" : "Aucun document"}
          >
            <Col
              title="Document"
              render={(r) => (
                <a
                  className="document-link"
                  href={`/${r.kind === "invoice" ? "pay" : "quote"}/${r.paymentToken}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Voir ${r.kind === "invoice" ? "la facture" : "le devis"} ${r.number}`}
                >
                  <b>{r.number}</b>
                  <small>{r.title}</small>
                </a>
              )}
            />
            <Col
              title="Client"
              render={(r) =>
                byId(store.clients, r.clientId)?.company ||
                byId(store.clients, r.clientId)?.name ||
                "—"
              }
            />
            <Col
              title="Montant"
              render={(r) => (
                <>
                  <strong>{money(r.totalXof)}</strong>
                  <small>
                    {
                      store.documentLines.filter(
                        (line) => line.documentId === r.id,
                      ).length
                    }{" "}
                    ligne(s){Number(r.depositPercent) > 0 ? ` · acompte ${r.depositPercent}%` : ""}
                  </small>
                </>
              )}
            />
            <Col
              title="Statut"
              render={(r) => <Badge value={r.status} />}
            />
            <Col
              title="Action suivante"
              render={(r) => {
                const generatedInvoice = invoices.find(
                  (invoice) => invoice.sourceDocumentId === r.id,
                );
                if (r.kind === "quote" && r.status === "accepted" && !generatedInvoice)
                  return <button className="document-primary-action" onClick={() => post({ action: "convertDocumentToInvoice", documentId: r.id })}>Créer la facture →</button>;
                if (r.kind === "quote" && generatedInvoice)
                  return <span className="document-complete">✓ {generatedInvoice.number} créée</span>;
                if (r.kind === "quote" && ["draft", "sent"].includes(String(r.status)))
                  return (
                    <div className="row-actions document-share">
                      <a className="document-primary-action" href={`/quote/${r.paymentToken}`} target="_blank" rel="noreferrer">Voir le devis</a>
                      <button className="text-action" onClick={() => void shareQuote(r)}>Copier le lien</button>
                    <a
                      className="text-action"
                      onClick={() => r.status === "draft" && void post({ action: "updateDocumentStatus", id: r.id, status: "sent" })}
                      href={`mailto:${byId(store.clients, r.clientId)?.email || ""}?subject=${encodeURIComponent(`Devis EEG ${r.number}`)}&body=${encodeURIComponent(quoteMessage(r))}`}
                    >
                      E-mail
                    </a>
                    <a
                      className="text-action"
                      target="_blank"
                      href={`https://wa.me/?text=${encodeURIComponent(quoteMessage(r))}`}
                    >
                      WhatsApp
                    </a>
                    </div>
                  );
                if (r.kind === "invoice" && r.status !== "paid")
                  return <div className="row-actions document-share"><a className="document-primary-action" href={`/pay/${r.paymentToken}`} target="_blank" rel="noreferrer">Voir la facture</a><button className="text-action" onClick={() => void shareInvoice(r)}>Copier le lien</button></div>;
                if (r.status === "paid") return <div className="row-actions document-share"><a className="document-primary-action" href={`/pay/${r.paymentToken}`} target="_blank" rel="noreferrer">Voir la facture</a><span className="document-complete">✓ Réglée</span></div>;
                return <span className="document-complete">Classé</span>;
              }}
            />
          </DataTable>
        </Panel>
      )}
      {view === "payments" && (
        <Panel
          title="Paiements"
          note={`${store.payments.filter((row) => row.status === "paid").length} règlements confirmés`}
        >
          <DataTable query={query} rows={store.payments} empty="Aucun paiement">
            <Col title="Référence" render={(r) => <b>{r.reference}</b>} />
            <Col
              title="Document"
              render={(r) => byId(store.documents, r.documentId)?.number || "—"}
            />
            <Col
              title="Montant"
              render={(r) => <strong>{money(r.amountXof)}</strong>}
            />
            <Col title="Moyen" field="provider" />
            <Col title="Statut" render={(r) => <Badge value={r.status} />} />
          </DataTable>
        </Panel>
      )}
    </Stack>
  );
}

function Projects({
  store,
  query,
  post,
  view,
}: {
  store: Store;
  query: string;
  post: Post;
  view: string;
}) {
  const rows = filter(store.projects as unknown as Row[], query);
  return (
    <Stack>
      {["overview", "projects"].includes(view) && (
        <div className="project-ops-grid">
          {rows.map((r) => (
            <article className="ops-card" key={r.id}>
              <div className="ops-card-head">
                <Badge value={r.status} />
                <small>{r.deadline || "Sans échéance"}</small>
              </div>
              <h3>{r.name}</h3>
              <p>
                {byId(store.clients, r.clientId)?.company ||
                  byId(store.clients, r.clientId)?.name}
              </p>
              <div className="progress">
                <i style={{ width: `${r.progress}%` }} />
              </div>
              <div className="progress-meta">
                <b>{r.progress}%</b>
                <span>{money(r.budgetXof)}</span>
              </div>
              <label>
                {store.tasks.some((task) => task.projectId === r.id)
                  ? `Avancement calculé depuis ${store.tasks.filter((task) => task.projectId === r.id).length} tâche(s)`
                  : "Avancement manuel"}
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={Number(r.progress)}
                  disabled={store.tasks.some((task) => task.projectId === r.id)}
                  onChange={(e) =>
                    post({
                      action: "updateProjectProgress",
                      id: r.id,
                      progress: e.target.value,
                    })
                  }
                />
              </label>
            </article>
          ))}
        </div>
      )}
      {["overview", "tasks"].includes(view) && (
        <Panel
          title="Tâches projet"
          note={`${store.tasks.filter((t) => t.status !== "done").length} tâches ouvertes`}
        >
          <DataTable query={query} rows={store.tasks} empty="Aucune tâche">
            <Col
              title="Tâche"
              render={(r) => (
                <>
                  <b>{r.title}</b>
                  <small>{byId(store.projects, r.projectId)?.name}</small>
                </>
              )}
            />
            <Col title="Responsable" field="assignee" />
            <Col
              title="Charge"
              render={(r) => `${r.loggedHours || 0}h / ${r.plannedHours || 0}h`}
            />
            <Col title="Échéance" field="dueDate" />
            <Col
              title="Statut"
              render={(r) => (
                <Status
                  value={r.status}
                  options={workflow.tasks}
                  change={(status) =>
                    post({ action: "updateTaskStatus", id: r.id, status })
                  }
                />
              )}
            />
          </DataTable>
        </Panel>
      )}
    </Stack>
  );
}

function Interventions({
  store,
  query,
  post,
  evidence,
  company,
  view,
}: {
  store: Store;
  query: string;
  post: Post;
  evidence: (row: Row) => void;
  company: (row: Row) => void;
  view: string;
}) {
  const open = store.interventions.filter(
      (row) => !["completed", "cancelled"].includes(String(row.status)),
    ),
    completed = store.interventions.filter((row) => row.status === "completed"),
    rows =
      view === "open"
        ? open
        : view === "urgent"
          ? open.filter((row) =>
              ["high", "critical"].includes(String(row.priority)),
            )
          : view === "completed"
            ? completed
            : store.interventions;
  const resolution = store.interventions.length
    ? Math.round((completed.length / store.interventions.length) * 100)
    : 0;
  return (
    <Stack>
      <div className="kpis intervention-kpis">
        <Kpi
          label="Interventions ouvertes"
          value={String(open.length)}
          note="À planifier ou exécuter"
        />
        <Kpi
          label="Prioritaires"
          value={String(
            open.filter((row) =>
              ["high", "critical"].includes(String(row.priority)),
            ).length,
          )}
          note="Action requise"
        />
        <Kpi
          label="Équipes affectées"
          value={String(
            new Set(open.map((row) => row.technician).filter(Boolean)).size,
          )}
          note="Techniciens / équipes"
        />
        <Kpi
          label="Taux de résolution"
          value={`${resolution}%`}
          note={`${completed.length} terminées`}
        />
      </div>
      <Panel
        title={
          view === "completed"
            ? "Interventions terminées"
            : view === "urgent"
              ? "Interventions prioritaires"
              : "Planning des interventions"
        }
        note={`${rows.length} intervention${rows.length > 1 ? "s" : ""}`}
      >
        <DataTable
          query={query}
          rows={rows}
          empty="Aucune intervention dans cette vue"
        >
          <Col
            title="Intervention"
            render={(r) => (
              <>
                <b>{r.title}</b>
                <small>{r.scheduleOrigin === "qr_report" ? `Signalement QR · ${r.site || "atelier"}` : r.site}</small>
              </>
            )}
          />
          <Col
            title="Compte client"
            render={(r) => {
              const account = byId(store.companies, r.companyId);
              return account ? (
                <button
                  className="client-link"
                  onClick={() => company(account)}
                >
                  {account.name}
                </button>
              ) : (
                byId(store.clients, r.clientId)?.company ||
                  byId(store.clients, r.clientId)?.name
              );
            }}
          />
          <Col
            title="Contact"
            render={(r) => byId(store.clients, r.clientId)?.name}
          />
          <Col title="Type" field="interventionType" />
          <Col title="Technicien" field="technician" />
          <Col title="Planification" field="scheduledAt" />
          <Col title="Priorité" render={(r) => <Badge value={r.priority} />} />
          <Col
            title="Workflow"
            render={(r) => (
              <Status
                value={r.status}
                options={workflow.interventions}
                change={(status) =>
                  post({ action: "updateInterventionStatus", id: r.id, status })
                }
              />
            )}
          />
          <Col
            title="Terrain"
            render={(r) => (
              <div className="row-actions">
                <button className="text-action" onClick={() => evidence(r)}>
                  Dossier
                </button>
                <a
                  className="text-action"
                  href={`/api/erp/reports/intervention/${r.id}`}
                  target="_blank"
                >
                  PDF
                </a>
              </div>
            )}
          />
        </DataTable>
      </Panel>
    </Stack>
  );
}

function Maintenance({
  store,
  query,
  view,
  open,
}: {
  store: Store;
  query: string;
  view: string;
  open: () => void;
}) {
  return (
    <AssetManagement
      store={store}
      query={query}
      view={view}
      open={open}
      tenantCompanyId={store.scope.activeCompanyId}
    />
  );
}

function Production({
  store,
  query,
  post,
  view,
}: {
  store: Store;
  query: string;
  post: Post;
  view: string;
}) {
  const source =
    view === "active"
      ? store.workOrders.filter((row) => row.status !== "completed")
      : view === "completed"
        ? store.workOrders.filter((row) => row.status === "completed")
        : store.workOrders;
  return (
    <div className="project-ops-grid">
      {filter(source, query).map((r) => (
        <article className="ops-card" key={r.id}>
          <div className="ops-card-head">
            <Badge value={r.status} />
            <small>{r.reference}</small>
          </div>
          <h3>{r.title}</h3>
          <p>{byId(store.projects, r.projectId)?.name || "Ordre interne"}</p>
          <div className="progress">
            <i style={{ width: `${r.progress}%` }} />
          </div>
          <div className="progress-meta">
            <b>{r.progress}%</b>
            <span>
              {r.plannedStart || "À planifier"} → {r.plannedEnd || "—"}
            </span>
          </div>
          <label>
            Avancement
            <input
              type="range"
              min="0"
              max="100"
              value={Number(r.progress)}
              onChange={(e) =>
                post({
                  action: "updateWorkOrderProgress",
                  id: r.id,
                  progress: e.target.value,
                })
              }
            />
          </label>
        </article>
      ))}
    </div>
  );
}

function Stock({
  store,
  query,
  post,
  view,
}: {
  store: Store;
  query: string;
  post: Post;
  view: string;
}) {
  const rows =
    view === "alerts"
      ? store.inventory.filter(
          (r) => Number(r.quantity) <= Number(r.minimumStock),
        )
      : store.inventory;
  return (
    <Panel
      title={view === "alerts" ? "Articles en alerte" : "Inventaire"}
      note={`${store.inventory.filter((r) => Number(r.quantity) <= Number(r.minimumStock)).length} seuils d’alerte`}
    >
      <DataTable query={query} rows={rows} empty="Aucun article dans cette vue">
        <Col title="Référence" render={(r) => <b>{r.sku}</b>} />
        <Col title="Désignation" field="name" />
        <Col title="Catégorie" field="category" />
        <Col title="Emplacement" field="location" />
        <Col
          title="Stock"
          render={(r) => (
            <div
              className={
                Number(r.quantity) <= Number(r.minimumStock)
                  ? "stock-alert"
                  : "stock-ok"
              }
            >
              <input
                aria-label={`Quantité ${r.name}`}
                type="number"
                min="0"
                defaultValue={Number(r.quantity)}
                onBlur={(e) =>
                  post({
                    action: "updateInventoryQuantity",
                    id: r.id,
                    quantity: e.target.value,
                  })
                }
              />
              <span>{r.unit}</span>
            </div>
          )}
        />
        <Col title="Seuil" render={(r) => `${r.minimumStock} ${r.unit}`} />
      </DataTable>
    </Panel>
  );
}

function Finance({
  store,
  query,
  post,
  view,
}: {
  store: Store;
  query: string;
  post: Post;
  view: string;
}) {
  const billed = store.documents
      .filter((d) => d.kind === "invoice")
      .reduce((s, d) => s + d.totalXof, 0),
    paid = store.payments
      .filter((p) => p.status === "paid")
      .reduce((s, p) => s + Number(p.amountXof || 0), 0),
    spent = store.expenses.reduce((s, e) => s + Number(e.amountXof || 0), 0),
    posted = store.journalEntries.filter((e) => e.status === "posted").length;
  const journalAmount = (id: unknown) =>
    store.journalLines
      .filter((line) => line.entryId === Number(id))
      .reduce((sum, line) => sum + Number(line.debitXof || 0), 0);
  return (
    <Stack>
      {view === "overview" && (
        <div className="kpis finance-kpis">
          <Kpi label="Facturé" value={money(billed)} note="Factures émises" />
          <Kpi
            label="Encaissé"
            value={money(paid)}
            note="Paiements confirmés"
          />
          <Kpi label="Dépenses" value={money(spent)} note="Toutes écritures" />
          <Kpi
            label="Journal validé"
            value={String(posted)}
            note={`${store.ledgerAccounts.length} comptes actifs`}
          />
        </div>
      )}
      {["overview", "journal"].includes(view) && (
        <Panel
          title="Journal comptable"
          note="Partie double · contrôle d’équilibre"
        >
          <DataTable
            query={query}
            rows={store.journalEntries}
            empty="Aucune écriture"
          >
            <Col
              title="Écriture"
              render={(r) => (
                <>
                  <b>{r.number}</b>
                  <small>{r.reference}</small>
                </>
              )}
            />
            <Col title="Date" field="entryDate" />
            <Col title="Libellé" field="label" />
            <Col
              title="Montant"
              render={(r) => <strong>{money(journalAmount(r.id))}</strong>}
            />
            <Col title="Statut" render={(r) => <Badge value={r.status} />} />
            <Col
              title="Validation"
              render={(r) =>
                r.status === "posted" ? (
                  <span>Validée</span>
                ) : (
                  <button
                    className="text-action"
                    onClick={() =>
                      post({ action: "postJournalEntry", id: r.id })
                    }
                  >
                    Comptabiliser
                  </button>
                )
              }
            />
          </DataTable>
        </Panel>
      )}
      {view === "accounts" && (
        <Panel title="Plan de comptes" note="Socle SYSCOHADA personnalisable">
          <DataTable
            query={query}
            rows={store.ledgerAccounts}
            empty="Aucun compte"
          >
            <Col title="Compte" render={(r) => <b>{r.code}</b>} />
            <Col title="Intitulé" field="name" />
            <Col title="Nature" field="accountType" />
            <Col
              title="Actif"
              render={(r) => (r.active ? <Badge value="active" /> : "Non")}
            />
          </DataTable>
        </Panel>
      )}
      {view === "expenses" && (
        <Panel title="Dépenses & débours" note="Validation et règlement">
          <DataTable query={query} rows={store.expenses} empty="Aucune dépense">
            <Col
              title="Dépense"
              render={(r) => (
                <>
                  <b>{r.label}</b>
                  <small>{r.category}</small>
                </>
              )}
            />
            <Col
              title="Projet"
              render={(r) =>
                byId(store.projects, r.projectId)?.name || "Hors projet"
              }
            />
            <Col
              title="Fournisseur"
              render={(r) => byId(store.suppliers, r.supplierId)?.name || "—"}
            />
            <Col
              title="Montant"
              render={(r) => <strong>{money(r.amountXof)}</strong>}
            />
            <Col title="Date" field="expenseDate" />
            <Col
              title="Workflow"
              render={(r) => (
                <Status
                  value={r.status}
                  options={workflow.expenses}
                  change={(status) =>
                    post({ action: "updateExpenseStatus", id: r.id, status })
                  }
                />
              )}
            />
          </DataTable>
        </Panel>
      )}
    </Stack>
  );
}

function Hr({
  store,
  query,
  post,
  view,
}: {
  store: Store;
  query: string;
  post: Post;
  view: string;
}) {
  if (["overview", "employees", "contracts", "attendance", "leave", "recruitment", "onboarding", "offboarding", "skills", "training", "performance", "medical", "authorizations"].includes(view))
    return <IntegratedManagementSuite domain="hr" view={view} companyId={store.scope.activeCompanyId} />;
  return (
    <Stack>
      {["overview", "employees"].includes(view) && (
        <Panel
          title="Collaborateurs"
          note={`${store.employees.filter((e) => e.status === "active").length} actifs`}
        >
          <DataTable
            query={query}
            rows={store.employees}
            empty="Aucun collaborateur"
          >
            <Col
              title="Collaborateur"
              render={(r) => (
                <>
                  <b>{r.fullName}</b>
                  <small>{r.employeeNumber}</small>
                </>
              )}
            />
            <Col
              title="Fonction"
              render={(r) => (
                <>
                  {r.jobTitle}
                  <small>{r.department}</small>
                </>
              )}
            />
            <Col
              title="Contact"
              render={(r) => (
                <>
                  {r.phone}
                  <small>{r.email}</small>
                </>
              )}
            />
            <Col title="Qualifications" field="qualification" />
            <Col title="Statut" render={(r) => <Badge value={r.status} />} />
          </DataTable>
        </Panel>
      )}
      {view === "leave" && (
        <Panel
          title="Congés & absences"
          note={`${store.leaveRequests.filter((r) => r.status === "pending").length} demandes à traiter`}
        >
          <DataTable
            query={query}
            rows={store.leaveRequests}
            empty="Aucune demande"
          >
            <Col
              title="Collaborateur"
              render={(r) => byId(store.employees, r.employeeId)?.fullName}
            />
            <Col title="Type" field="leaveType" />
            <Col title="Début" field="startDate" />
            <Col title="Fin" field="endDate" />
            <Col
              title="Décision"
              render={(r) => (
                <Status
                  value={r.status}
                  options={workflow.leave}
                  change={(status) =>
                    post({ action: "updateLeaveStatus", id: r.id, status })
                  }
                />
              )}
            />
          </DataTable>
        </Panel>
      )}
      {["overview", "time"].includes(view) && (
        <Panel
          title="Temps de travail"
          note={`${store.timeEntries.reduce((s, r) => s + Number(r.hours || 0), 0)} heures enregistrées`}
        >
          <DataTable
            query={query}
            rows={store.timeEntries}
            empty="Aucun temps saisi"
          >
            <Col
              title="Collaborateur"
              render={(r) => byId(store.employees, r.employeeId)?.fullName}
            />
            <Col
              title="Affectation"
              render={(r) =>
                byId(store.projects, r.projectId)?.name ||
                byId(store.interventions, r.interventionId)?.title ||
                "Interne"
              }
            />
            <Col title="Date" field="workDate" />
            <Col title="Heures" render={(r) => <strong>{r.hours} h</strong>} />
            <Col title="Compte rendu" field="description" />
          </DataTable>
        </Panel>
      )}
    </Stack>
  );
}

function Quality({
  store,
  query,
  post,
  view,
}: {
  store: Store;
  query: string;
  post: Post;
  view: string;
}) {
  if (view === "standards")
    return (
      <StandardsCompliance
        query={query}
        tenantMode={store.scope.mode === "tenant"}
      />
    );
  const rows =
    view === "open"
      ? store.qualityRecords.filter((row) => row.status !== "closed")
      : view === "closed"
        ? store.qualityRecords.filter((row) => row.status === "closed")
        : store.qualityRecords;
  return (
    <Panel title="Registre qualité" note={`${rows.length} éléments affichés`}>
      <DataTable
        query={query}
        rows={rows}
        empty="Aucun contrôle qualité dans cette vue"
      >
        <Col
          title="Contrôle / action"
          render={(r) => (
            <>
              <b>{r.title}</b>
              <small>{r.recordType}</small>
            </>
          )}
        />
        <Col
          title="Projet"
          render={(r) =>
            byId(store.projects, r.projectId)?.name || "Transverse"
          }
        />
        <Col title="Gravité" render={(r) => <Badge value={r.severity} />} />
        <Col title="Responsable" field="owner" />
        <Col title="Échéance" field="dueDate" />
        <Col
          title="Workflow"
          render={(r) => (
            <Status
              value={r.status}
              options={workflow.control}
              change={(status) =>
                post({ action: "updateQualityStatus", id: r.id, status })
              }
            />
          )}
        />
      </DataTable>
    </Panel>
  );
}

function Hse({
  store,
  query,
  post,
  view,
}: {
  store: Store;
  query: string;
  post: Post;
  view: string;
}) {
  if (view === "hse-suite" || view.startsWith("hse-"))
    return <IntegratedManagementSuite domain="hse" view={view} companyId={store.scope.activeCompanyId} />;
  if (["crm-overview", "mue", "bowtie", "controls", "verify", "incident-register", "incident-reports", "reference-system", "crm-actions"].includes(view))
    return <CriticalRiskManagement view={view} companyId={store.scope.activeCompanyId} />;
  const rows =
    view === "critical"
      ? store.hseEvents.filter(
          (row) =>
            ["high", "critical"].includes(String(row.severity)) &&
            row.status !== "closed",
        )
      : view === "closed"
        ? store.hseEvents.filter((row) => row.status === "closed")
        : store.hseEvents;
  return (
    <Panel title="Registre HSE" note={`${rows.length} éléments affichés`}>
      <DataTable
        query={query}
        rows={rows}
        empty="Aucun élément HSE dans cette vue"
      >
        <Col
          title="Événement / action"
          render={(r) => (
            <>
              <b>{r.title}</b>
              <small>{r.eventType}</small>
            </>
          )}
        />
        <Col
          title="Projet"
          render={(r) =>
            byId(store.projects, r.projectId)?.name || "Transverse"
          }
        />
        <Col title="Gravité" render={(r) => <Badge value={r.severity} />} />
        <Col title="Responsable" field="actionOwner" />
        <Col title="Échéance" field="dueDate" />
        <Col
          title="Workflow"
          render={(r) => (
            <Status
              value={r.status}
              options={workflow.control}
              change={(status) =>
                post({ action: "updateHseStatus", id: r.id, status })
              }
            />
          )}
        />
      </DataTable>
    </Panel>
  );
}

function Fleet({
  store,
  query,
  post,
  view,
}: {
  store: Store;
  query: string;
  post: Post;
  view: string;
}) {
  const rows =
    view === "available"
      ? store.fleetVehicles.filter((row) => row.status === "available")
      : view === "maintenance"
        ? store.fleetVehicles.filter((row) => row.status === "maintenance")
        : store.fleetVehicles;
  return (
    <Panel
      title="Véhicules & engins"
      note={`${rows.length} véhicules affichés`}
    >
      <DataTable
        query={query}
        rows={rows}
        empty="Aucun véhicule dans cette vue"
      >
        <Col
          title="Véhicule"
          render={(r) => (
            <>
              <b>{r.makeModel}</b>
              <small>{r.registration}</small>
            </>
          )}
        />
        <Col title="Type" field="vehicleType" />
        <Col title="Conducteur" field="driver" />
        <Col title="Prochain entretien" field="nextService" />
        <Col
          title="Disponibilité"
          render={(r) => (
            <Status
              value={r.status}
              options={workflow.fleet}
              change={(status) =>
                post({ action: "updateFleetStatus", id: r.id, status })
              }
            />
          )}
        />
      </DataTable>
    </Panel>
  );
}

function Support({
  store,
  query,
  post,
  view,
}: {
  store: Store;
  query: string;
  post: Post;
  view: string;
}) {
  const rows =
    view === "open"
      ? store.tickets.filter(
          (row) => !["resolved", "closed"].includes(String(row.status)),
        )
      : view === "resolved"
        ? store.tickets.filter((row) =>
            ["resolved", "closed"].includes(String(row.status)),
          )
        : store.tickets;
  return (
    <Panel title="Tickets SAV" note={`${rows.length} tickets affichés`}>
      <DataTable query={query} rows={rows} empty="Aucun ticket dans cette vue">
        <Col
          title="Ticket"
          render={(r) => (
            <>
              <b>SAV-{String(r.id).padStart(5, "0")}</b>
              <small>{r.title}</small>
            </>
          )}
        />
        <Col
          title="Client"
          render={(r) =>
            byId(store.clients, r.clientId)?.company ||
            byId(store.clients, r.clientId)?.name
          }
        />
        <Col title="Priorité" render={(r) => <Badge value={r.priority} />} />
        <Col title="Affectation" field="assignedTo" />
        <Col
          title="Workflow"
          render={(r) => (
            <Status
              value={r.status}
              options={workflow.tickets}
              change={(status) =>
                post({ action: "updateTicketStatus", id: r.id, status })
              }
            />
          )}
        />
      </DataTable>
    </Panel>
  );
}

const exportResources = [
  [
    "companies",
    "Comptes entreprise",
    "Organisations, segmentation et coordonnées",
  ],
  ["clients", "Contacts", "Contacts liés aux comptes clients"],
  ["sites", "Sites clients", "Implantations et hiérarchie opérationnelle"],
  ["projects", "Projets", "Budgets, avancement et responsables"],
  [
    "interventions",
    "Interventions",
    "Planning, statuts et traçabilité terrain",
  ],
  ["assets", "Équipements", "Actifs, numéros de série et maintenance"],
  ["hse", "HSE & Qualité", "Événements, contrôles et actions"],
] as const;

function displayDate(value: unknown) {
  const raw = String(value || "");
  if (!raw) return "Jamais";
  const date = new Date(raw);
  return Number.isNaN(date.getTime())
    ? raw
    : date.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}
function cursorLabel(value: unknown) {
  try {
    const cursor = JSON.parse(String(value || "{}")) as Record<string, number>;
    const entries = Object.entries(cursor);
    return entries.length
      ? entries.map(([key, id]) => `${key} #${id}`).join(" · ")
      : "Initial";
  } catch {
    return "Initial";
  }
}

function DataHub({
  store,
  query,
  post,
  view,
}: {
  store: Store;
  query: string;
  post: Post;
  view: string;
}) {
  const completed = store.syncRuns.filter((row) => row.status === "completed");
  const processed = completed.reduce(
    (sum, row) => sum + Number(row.recordsWritten || 0),
    0,
  );
  const errors = store.syncConnectors.filter(
    (row) => row.status === "error",
  ).length;
  return (
    <Stack>
      {view === "overview" && (
        <>
          <section className="datahub-hero">
            <div>
              <small>EEG DATA OPERATIONS</small>
              <h2>Des données fiables, prêtes pour le pilotage.</h2>
              <p>
                Synchronisation incrémentale par point de reprise, exports
                normalisés et journal complet de chaque exécution.
              </p>
            </div>
            <a
              href="https://developer.safetyculture.com/docs/safetyculture-exporter"
              target="_blank"
              rel="noreferrer"
            >
              Benchmark SafetyCulture ↗
            </a>
          </section>
          <div className="kpis datahub-kpis">
            <Kpi
              label="Connecteurs actifs"
              value={String(
                store.syncConnectors.filter((row) => row.enabled).length,
              )}
              note={`${store.syncConnectors.length} flux configurés`}
            />
            <Kpi
              label="Exécutions réussies"
              value={String(completed.length)}
              note={`${store.syncRuns.length} exécutions journalisées`}
            />
            <Kpi
              label="Enregistrements traités"
              value={String(processed)}
              note="Écriture incrémentale"
            />
            <Kpi
              label="Erreurs actives"
              value={String(errors)}
              note={errors ? "Action requise" : "Tous les flux sont sains"}
            />
          </div>
        </>
      )}
      {["overview", "connectors"].includes(view) && (
        <section className="connector-grid">
          {store.syncConnectors.map((connector) => {
            const latest = store.syncRuns.find(
              (run) => run.connectorId === connector.id,
            );
            return (
              <article
                key={connector.id}
                className={`connector-card ${connector.status}`}
              >
                <header>
                  <div>
                    <span>↻</span>
                    <div>
                      <small>{connector.resourceGroup}</small>
                      <h3>{connector.name}</h3>
                    </div>
                  </div>
                  <Badge value={connector.status} />
                </header>
                <p>{connector.description}</p>
                <dl>
                  <div>
                    <dt>Mode</dt>
                    <dd>{connector.incremental ? "Incrémental" : "Complet"}</dd>
                  </div>
                  <div>
                    <dt>Cadence cible</dt>
                    <dd>{connector.schedule}</dd>
                  </div>
                  <div>
                    <dt>Dernier succès</dt>
                    <dd>{displayDate(connector.lastCompletedAt)}</dd>
                  </div>
                  <div>
                    <dt>Point de reprise</dt>
                    <dd>{cursorLabel(connector.lastCursor)}</dd>
                  </div>
                </dl>
                {latest && (
                  <div className="connector-latest">
                    <span>{latest.message || "Exécution journalisée"}</span>
                    <b>{latest.recordsWritten || 0} lignes</b>
                  </div>
                )}
                <footer>
                  <button
                    className="sync-button"
                    disabled={
                      !connector.enabled || connector.status === "running"
                    }
                    onClick={() =>
                      post({ action: "runSyncConnector", id: connector.id })
                    }
                  >
                    {connector.status === "running"
                      ? "Synchronisation…"
                      : "Synchroniser"}
                  </button>
                  <button
                    className="toggle-button"
                    onClick={() =>
                      post({ action: "toggleSyncConnector", id: connector.id })
                    }
                  >
                    {connector.enabled ? "Mettre en pause" : "Activer"}
                  </button>
                </footer>
              </article>
            );
          })}
        </section>
      )}
      {view === "history" && (
        <Panel
          title="Journal des synchronisations"
          note="Traçabilité des exécutions, volumes et points de reprise"
        >
          <DataTable
            query={query}
            rows={store.syncRuns}
            empty="Aucune synchronisation exécutée"
          >
            <Col
              title="Flux"
              render={(r) => (
                <>
                  <b>
                    {byId(store.syncConnectors, r.connectorId)?.name ||
                      "Connecteur"}
                  </b>
                  <small>{r.mode}</small>
                </>
              )}
            />
            <Col title="Démarrage" render={(r) => displayDate(r.startedAt)} />
            <Col title="Fin" render={(r) => displayDate(r.completedAt)} />
            <Col
              title="Volumes"
              render={(r) => <strong>{r.recordsWritten || 0} lignes</strong>}
            />
            <Col
              title="Résultat"
              render={(r) => (
                <>
                  <Badge value={r.status} />
                  <small>{r.message}</small>
                </>
              )}
            />
            <Col
              title="Checkpoint"
              render={(r) => (
                <span className="cursor-cell">{cursorLabel(r.cursor)}</span>
              )}
            />
          </DataTable>
        </Panel>
      )}
      {view === "exports" && (
        <>
          <section className="export-grid">
            {exportResources.map(([id, name, description]) => (
              <article key={id}>
                <span>⇩</span>
                <div>
                  <h3>{name}</h3>
                  <p>{description}</p>
                </div>
                <div className="export-actions">
                  <a href={`/api/erp/exports?resource=${id}&format=csv`}>CSV</a>
                  <a href={`/api/erp/exports?resource=${id}&format=json`}>
                    JSON
                  </a>
                </div>
              </article>
            ))}
          </section>
          <Panel
            title="Historique des exports"
            note="Chaque téléchargement est journalisé"
          >
            <DataTable
              query={query}
              rows={store.exportJobs}
              empty="Aucun export généré"
            >
              <Col
                title="Fichier"
                render={(r) => (
                  <>
                    <b>{r.filename}</b>
                    <small>{r.resource}</small>
                  </>
                )}
              />
              <Col title="Format" render={(r) => <Badge value={r.format} />} />
              <Col
                title="Lignes"
                render={(r) => <strong>{r.recordCount}</strong>}
              />
              <Col title="Demandé par" field="requestedBy" />
              <Col title="Date" render={(r) => displayDate(r.completedAt)} />
              <Col title="Statut" render={(r) => <Badge value={r.status} />} />
            </DataTable>
          </Panel>
        </>
      )}
      {view === "architecture" && <TechnicalArchitecture />}
    </Stack>
  );
}

function TechnicalArchitecture() {
  const stack = [
    {
      icon: "UI",
      layer: "Expérience web & PWA",
      title: "Next.js 16 + React 19",
      detail:
        "Application TypeScript rendue par Vinext/Vite, responsive, avec Service Worker et file d’opérations hors ligne.",
      tags: ["Next.js 16.2.6", "React 19.2.6", "TypeScript 5.9", "Vite 8"],
    },
    {
      icon: "API",
      layer: "Services métier",
      title: "Route Handlers côté serveur",
      detail:
        "Les API ERP, paiements, fichiers, QR, inspections et rapports sont exécutées dans le même produit modulaire.",
      tags: ["App Router", "API serveur", "PDF", "QR Code"],
    },
    {
      icon: "DB",
      layer: "Données structurées",
      title: "Cloudflare D1 + Drizzle ORM",
      detail:
        "Base relationnelle compatible SQLite, migrations versionnées et accès serveur typé avec filtrage systématique par entreprise.",
      tags: ["D1", "Drizzle 0.45", "Migrations SQL", "Audit"],
    },
    {
      icon: "OBJ",
      layer: "Documents & preuves",
      title: "Cloudflare R2",
      detail:
        "Stockage objet des pièces jointes, photos, logos et preuves opérationnelles, séparé de la base transactionnelle.",
      tags: ["R2", "Pièces jointes", "Photos", "Rapports"],
    },
    {
      icon: "IAM",
      layer: "Identité & autorisations",
      title: "Authentification ChatGPT + RBAC",
      detail:
        "Sessions authentifiées, rôles, permissions, appartenances aux entreprises et contrôle d’accès côté serveur.",
      tags: ["SSO ChatGPT", "RBAC", "Moindre privilège", "Journal d’audit"],
    },
    {
      icon: "TEN",
      layer: "Architecture SaaS",
      title: "Multi-tenant strict",
      detail:
        "EEG dispose du hub consolidé. Chaque client reste isolé par companyId et par périmètre d’habilitation.",
      tags: ["Hub EEG", "Tenant actif", "Isolation serveur", "Traçabilité"],
    },
  ];
  const currentPipeline = [
    ["01", "Code validé", "Sources TypeScript et migrations contrôlées"],
    ["02", "Qualité", "Installation, lint, tests et build de production"],
    ["03", "Version", "Commit Git et version Sites immuable"],
    ["04", "Production", "Déploiement privé sur le runtime Cloudflare"],
  ];
  const githubPipeline = [
    ["Branche", "feature/*", "Développement isolé et revue avant fusion"],
    ["Pull Request", "GitHub Actions", "Lint, tests, build et contrôle des migrations"],
    ["Main", "Release approuvée", "Création d’une version de production traçable"],
    ["Déploiement", "OpenAI Sites", "Publication puis vérification de l’état"],
  ];
  return (
    <div className="tech-architecture">
      <section className="tech-hero">
        <div>
          <small>ARCHITECTURE TECHNIQUE · ÉTAT VÉRIFIÉ AU 25/07/2026</small>
          <h2>Un ERP full-stack déployé au plus près des données.</h2>
          <p>
            Une seule base de code TypeScript couvre l’interface, les API et les
            processus métier. L’exécution serverless limite l’administration
            d’infrastructure, tandis que D1 et R2 séparent les données
            transactionnelles des documents.
          </p>
        </div>
        <div className="tech-statuses">
          <span className="ready">
            <i>●</i>
            <b>Production</b>
            <small>Active</small>
          </span>
          <span className="ready">
            <i>●</i>
            <b>Hébergement</b>
            <small>Sites + Cloudflare</small>
          </span>
          <span className="pending">
            <i>●</i>
            <b>GitHub</b>
            <small>À connecter</small>
          </span>
        </div>
      </section>

      <section className="tech-stack-section">
        <header>
          <div>
            <small>STACK EN PRODUCTION</small>
            <h3>Composants réellement utilisés</h3>
          </div>
          <span>6 couches vérifiées dans le code</span>
        </header>
        <div className="tech-stack-grid">
          {stack.map((item) => (
            <article key={item.title}>
              <header>
                <span>{item.icon}</span>
                <small>{item.layer}</small>
              </header>
              <h4>{item.title}</h4>
              <p>{item.detail}</p>
              <div>
                {item.tags.map((tag) => (
                  <b key={tag}>{tag}</b>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="tech-hosting">
        <header>
          <small>HÉBERGEMENT & DONNÉES</small>
          <h3>OpenAI Sites pilote le déploiement sur Cloudflare</h3>
        </header>
        <div className="tech-hosting-flow" aria-label="Architecture d’hébergement">
          <article>
            <span>1</span>
            <div>
              <small>COUCHE DE DÉPLOIEMENT</small>
              <h4>OpenAI Sites</h4>
              <p>Versionne, construit, publie et vérifie chaque livraison.</p>
            </div>
          </article>
          <i>→</i>
          <article>
            <span>2</span>
            <div>
              <small>RUNTIME</small>
              <h4>Cloudflare Workers</h4>
              <p>Exécute l’application web et les API côté serveur.</p>
            </div>
          </article>
          <i>→</i>
          <article>
            <span>3</span>
            <div>
              <small>PERSISTANCE</small>
              <h4>D1 + R2</h4>
              <p>Conserve les enregistrements métier et les fichiers.</p>
            </div>
          </article>
        </div>
        <div className="tech-hosting-notes">
          <p>
            <b>Responsabilité EEG</b>
            Modèle de données, règles métier, permissions, migrations et qualité
            du code.
          </p>
          <p>
            <b>Responsabilité plateforme</b>
            Runtime serverless, ressources Cloudflare, version de production et
            routage du domaine.
          </p>
        </div>
      </section>

      <section className="tech-cicd">
        <div className="tech-current-pipeline">
          <header>
            <div>
              <small>FLUX ACTUEL · OPÉRATIONNEL</small>
              <h3>Sites gère aujourd’hui la livraison</h3>
            </div>
            <span className="tech-state ready">ACTIF</span>
          </header>
          <div>
            {currentPipeline.map(([number, title, detail]) => (
              <article key={number}>
                <span>{number}</span>
                <div>
                  <h4>{title}</h4>
                  <p>{detail}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
        <div className="tech-github-pipeline">
          <header>
            <div>
              <small>CIBLE GITHUB · À CONFIGURER</small>
              <h3>GitHub devient la source de vérité</h3>
            </div>
            <span className="tech-state pending">NON CONNECTÉ</span>
          </header>
          <p className="tech-truth">
            Le dépôt de production actuel est interne à Sites. Aucune connexion
            GitHub ni workflow GitHub Actions n’est présent dans ce projet à ce
            jour.
          </p>
          <div className="github-flow">
            {githubPipeline.map(([stage, tool, detail]) => (
              <article key={stage}>
                <small>{stage}</small>
                <h4>{tool}</h4>
                <p>{detail}</p>
              </article>
            ))}
          </div>
          <div className="tech-guardrail">
            <b>Point à confirmer avant automatisation</b>
            <span>
              Le mécanisme d’autorisation permettant à GitHub Actions de créer
              et déployer une version Sites n’est pas configuré. Tant qu’il
              n’est pas validé, la mise en production reste pilotée par le
              workflow Sites sécurisé.
            </span>
          </div>
        </div>
      </section>

      <section className="tech-controls">
        <header>
          <small>PLAN DE MISE EN PLACE CI/CD</small>
          <h3>Six contrôles avant de connecter GitHub</h3>
        </header>
        <div>
          {[
            ["01", "Créer un dépôt GitHub privé et protéger la branche main."],
            ["02", "Importer l’historique Git sans exposer de secrets."],
            ["03", "Ajouter un workflow CI : installation, lint, tests et build."],
            ["04", "Contrôler les migrations D1 dans chaque Pull Request."],
            ["05", "Définir l’approbation de production et le mécanisme de déploiement Sites."],
            ["06", "Tester la restauration vers une version Sites antérieure."],
          ].map(([number, text]) => (
            <article key={number}>
              <span>{number}</span>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="tech-sources">
        <b>Sources techniques vérifiées</b>
        <span>
          package.json · .openai/hosting.json · vite.config.ts ·
          worker/index.ts · db/index.ts · app/crm/auth.ts · lib/offline.ts ·
          configuration Git du projet
        </span>
      </section>
    </div>
  );
}

function NotificationCenter({ tenantId }: { tenantId: number | null }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Row[]>([]);
  const [unread, setUnread] = useState(0);
  const last = useRef(0);
  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (tenantId) params.set("tenantId", String(tenantId));
      const r = await fetch(
        `/api/erp/notifications${params.size ? `?${params}` : ""}`,
      );
      const b = await r.json();
      if (!r.ok) return;
      const rows = (b.notifications || []) as Row[];
      setItems(rows);
      setUnread(Number(b.unread) || 0);
      const newest = rows.find((row) => !row.isRead);
      if (
        newest &&
        Number(newest.id) > last.current &&
        last.current &&
        "Notification" in window &&
        Notification.permission === "granted"
      )
        new Notification(String(newest.title), {
          body: String(newest.message),
          icon: "/assets/exploit-logo-transparent.png",
        });
      last.current = Math.max(last.current, Number(rows[0]?.id || 0));
    } catch {}
  }, [tenantId]);
  useEffect(() => {
    const initial = setTimeout(() => void load(), 0);
    const timer = setInterval(load, 30000);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [load]);
  async function toggle() {
    setOpen((value) => !value);
    if ("Notification" in window && Notification.permission === "default")
      await Notification.requestPermission();
  }
  async function read(id?: number) {
    await fetch("/api/erp/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(id ? { id } : { all: true }),
        tenantScopeId: tenantId,
      }),
    });
    await load();
  }
  return (
    <div className="notification-center">
      <button
        className="notification-trigger"
        onClick={toggle}
        aria-label="Notifications"
      >
        ♢{unread > 0 && <b>{unread}</b>}
      </button>
      {open && (
        <div className="notification-popover">
          <header>
            <div>
              <small>CENTRE D’ALERTES</small>
              <h3>Notifications</h3>
            </div>
            {unread > 0 && <button onClick={() => read()}>Tout lire</button>}
          </header>
          <div>
            {items.length ? (
              items.map((item) => (
                <button
                  className={item.isRead ? "read" : ""}
                  key={item.id}
                  onClick={() => read(item.id)}
                >
                  <b>{item.title}</b>
                  <span>{item.message}</span>
                  <small>
                    {String(item.createdAt || "").replace("T", " ")}
                  </small>
                </button>
              ))
            ) : (
              <p>Aucune notification</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CompanyDossier({
  company,
  store,
  close,
  post,
  quote,
  refresh,
}: {
  company: Row;
  store: Store;
  close: () => void;
  post: Post;
  quote: (clientId: number) => void;
  refresh: () => Promise<void>;
}) {
  const contacts = store.clients.filter((row) => row.companyId === company.id);
  const sites = store.clientSites.filter((row) => row.companyId === company.id);
  const interventions = store.interventions.filter(
    (row) => row.companyId === company.id,
  );
  const projects = store.projects.filter((row) => row.companyId === company.id);
  const documents = store.documents.filter(
    (row) =>
      Number(row.companyId) === company.id ||
      contacts.some((contact) => contact.id === row.clientId),
  );
  const billed = documents
    .filter((row) => row.kind === "invoice")
    .reduce((sum, row) => sum + Number(row.totalXof || 0), 0);
  return (
    <div className="modal-bg dossier-bg">
      <section className="company-dossier">
        <header>
          <div>
            <small>DOSSIER CLIENT EEG</small>
            <h2>{company.name}</h2>
            <p>
              {[company.category, company.industry, company.country]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className="dossier-head-actions">
            {contacts.length > 0 && (
              <button
                className="create-quote"
                onClick={() => quote(contacts[0].id)}
              >
                + Créer un devis
              </button>
            )}
            <button onClick={close}>×</button>
          </div>
        </header>
        <div className="dossier-summary">
          <Kpi
            label="Contacts"
            value={String(contacts.length)}
            note="Personnes rattachées"
          />
          <Kpi
            label="Sites"
            value={String(sites.length)}
            note="Implantations enregistrées"
          />
          <Kpi
            label="Interventions"
            value={String(interventions.length)}
            note={`${interventions.filter((row) => row.status !== "completed").length} ouvertes`}
          />
          <Kpi
            label="Facturé"
            value={money(billed)}
            note={`${documents.length} documents`}
          />
        </div>
        <div className="dossier-meta">
          <div>
            <small>ADRESSE</small>
            <b>{company.address || "À renseigner"}</b>
          </div>
          <div>
            <small>OFFRE RECOMMANDÉE</small>
            <b>{company.recommendedOffer || "À qualifier"}</b>
          </div>
          <div>
            <small>PRIORITÉ</small>
            <Badge value={company.priority} />
          </div>
          <div>
            <small>STATUT</small>
            <Status
              value={company.status}
              options={[
                ["prospect", "Prospect"],
                ["client", "Client"],
                ["inactive", "Inactif"],
              ]}
              change={(status) =>
                post({ action: "updateCompanyStatus", id: company.id, status })
              }
            />
          </div>
        </div>
        <CompanyAdminPanel
          companyId={company.id}
          refresh={refresh}
          overview={
            <div className="dossier-sections">
          <section>
            <h3>Contacts</h3>
            {contacts.length ? (
              <ul>
                {contacts.map((contact) => (
                  <li key={contact.id}>
                    <div>
                      <b>{contact.name}</b>
                      <small>
                        {contact.jobTitle || "Fonction à qualifier"}
                      </small>
                    </div>
                    <span>
                      {contact.phone ||
                        contact.email ||
                        "Coordonnées à qualifier"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Aucun contact rattaché.</p>
            )}
          </section>
          <section>
            <h3>Sites clients</h3>
            {sites.length ? (
              <ul>
                {sites.map((site) => (
                  <li key={site.id}>
                    <div>
                      <b>{site.name}</b>
                      <small>
                        {site.address || site.city || "Adresse à qualifier"}
                      </small>
                    </div>
                    <Badge value={site.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p>Aucun site rattaché.</p>
            )}
          </section>
          <section className="dossier-wide">
            <h3>Projets & interventions</h3>
            {projects.length + interventions.length ? (
              <ul>
                {projects.map((project) => (
                  <li key={`p-${project.id}`}>
                    <div>
                      <b>{project.name}</b>
                      <small>Projet · {project.progress}% d’avancement</small>
                    </div>
                    <Badge value={project.status} />
                  </li>
                ))}
                {interventions.map((item) => (
                  <li key={`i-${item.id}`}>
                    <div>
                      <b>{item.title}</b>
                      <small>
                        Intervention · {item.site || "Site non renseigné"}
                      </small>
                    </div>
                    <a
                      className="text-action"
                      href={`/api/erp/reports/intervention/${item.id}`}
                      target="_blank"
                    >
                      Rapport PDF
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Aucune opération rattachée.</p>
            )}
          </section>
          <section className="dossier-wide">
            <h3>Devis, factures & paiements</h3>
            {documents.length ? (
              <ul>
                {documents.map((document) => (
                  <li key={document.id}>
                    <a
                      className="document-link"
                      href={`/${document.kind === "invoice" ? "pay" : "quote"}/${document.paymentToken}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <b>
                        {document.number} · {document.title}
                      </b>
                      <small>
                        {document.kind === "invoice" ? "Facture" : "Devis"} ·{" "}
                        {money(document.totalXof)}
                      </small>
                    </a>
                    <div className="row-actions">
                      <Badge value={document.status} />
                      <a
                        className="document-primary-action"
                        href={`/${document.kind === "invoice" ? "pay" : "quote"}/${document.paymentToken}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {document.kind === "invoice" ? "Voir la facture" : "Voir le devis"}
                      </a>
                      <button
                        className="text-action"
                        onClick={() =>
                          navigator.clipboard.writeText(
                            `${location.origin}/${document.kind === "invoice" ? "pay" : "quote"}/${document.paymentToken}`,
                          )
                        }
                      >
                        Copier le lien
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Aucun document commercial rattaché.</p>
            )}
          </section>
            </div>
          }
        />
      </section>
    </div>
  );
}

type InspectionData = {
  templates: Row[];
  items: Row[];
  assets: Row[];
  runs: Row[];
  responses: Row[];
};

function InspectionChecklist({
  intervention,
  onNotice,
  refresh,
}: {
  intervention: Row;
  onNotice: (message: string) => void;
  refresh: () => Promise<void>;
}) {
  const [data, setData] = useState<InspectionData>({
    templates: [],
    items: [],
    assets: [],
    runs: [],
    responses: [],
  });
  const [answers, setAnswers] = useState<
    Record<number, { result: string; observation: string }>
  >({});
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const response = await fetch(
      `/api/erp/inspections?interventionId=${intervention.id}`,
    );
    const body = await response.json();
    if (response.ok) setData(body);
    else onNotice(body.error || "Impossible de charger la checklist.");
  }, [intervention.id, onNotice]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);
  const openRun = data.runs.find((run) => run.status === "in_progress");
  const latest = data.runs.find((run) => run.status === "completed");
  const activeItems = openRun
    ? data.items.filter((item) => item.templateId === openRun.templateId)
    : [];
  const activeAsset = openRun
    ? byId(data.assets, openRun.assetId)
    : latest
      ? byId(data.assets, latest.assetId)
      : undefined;
  async function startInspection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    const response = await fetch("/api/erp/inspections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "startInspection",
        interventionId: intervention.id,
        ...values,
      }),
    });
    const body = await response.json();
    onNotice(
      response.ok
        ? "Checklist réglementaire ouverte. Les résultats seront verrouillés à la clôture."
        : body.error || "Ouverture impossible",
    );
    if (response.ok) {
      setAnswers({});
      await load();
      await refresh();
    }
    setBusy(false);
  }
  async function completeInspection() {
    if (!openRun) return;
    setBusy(true);
    const response = await fetch("/api/erp/inspections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "completeInspection",
        runId: openRun.id,
        responses: activeItems.map((item) => ({
          itemId: item.id,
          result: answers[item.id]?.result || "",
          observation: answers[item.id]?.observation || "",
        })),
      }),
    });
    const body = await response.json();
    onNotice(
      response.ok
        ? `Contrôle clôturé et verrouillé · verdict ${label(body.verdict)} · prochaine échéance ${String(body.nextDueDate).slice(0, 10)} · intervention #${body.nextIntervention?.id || "créée"} automatiquement reprogrammée.`
        : body.error || "Clôture impossible",
    );
    if (response.ok) {
      await load();
      await refresh();
    }
    setBusy(false);
  }
  const update = (
    itemId: number,
    field: "result" | "observation",
    value: string,
  ) =>
    setAnswers((current) => ({
      ...current,
      [itemId]: {
        result: current[itemId]?.result || "",
        observation: current[itemId]?.observation || "",
        [field]: value,
      },
    }));
  return (
    <article className="inspection-card">
      <div className="inspection-heading">
        <div>
          <small>CONTRÔLE RÉGLEMENTAIRE TRAÇABLE</small>
          <h3>Checklist VGP & conformité</h3>
          <p>
            Chaque point est horodaté, rattaché à l’équipement puis scellé par
            une empreinte SHA-256.
          </p>
        </div>
        {latest && <Badge value={latest.verdict} />}
      </div>
      {!data.assets.length ? (
        <div className="inspection-empty">
          Ajoutez d’abord l’équipement dans le module Maintenance pour lancer
          son contrôle.
        </div>
      ) : !openRun ? (
        <>
          <form className="inspection-start" onSubmit={startInspection}>
            <label>
              Équipement
              <select name="assetId" required defaultValue="">
                <option value="">Sélectionner</option>
                {data.assets.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.name} · {asset.serialNumber || "sans série"}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Modèle de contrôle
              <select name="templateId" required defaultValue="">
                <option value="">Sélectionner</option>
                {data.templates.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Contrôleur habilité
              <input name="inspectorName" required />
            </label>
            <button disabled={busy}>Démarrer le contrôle</button>
          </form>
          {latest && activeAsset && (
            <div className="inspection-result">
              <div>
                <b>Dernier contrôle : {label(latest.verdict)}</b>
                <small>
                  {activeAsset.name} · échéance{" "}
                  {String(latest.nextDueDate).slice(0, 10)}
                </small>
              </div>
              <div className="row-actions">
                <a
                  href={`/api/erp/inspections/${latest.id}/report`}
                  target="_blank"
                >
                  Rapport VGP
                </a>
                <a
                  href={`/api/erp/assets/${activeAsset.id}/macaron`}
                  target="_blank"
                >
                  Macaron QR
                </a>
                {activeAsset.qrToken && (
                  <a href={`/equipment/${activeAsset.qrToken}`} target="_blank">
                    Vérification publique
                  </a>
                )}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="inspection-active">
          <header>
            <div>
              <b>{byId(data.templates, openRun.templateId)?.name}</b>
              <small>
                {activeAsset?.name} · contrôleur {openRun.inspectorName}
              </small>
            </div>
            <span>{activeItems.length} vérifications</span>
          </header>
          <div className="inspection-items">
            {activeItems.map((item, index) => (
              <div className="inspection-item" key={item.id}>
                <span>{index + 1}</span>
                <div>
                  <small>{item.section}</small>
                  <b>{item.label}</b>
                  {Boolean(item.critical) && <em>Point critique</em>}
                </div>
                <select
                  aria-label={`Résultat ${item.label}`}
                  value={answers[item.id]?.result || ""}
                  onChange={(event) =>
                    update(item.id, "result", event.target.value)
                  }
                  required
                >
                  <option value="">Résultat</option>
                  <option value="conform">Conforme</option>
                  <option value="nonconform">Non conforme</option>
                  <option value="na">Non applicable</option>
                </select>
                <input
                  aria-label={`Observation ${item.label}`}
                  value={answers[item.id]?.observation || ""}
                  onChange={(event) =>
                    update(item.id, "observation", event.target.value)
                  }
                  placeholder="Observation / mesure"
                />
              </div>
            ))}
          </div>
          <button
            className="inspection-complete"
            onClick={completeInspection}
            disabled={
              busy || activeItems.some((item) => !answers[item.id]?.result)
            }
          >
            {busy
              ? "Scellement en cours…"
              : "Clôturer, calculer le verdict et verrouiller"}
          </button>
        </div>
      )}
    </article>
  );
}

function EvidenceModal({
  intervention,
  close,
  refresh,
}: {
  intervention: Row;
  close: () => void;
  refresh: () => Promise<void>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [files, setFiles] = useState<Row[]>([]);
  const [signatures, setSignatures] = useState<Row[]>([]);
  const [signer, setSigner] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [position, setPosition] = useState<{
    latitude: number;
    longitude: number;
    accuracy: number;
  } | null>(null);
  const [documentKind, setDocumentKind] = useState("quote");
  const [documentTitle, setDocumentTitle] = useState(
    `Intervention · ${String(intervention.title)}`,
  );
  const [amount, setAmount] = useState("");
  const [deposit, setDeposit] = useState("50");
  const [scheduledAt, setScheduledAt] = useState(
    String(intervention.scheduledAt || "").slice(0, 16),
  );
  const [technician, setTechnician] = useState(
    String(intervention.technician || ""),
  );
  const [reportText, setReportText] = useState(
    String(intervention.report || ""),
  );
  const load = useCallback(async () => {
    const [f, s] = await Promise.all([
      fetch(
        `/api/erp/files?entityType=intervention&entityId=${intervention.id}`,
      ).then((r) => r.json()),
      fetch(
        `/api/erp/signatures?entityType=intervention&entityId=${intervention.id}`,
      ).then((r) => r.json()),
    ]);
    setFiles(f.attachments || []);
    setSignatures(s.signatures || []);
  }, [intervention.id]);
  useEffect(() => {
    const initial = setTimeout(() => void load(), 0);
    return () => clearTimeout(initial);
  }, [load]);
  function point(e: ReactPointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * e.currentTarget.width) / rect.width,
      y: ((e.clientY - rect.top) * e.currentTarget.height) / rect.height,
    };
  }
  function start(e: ReactPointerEvent<HTMLCanvasElement>) {
    drawing.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = point(e),
      ctx = e.currentTarget.getContext("2d");
    ctx?.beginPath();
    ctx?.moveTo(p.x, p.y);
  }
  function draw(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const p = point(e),
      ctx = e.currentTarget.getContext("2d");
    if (ctx) {
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#10263d";
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  }
  function stop() {
    drawing.current = false;
  }
  function clear() {
    const c = canvas.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
  }
  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy("upload");
    setNotice("");
    const form = new FormData(e.currentTarget);
    form.set("entityType", "intervention");
    form.set("entityId", String(intervention.id));
    const r = await fetch("/api/erp/files", { method: "POST", body: form });
    const b = await r.json();
    setNotice(r.ok ? "Pièce jointe archivée." : b.error || "Envoi impossible");
    if (r.ok) {
      e.currentTarget.reset();
      await load();
    }
    setBusy("");
  }
  function gps(eventType = "arrival") {
    setBusy("gps");
    setNotice("");
    if (!navigator.geolocation) {
      setNotice("Géolocalisation indisponible sur cet appareil.");
      setBusy("");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const current = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        };
        setPosition(current);
        try {
          const r = await fetch("/api/erp/location", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              interventionId: intervention.id,
              eventType,
              ...current,
            }),
          });
          const b = await r.json();
          setNotice(
            r.ok
              ? eventType === "arrival"
                ? "Arrivée GPS enregistrée."
                : "Départ GPS enregistré."
              : b.error || "Pointage impossible",
          );
          if (r.ok) await refresh();
        } catch {
          setNotice(
            "Réseau indisponible : conservez l’écran ouvert et réessayez.",
          );
        }
        setBusy("");
      },
      () => {
        setNotice("Autorisation GPS refusée ou position indisponible.");
        setBusy("");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  }
  async function sign() {
    if (!signer.trim() || !canvas.current) {
      setNotice("Indiquez le nom du signataire et tracez la signature.");
      return;
    }
    setBusy("sign");
    const r = await fetch("/api/erp/signatures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entityType: "intervention",
        entityId: intervention.id,
        signerName: signer,
        signerRole: "client",
        dataUrl: canvas.current.toDataURL("image/png"),
        latitude: position?.latitude,
        longitude: position?.longitude,
      }),
    });
    const b = await r.json();
    setNotice(
      r.ok
        ? "Signature client scellée et horodatée."
        : b.error || "Signature impossible",
    );
    if (r.ok) {
      clear();
      setSigner("");
      await load();
    }
    setBusy("");
  }
  async function createCommercialDocument(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy("document");
    setNotice("");
    const r = await fetch("/api/erp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "createDocumentFromIntervention",
        interventionId: intervention.id,
        kind: documentKind,
        title: documentTitle,
        totalXof: amount,
        depositPercent: deposit,
      }),
    });
    const b = await r.json();
    setNotice(
      r.ok
        ? `${documentKind === "invoice" ? "Facture" : "Devis"} ${b.row.number} créé dans le compte client.`
        : b.error || "Création impossible",
    );
    if (r.ok) {
      setAmount("");
      await refresh();
    }
    setBusy("");
  }
  async function schedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("schedule");
    const response = await fetch("/api/erp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "scheduleIntervention",
        id: intervention.id,
        scheduledAt,
        technician,
      }),
    });
    const body = await response.json();
    setNotice(
      response.ok
        ? "Intervention planifiée et équipe affectée."
        : body.error || "Planification impossible",
    );
    if (response.ok) await refresh();
    setBusy("");
  }
  async function completeReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("report");
    const response = await fetch("/api/erp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "completeInterventionReport",
        id: intervention.id,
        report: reportText,
      }),
    });
    const body = await response.json();
    setNotice(
      response.ok
        ? "Compte rendu enregistré et intervention terminée."
        : body.error || "Compte rendu impossible",
    );
    if (response.ok) await refresh();
    setBusy("");
  }
  return (
    <div className="modal-bg evidence-bg">
      <section className="evidence-modal">
        <header>
          <div>
            <small>DOSSIER TERRAIN EEG</small>
            <h2>{intervention.title}</h2>
            <p>{intervention.site || "Site non renseigné"}</p>
          </div>
          <button onClick={close}>×</button>
        </header>
        {notice && <div className="evidence-notice">{notice}</div>}
        <div className="evidence-grid">
          <article className="schedule-card">
            <h3>Planification & affectation</h3>
            <p>
              Confirme la date opérationnelle et le technicien après acceptation
              du devis.
            </p>
            <form onSubmit={schedule}>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(event) => setScheduledAt(event.target.value)}
                required
              />
              <input
                value={technician}
                onChange={(event) => setTechnician(event.target.value)}
                placeholder="Technicien / équipe"
                required
              />
              <button disabled={Boolean(busy)}>
                {busy === "schedule"
                  ? "Planification…"
                  : "Planifier et affecter"}
              </button>
            </form>
          </article>
          <article>
            <h3>Pointage GPS</h3>
            <p>Enregistre une preuve de présence et met à jour le workflow.</p>
            <div className="evidence-actions">
              <button onClick={() => gps("arrival")} disabled={Boolean(busy)}>
                ⌖ Arrivée
              </button>
              <button onClick={() => gps("departure")} disabled={Boolean(busy)}>
                Départ
              </button>
            </div>
            {position && (
              <small>
                {position.latitude.toFixed(6)}, {position.longitude.toFixed(6)}{" "}
                · ±{Math.round(position.accuracy)} m
              </small>
            )}
          </article>
          <article>
            <h3>Pièces jointes</h3>
            <form onSubmit={upload}>
              <input
                name="file"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.csv,.txt"
                required
              />
              <button disabled={Boolean(busy)}>
                {busy === "upload" ? "Envoi…" : "Archiver"}
              </button>
            </form>
            <ul>
              {files.map((file) => (
                <li key={file.id}>
                  <a href={String(file.url)} target="_blank">
                    {file.filename}
                  </a>
                  <span>{Math.round(Number(file.size) / 1024)} Ko</span>
                </li>
              ))}
            </ul>
          </article>
          <article className="commercial-card">
            <h3>Édition client immédiate</h3>
            <p>
              Crée le document directement dans le compte entreprise et le
              rattache à cette intervention.
            </p>
            <form
              onSubmit={createCommercialDocument}
              className="quick-document-form"
            >
              <select
                value={documentKind}
                onChange={(e) => setDocumentKind(e.target.value)}
              >
                <option value="quote">Devis</option>
                <option value="invoice">Facture</option>
              </select>
              <input
                value={documentTitle}
                onChange={(e) => setDocumentTitle(e.target.value)}
                placeholder="Objet du document"
                required
              />
              <input
                type="number"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Montant FCFA"
                required
              />
              <input
                type="number"
                min="0"
                max="100"
                value={deposit}
                onChange={(e) => setDeposit(e.target.value)}
                placeholder="Acompte %"
              />
              <button disabled={Boolean(busy)}>
                {busy === "document" ? "Création…" : "Créer et rattacher"}
              </button>
            </form>
          </article>
          <article className="report-card">
            <h3>Rapport automatique</h3>
            <p>
              Renseignez les travaux, constats et recommandations. Le PDF
              rassemble aussi le client, le GPS, les preuves et la signature.
            </p>
            <form onSubmit={completeReport}>
              <textarea
                value={reportText}
                onChange={(event) => setReportText(event.target.value)}
                rows={5}
                placeholder="Travaux réalisés, mesures, anomalies, recommandations…"
                required
              />
              <button disabled={Boolean(busy)}>
                {busy === "report" ? "Clôture…" : "Enregistrer et terminer"}
              </button>
            </form>
            <a
              className="report-link"
              href={`/api/erp/reports/intervention/${intervention.id}`}
              target="_blank"
            >
              Télécharger le rapport PDF
            </a>
          </article>
          <article className="signature-card">
            <h3>Signature client</h3>
            <input
              value={signer}
              onChange={(e) => setSigner(e.target.value)}
              placeholder="Nom du signataire"
            />
            <canvas
              ref={canvas}
              width="650"
              height="180"
              onPointerDown={start}
              onPointerMove={draw}
              onPointerUp={stop}
              onPointerCancel={stop}
            />
            <div className="evidence-actions">
              <button onClick={clear}>Effacer</button>
              <button onClick={sign} disabled={Boolean(busy)}>
                {busy === "sign" ? "Scellement…" : "Signer"}
              </button>
            </div>
            <small>{signatures.length} signature(s) enregistrée(s)</small>
          </article>
          <InspectionChecklist
            intervention={intervention}
            onNotice={setNotice}
            refresh={refresh}
          />
        </div>
      </section>
    </div>
  );
}

function AiAssistant() {
  const [ready, setReady] = useState<boolean | null>(null);
  const [model, setModel] = useState("");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{ role: string; content: string }[]>(
    [],
  );
  const [conversationId, setConversationId] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    void fetch("/api/erp/ai")
      .then((r) => r.json())
      .then((body) => {
        setReady(Boolean(body.ready));
        setModel(body.model || "");
      })
      .catch(() => setReady(false));
  }, []);
  async function send(e: FormEvent) {
    e.preventDefault();
    const question = input.trim();
    if (!question || busy) return;
    setMessages((rows) => [...rows, { role: "user", content: question }]);
    setInput("");
    setBusy(true);
    setError("");
    const r = await fetch("/api/erp/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: question, conversationId }),
    });
    const b = await r.json();
    if (r.ok) {
      setConversationId(b.conversationId);
      setMessages((rows) => [
        ...rows,
        { role: "assistant", content: b.answer },
      ]);
    } else setError(b.error || "Assistant indisponible");
    setBusy(false);
  }
  return (
    <section className="ai-workspace">
      <aside>
        <span>✦</span>
        <small>EEG INTELLIGENCE</small>
        <h2>Votre copilote opérationnel</h2>
        <p>
          Interrogez les indicateurs projets, ventes, finances, stocks, SAV et
          HSE sans exposer les dossiers complets.
        </p>
        <div className={ready ? "ai-ready" : "ai-setup"}>
          <b>{ready ? "Assistant actif" : "Activation requise"}</b>
          <span>
            {ready ? `Modèle ${model}` : "Clé OpenAI serveur absente"}
          </span>
        </div>
        <ul>
          <li>Résumer les alertes critiques</li>
          <li>Analyser la marge opérationnelle</li>
          <li>Prioriser les interventions</li>
          <li>Préparer une note de direction</li>
        </ul>
      </aside>
      <div className="ai-chat">
        <div className="ai-messages">
          {!messages.length && (
            <div className="ai-empty">
              <b>Bonjour, je suis EEG AI.</b>
              <span>
                Exemple : « Quels sont les principaux risques opérationnels
                aujourd’hui ? »
              </span>
            </div>
          )}
          {messages.map((message, index) => (
            <article className={message.role} key={index}>
              <small>{message.role === "user" ? "VOUS" : "EEG AI"}</small>
              <p>{message.content}</p>
            </article>
          ))}
          {busy && (
            <article className="assistant">
              <small>EEG AI</small>
              <p>Analyse des indicateurs…</p>
            </article>
          )}
        </div>
        {error && <div className="crm-error">{error}</div>}
        <form onSubmit={send}>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Posez une question sur les opérations EEG…"
            rows={3}
          />
          <button disabled={!ready || busy}>
            {busy ? "Analyse…" : "Envoyer →"}
          </button>
        </form>
        <small>
          Les réponses IA doivent être validées avant décision contractuelle,
          comptable ou HSE.
        </small>
      </div>
    </section>
  );
}

type Post = (payload: Record<string, unknown>) => Promise<boolean>;
const workflow = {
  sales: [
    ["draft", "Brouillon"],
    ["confirmed", "Confirmée"],
    ["in_progress", "En cours"],
    ["delivered", "Livrée"],
    ["cancelled", "Annulée"],
  ],
  purchases: [
    ["draft", "Brouillon"],
    ["approved", "Approuvée"],
    ["ordered", "Commandée"],
    ["received", "Réceptionnée"],
    ["cancelled", "Annulée"],
  ],
  documents: [
    ["draft", "Brouillon"],
    ["sent", "Envoyé"],
    ["accepted", "Accepté"],
    ["refused", "Refusé"],
    ["paid", "Payé"],
    ["cancelled", "Annulé"],
  ],
  tasks: [
    ["todo", "À faire"],
    ["in_progress", "En cours"],
    ["blocked", "Bloquée"],
    ["done", "Terminée"],
  ],
  interventions: [
    ["planned", "Planifiée"],
    ["assigned", "Affectée"],
    ["on_site", "Sur site"],
    ["completed", "Terminée"],
    ["cancelled", "Annulée"],
  ],
  expenses: [
    ["pending", "À valider"],
    ["approved", "Approuvée"],
    ["paid", "Payée"],
    ["rejected", "Rejetée"],
  ],
  leave: [
    ["pending", "À valider"],
    ["approved", "Approuvé"],
    ["rejected", "Refusé"],
    ["cancelled", "Annulé"],
  ],
  control: [
    ["open", "Ouvert"],
    ["in_progress", "En traitement"],
    ["verified", "Vérifié"],
    ["closed", "Clôturé"],
  ],
  fleet: [
    ["available", "Disponible"],
    ["assigned", "Affecté"],
    ["maintenance", "Maintenance"],
    ["unavailable", "Indisponible"],
  ],
  tickets: [
    ["open", "Ouvert"],
    ["assigned", "Affecté"],
    ["in_progress", "En traitement"],
    ["resolved", "Résolu"],
    ["closed", "Clôturé"],
  ],
} as Record<string, Option[]>;

function formConfigs(s: Store): Record<string, FormConfig> {
  const companies = s.companies.map(
      (r) => [String(r.id), String(r.name)] as Option,
    ),
    clients = s.clients.map(
      (c) =>
        [String(c.id), `${c.company || "Particulier"} · ${c.name}`] as Option,
    ),
    sites = s.clientSites.map(
      (r) =>
        [
          String(r.id),
          `${byId(s.companies, r.companyId)?.name || "Compte"} · ${r.name}`,
        ] as Option,
    ),
    projects = s.projects.map((r) => [String(r.id), r.name] as Option),
    suppliers = s.suppliers.map(
      (r) => [String(r.id), String(r.name)] as Option,
    ),
    employees = s.employees.map(
      (r) => [String(r.id), String(r.fullName)] as Option,
    ),
    deals = s.deals.map((r) => [String(r.id), r.title] as Option),
    interventions = s.interventions.map(
      (r) => [String(r.id), String(r.title)] as Option,
    ),
    accounts = s.ledgerAccounts.map(
      (r) => [String(r.id), `${r.code} · ${r.name}`] as Option,
    );
  return {
    company: {
      title: "Nouveau compte entreprise",
      action: "createCompany",
      submit: "Compte entreprise",
      fields: [
        f("name", "Raison sociale", "text", true),
        f("tier", "Tier / segment"),
        f("category", "Catégorie"),
        f("industry", "Secteur d’activité"),
        f("website", "Site web", "url"),
        f("address", "Adresse", "textarea"),
        f("country", "Pays", "text", false, "", "Sénégal"),
        select("priority", "Priorité", [
          ["normal", "Normale"],
          ["medium", "Moyenne"],
          ["high", "Haute"],
          ["critical", "Critique"],
        ]),
        select("status", "Statut", [
          ["prospect", "Prospect"],
          ["client", "Client"],
          ["inactive", "Inactif"],
        ]),
        f("recommendedOffer", "Offre recommandée", "textarea"),
        f("notes", "Notes", "textarea"),
      ],
    },
    client: {
      title: "Nouveau contact client",
      action: "createClient",
      submit: "Contact",
      fields: [
        select("companyId", "Compte entreprise", companies),
        f("name", "Nom du contact", "text", true),
        f("jobTitle", "Fonction"),
        f("email", "E-mail", "email"),
        f("secondaryEmail", "E-mail secondaire", "email"),
        f("phone", "Téléphone"),
        select("status", "Statut", [
          ["prospect", "Prospect"],
          ["client", "Client"],
          ["inactive", "Inactif"],
        ]),
      ],
    },
    site: {
      title: "Nouveau site client",
      action: "createClientSite",
      submit: "Site client",
      fields: [
        select("companyId", "Compte entreprise", companies, true),
        select("primaryContactId", "Contact principal", clients),
        f("name", "Nom du site", "text", true),
        f("address", "Adresse", "textarea"),
        f("city", "Ville"),
        f("country", "Pays", "text", false, "", "Sénégal"),
      ],
    },
    deal: {
      title: "Nouvelle opportunité",
      action: "createDeal",
      submit: "Opportunité",
      fields: [
        select("clientId", "Client", clients, true),
        f("title", "Intitulé", "text", true),
        f("valueXof", "Valeur estimée (FCFA)", "number"),
        f("nextAction", "Prochaine action"),
      ],
    },
    salesOrder: {
      title: "Nouvelle commande client",
      action: "createSalesOrder",
      submit: "Commande",
      fields: [
        select("clientId", "Client", clients, true),
        select("dealId", "Opportunité", deals),
        f("title", "Objet", "text", true),
        f("totalXof", "Montant (FCFA)", "number", true),
        f("deliveryDate", "Date de livraison", "date"),
      ],
    },
    document: {
      title: "Nouveau devis",
      action: "createDocument",
      submit: "Devis",
      fields: [
        select(
          "kind",
          "Type",
          [
            ["quote", "Devis"],
            ["invoice", "Facture"],
          ],
          true,
        ),
        select("clientId", "Client", clients, true),
        select("dealId", "Opportunité", deals),
        f("title", "Objet", "text", true),
        f("totalXof", "Montant (FCFA)", "number", true),
        f("depositPercent", "Acompte (%)", "number", false, "", "50"),
        f("dueDate", "Échéance", "date"),
        f("notes", "Notes", "textarea"),
      ],
    },
    supplier: {
      title: "Nouveau fournisseur ou prestataire",
      action: "createSupplier",
      submit: "Partenaire externe",
      fields: [
        select(
          "supplierType",
          "Type de partenaire",
          [
            ["supplier", "Fournisseur"],
            ["service_provider", "Prestataire de services"],
            ["both", "Fournisseur et prestataire"],
          ],
          true,
        ),
        f("name", "Raison sociale", "text", true),
        f("category", "Catégorie d’achat"),
        f(
          "scope",
          "Périmètre de fourniture ou prestation",
          "textarea",
          true,
        ),
        f("contactName", "Contact"),
        f("phone", "Téléphone"),
        f("email", "E-mail", "email"),
        f("taxId", "NINEA / identifiant fiscal"),
      ],
    },
    purchaseOrder: {
      title: "Nouvelle commande fournisseur",
      action: "createPurchaseOrder",
      submit: "Commande achat",
      fields: [
        select("supplierId", "Fournisseur", suppliers, true),
        select("projectId", "Projet", projects),
        select(
          "orderType",
          "Nature",
          [
            ["product", "Produit"],
            ["service", "Prestation de services"],
            ["mixed", "Produit et service"],
          ],
          true,
        ),
        f("title", "Objet", "text", true),
        f(
          "specifications",
          "Exigences spécifiées",
          "textarea",
          true,
        ),
        f(
          "acceptanceCriteria",
          "Critères de réception / acceptation",
          "textarea",
          true,
        ),
        f("totalXof", "Montant (FCFA)", "number", true),
        f("expectedDate", "Réception attendue", "date"),
      ],
    },
    project: {
      title: "Nouveau projet",
      action: "createProject",
      submit: "Projet",
      fields: [
        select("clientId", "Client", clients, true),
        f("name", "Nom du projet", "text", true),
        f("manager", "Chef de projet"),
        f("budgetXof", "Budget (FCFA)", "number"),
        f("deadline", "Échéance", "date"),
      ],
    },
    task: {
      title: "Nouvelle tâche",
      action: "createTask",
      submit: "Tâche",
      fields: [
        select("projectId", "Projet", projects, true),
        f("title", "Tâche", "text", true),
        f("assignee", "Responsable"),
        f("plannedHours", "Charge prévue (heures)", "number"),
        f("dueDate", "Échéance", "date"),
      ],
    },
    intervention: {
      title: "Planifier une intervention",
      action: "createIntervention",
      submit: "Intervention",
      fields: [
        select("clientId", "Contact client", clients, true),
        select("siteId", "Site client", sites),
        select("projectId", "Projet", projects),
        f("title", "Objet", "text", true),
        select("interventionType", "Type", [
          ["vgp", "VGP / contrôle réglementaire"],
          ["preventive", "Préventive"],
          ["corrective", "Corrective"],
          ["curative", "Curative"],
          ["installation", "Installation"],
        ]),
        select("priority", "Priorité", [
          ["normal", "Normale"],
          ["high", "Haute"],
          ["critical", "Critique"],
        ]),
        f("technician", "Technicien / équipe"),
        f("scheduledAt", "Date et heure", "datetime-local"),
        f("site", "Site libre (si non enregistré)"),
      ],
    },
    asset: {
      title: "Ajouter un actif",
      action: "createAsset",
      submit: "Équipement",
      fields: [
        select("clientId", "Client", clients, true),
        select("siteId", "Site client", sites),
        f("uniqueCode", "ID unique"),
        f("name", "Nom affiché", "text", true),
        select("assetType", "Type", [
          ["lifting_equipment", "Appareil de levage"],
          ["pressure_equipment", "Équipement sous pression"],
          ["electrical_equipment", "Équipement électrique"],
          ["equipment", "Autre équipement"],
        ]),
        f("manufacturer", "Fabricant"),
        f("model", "Modèle"),
        f("serialNumber", "N° de série"),
        f("location", "Localisation"),
        f("description", "Description", "textarea"),
        f("supplierName", "Fournisseur"),
        f("acquisitionDate", "Date d’acquisition", "date"),
        f("commissioningDate", "Mise en service", "date"),
        select("maintenancePlan", "Plan", [
          ["regulatory", "Réglementaire / VGP"],
          ["preventive", "Préventif"],
          ["condition-based", "Conditionnel"],
        ]),
        select("regulatoryRequired", "Soumis à contrôle obligatoire", [
          ["true", "Oui · échéancier réglementaire"],
          ["false", "Non"],
        ]),
        select("autoReschedule", "Reprogrammation automatique", [
          ["true", "Activée"],
          ["false", "Désactivée"],
        ]),
        select("controlFamily", "Famille de contrôle", [
          ["vgp_lifting", "VGP levage & manutention"],
          ["vgp_pressure", "VGP équipements sous pression"],
          ["electrical", "Contrôle électrique"],
        ]),
        f(
          "controlFrequencyMonths",
          "Périodicité (mois)",
          "number",
          false,
          "",
          "12",
        ),
        f(
          "reminderDaysBefore",
          "Alerte avant échéance (jours)",
          "number",
          false,
          "",
          "30",
        ),
        f("nextMaintenance", "Prochaine maintenance", "date"),
      ],
    },
    workOrder: {
      title: "Nouvel ordre de travail",
      action: "createWorkOrder",
      submit: "Ordre de travail",
      fields: [
        select("projectId", "Projet", projects),
        f("title", "Objet", "text", true),
        f("plannedStart", "Début prévu", "date"),
        f("plannedEnd", "Fin prévue", "date"),
      ],
    },
    inventory: {
      title: "Nouvel article",
      action: "createInventoryItem",
      submit: "Article",
      fields: [
        f("sku", "Référence / SKU"),
        f("name", "Désignation", "text", true),
        select("category", "Catégorie", [
          ["Pièce", "Pièce"],
          ["Consommable", "Consommable"],
          ["Conteneur", "Conteneur"],
          ["Panneau", "Panneau"],
          ["Réservoir", "Réservoir"],
          ["Équipement", "Équipement"],
        ]),
        f("quantity", "Quantité", "number"),
        f("minimumStock", "Seuil minimum", "number"),
        f("unit", "Unité", "text", false, "", "unité"),
        f("location", "Emplacement"),
      ],
    },
    expense: {
      title: "Nouvelle dépense",
      action: "createExpense",
      submit: "Dépense",
      fields: [
        select(
          "projectId",
          "Projet",
          projects,
          s.scope.mode === "tenant",
        ),
        select("supplierId", "Fournisseur", suppliers),
        select("category", "Catégorie", [
          ["Achats", "Achats"],
          ["Sous-traitance", "Sous-traitance"],
          ["Transport", "Transport"],
          ["Main d’œuvre", "Main d’œuvre"],
          ["Frais généraux", "Frais généraux"],
          ["Divers", "Divers"],
        ]),
        f("label", "Libellé", "text", true),
        f("amountXof", "Montant (FCFA)", "number", true),
        f("expenseDate", "Date", "date", true),
      ],
    },
    account: {
      title: "Nouveau compte",
      action: "createLedgerAccount",
      submit: "Compte",
      fields: [
        f("code", "Numéro de compte", "text", true),
        f("name", "Intitulé", "text", true),
        select(
          "accountType",
          "Nature",
          [
            ["asset", "Actif"],
            ["liability", "Passif"],
            ["equity", "Capitaux propres"],
            ["revenue", "Produit"],
            ["expense", "Charge"],
          ],
          true,
        ),
      ],
    },
    journal: {
      title: "Nouvelle écriture équilibrée",
      action: "createJournalEntry",
      submit: "Écriture",
      fields: [
        f("entryDate", "Date", "date", true),
        f("label", "Libellé", "text", true),
        f("reference", "Référence"),
        f("amountXof", "Montant (FCFA)", "number", true),
        select("debitAccountId", "Compte au débit", accounts, true),
        select("creditAccountId", "Compte au crédit", accounts, true),
        select("projectId", "Projet", projects),
        select("clientId", "Client", clients),
        select("supplierId", "Fournisseur", suppliers),
        f("memo", "Mémo", "textarea"),
      ],
    },
    employee: {
      title: "Nouveau collaborateur",
      action: "createEmployee",
      submit: "Collaborateur",
      fields: [
        f("employeeNumber", "Matricule"),
        f("fullName", "Nom complet", "text", true),
        f("jobTitle", "Fonction"),
        select("department", "Département", [
          ["Direction", "Direction"],
          ["Commercial", "Commercial"],
          ["Études", "Études"],
          ["Projets", "Projets"],
          ["Maintenance", "Maintenance"],
          ["Chantier", "Chantier"],
          ["HSE", "HSE"],
          ["Administration", "Administration"],
        ]),
        f("phone", "Téléphone"),
        f("email", "E-mail", "email"),
        f("qualification", "Qualifications / habilitations", "textarea"),
      ],
    },
    timeEntry: {
      title: "Saisie de temps",
      action: "createTimeEntry",
      submit: "Temps",
      fields: [
        select("employeeId", "Collaborateur", employees, true),
        select("projectId", "Projet", projects),
        select("interventionId", "Intervention", interventions),
        f("workDate", "Date", "date", true),
        f("hours", "Nombre d’heures", "number", true),
        f("description", "Travaux réalisés", "textarea"),
      ],
    },
    leave: {
      title: "Demande de congé",
      action: "createLeaveRequest",
      submit: "Congé",
      fields: [
        select("employeeId", "Collaborateur", employees, true),
        select("leaveType", "Type", [
          ["annual", "Congé annuel"],
          ["sick", "Maladie"],
          ["training", "Formation"],
          ["other", "Autre"],
        ]),
        f("startDate", "Début", "date", true),
        f("endDate", "Fin", "date", true),
      ],
    },
    quality: {
      title: "Nouvel élément qualité",
      action: "createQualityRecord",
      submit: "Contrôle",
      fields: [
        select(
          "projectId",
          "Projet",
          projects,
          s.scope.mode === "tenant",
        ),
        select("recordType", "Type", [
          ["inspection", "Inspection"],
          ["non-conformity", "Non-conformité"],
          ["audit", "Audit"],
          ["corrective-action", "Action corrective"],
        ]),
        f("title", "Objet", "text", true),
        select("severity", "Gravité", [
          ["low", "Faible"],
          ["medium", "Moyenne"],
          ["high", "Élevée"],
          ["critical", "Critique"],
        ]),
        f("owner", "Responsable"),
        f("dueDate", "Échéance", "date"),
      ],
    },
    hse: {
      title: "Nouvel élément HSE",
      action: "createHseEvent",
      submit: "Événement HSE",
      fields: [
        select(
          "projectId",
          "Projet",
          projects,
          s.scope.mode === "tenant",
        ),
        select("eventType", "Type", [
          ["inspection", "Inspection"],
          ["audit", "Audit"],
          ["incident", "Incident"],
          ["near-miss", "Near Miss"],
          ["work-permit", "Permis de travail"],
          ["corrective-action", "Action corrective"],
        ]),
        f("title", "Objet", "text", true),
        select("severity", "Gravité", [
          ["low", "Faible"],
          ["medium", "Moyenne"],
          ["high", "Élevée"],
          ["critical", "Critique"],
        ]),
        f("actionOwner", "Responsable"),
        f("dueDate", "Échéance", "date"),
      ],
    },
    vehicle: {
      title: "Nouveau véhicule",
      action: "createFleetVehicle",
      submit: "Véhicule",
      fields: [
        f("registration", "Immatriculation", "text", true),
        f("makeModel", "Marque et modèle", "text", true),
        select("vehicleType", "Type", [
          ["utility", "Utilitaire"],
          ["truck", "Camion"],
          ["car", "Véhicule léger"],
          ["machine", "Engin"],
        ]),
        f("driver", "Conducteur / responsable"),
        f("nextService", "Prochain entretien", "date"),
      ],
    },
    ticket: {
      title: "Nouveau ticket SAV",
      action: "createTicket",
      submit: "Ticket",
      fields: [
        select("clientId", "Client", clients, true),
        f("title", "Objet", "text", true),
        f("description", "Description", "textarea"),
        select("priority", "Priorité", [
          ["normal", "Normale"],
          ["high", "Haute"],
          ["critical", "Critique"],
        ]),
        f("assignedTo", "Affecté à"),
      ],
    },
  };
}

function f(
  name: string,
  labelText: string,
  type = "text",
  required = false,
  placeholder = "",
  defaultValue = "",
): Field {
  return { name, label: labelText, type, required, placeholder, defaultValue };
}
function select(
  name: string,
  labelText: string,
  options: Option[],
  required = false,
): Field {
  return { name, label: labelText, type: "select", options, required };
}

type QuoteLine = {
  description: string;
  quantity: number;
  unit: string;
  unitPriceXof: number;
  vatRate: number;
};
function QuoteModal({
  store,
  initialClientId,
  initialDealId,
  initialTitle,
  close,
  post,
}: {
  store: Store;
  initialClientId: number | null;
  initialDealId: number | null;
  initialTitle: string;
  close: () => void;
  post: Post;
}) {
  const [lines, setLines] = useState<QuoteLine[]>([
    { description: "", quantity: 1, unit: "u", unitPriceXof: 0, vatRate: 18 },
  ]);
  const [busy, setBusy] = useState(false);
  const subtotal = lines.reduce(
      (sum, line) =>
        sum + Math.max(0, line.quantity) * Math.max(0, line.unitPriceXof),
      0,
    ),
    vat = lines.reduce(
      (sum, line) =>
        sum +
        Math.round(
          (Math.max(0, line.quantity) *
            Math.max(0, line.unitPriceXof) *
            Math.max(0, line.vatRate)) /
            100,
        ),
      0,
    );
  const update = (
    index: number,
    key: keyof QuoteLine,
    value: string | number,
  ) =>
    setLines((rows) =>
      rows.map((row, i) =>
        i === index
          ? {
              ...row,
              [key]: ["quantity", "unitPriceXof", "vatRate"].includes(key)
                ? Number(value)
                : value,
            }
          : row,
      ),
    );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const data = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    const ok = await post({
      action: "createDetailedDocument",
      kind: "quote",
      clientId: data.clientId,
      dealId: data.dealId,
      title: data.title,
      depositPercent: data.depositPercent,
      dueDate: data.dueDate,
      notes: data.notes,
      lines,
    });
    if (!ok) setBusy(false);
  }
  return (
    <div
      className="modal-bg"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section className="modal erp-modal quote-modal">
        <header>
          <div>
            <small>WORKFLOW COMMERCIAL EEG</small>
            <h2>Préparer un devis</h2>
            <p>
              Saisissez une seule fois les prestations. Après acceptation, la
              facture reprendra automatiquement toutes ces informations.
            </p>
          </div>
          <button onClick={close}>×</button>
        </header>
        <form onSubmit={submit} className="crm-form quote-form">
          <div className="quote-form-meta">
            <label>
              Contact client
              <select
                name="clientId"
                required
                defaultValue={initialClientId ? String(initialClientId) : ""}
              >
                <option value="">Sélectionner</option>
                {store.clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.company || "Particulier"} · {client.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Opportunité
              <select
                name="dealId"
                defaultValue={initialDealId ? String(initialDealId) : ""}
              >
                <option value="">Sans opportunité</option>
                {store.deals.map((deal) => (
                  <option key={deal.id} value={deal.id}>
                    {deal.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="quote-title">
              Objet
              <input
                name="title"
                required
                defaultValue={initialTitle}
                placeholder="Ex. VGP annuelle des appareils de levage"
              />
            </label>
            <label>
              Acompte (%)
              <input
                name="depositPercent"
                type="number"
                min="0"
                max="100"
                defaultValue="50"
              />
            </label>
            <label>
              Validité / échéance
              <input name="dueDate" type="date" />
            </label>
          </div>
          <div className="quote-line-head">
            <div>
              <small>LIGNES DU DOCUMENT</small>
              <b>Prestations, quantités et fiscalité</b>
            </div>
            <button
              type="button"
              onClick={() =>
                setLines((rows) => [
                  ...rows,
                  {
                    description: "",
                    quantity: 1,
                    unit: "u",
                    unitPriceXof: 0,
                    vatRate: 18,
                  },
                ])
              }
            >
              + Ajouter une ligne
            </button>
          </div>
          <div className="quote-lines">
            <div className="quote-line labels">
              <span>Description</span>
              <span>Qté</span>
              <span>Unité</span>
              <span>Prix unitaire</span>
              <span>TVA %</span>
              <span>Total HT</span>
              <span></span>
            </div>
            {lines.map((line, index) => (
              <div className="quote-line" key={index}>
                <input
                  aria-label="Description"
                  value={line.description}
                  onChange={(event) =>
                    update(index, "description", event.target.value)
                  }
                  required
                />
                <input
                  aria-label="Quantité"
                  type="number"
                  min="1"
                  value={line.quantity}
                  onChange={(event) =>
                    update(index, "quantity", event.target.value)
                  }
                  required
                />
                <input
                  aria-label="Unité"
                  value={line.unit}
                  onChange={(event) =>
                    update(index, "unit", event.target.value)
                  }
                />
                <input
                  aria-label="Prix unitaire"
                  type="number"
                  min="0"
                  value={line.unitPriceXof}
                  onChange={(event) =>
                    update(index, "unitPriceXof", event.target.value)
                  }
                  required
                />
                <input
                  aria-label="TVA"
                  type="number"
                  min="0"
                  max="100"
                  value={line.vatRate}
                  onChange={(event) =>
                    update(index, "vatRate", event.target.value)
                  }
                />
                <b>{money(line.quantity * line.unitPriceXof)}</b>
                <button
                  type="button"
                  aria-label="Supprimer la ligne"
                  disabled={lines.length === 1}
                  onClick={() =>
                    setLines((rows) => rows.filter((_, i) => i !== index))
                  }
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <div className="quote-form-bottom">
            <label>
              Conditions & observations
              <textarea
                name="notes"
                rows={5}
                placeholder="Périmètre, exclusions, délais, conditions d’intervention…"
              />
            </label>
            <aside>
              <span>
                Sous-total HT <b>{money(subtotal)}</b>
              </span>
              <span>
                TVA <b>{money(vat)}</b>
              </span>
              <strong>
                Total TTC <b>{money(subtotal + vat)}</b>
              </strong>
            </aside>
          </div>
          <button className="submit" disabled={busy || subtotal <= 0}>
            {busy
              ? "Création…"
              : "Créer le devis"}
          </button>
        </form>
      </section>
    </div>
  );
}

function FormModal({
  config,
  close,
  post,
}: {
  config: FormConfig;
  close: () => void;
  post: Post;
}) {
  const [busy, setBusy] = useState(false);
  const dialogProps = useModalA11y(close, config.title);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    const ok = await post({ action: config.action, ...data });
    if (!ok) setBusy(false);
  }
  return (
    <div
      className="modal-bg"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section className="modal erp-modal" {...dialogProps}>
        <header>
          <div>
            <small>NOUVEL ENREGISTREMENT</small>
            <h2>{config.title}</h2>
          </div>
          <button onClick={close} aria-label="Fermer">×</button>
        </header>
        <form onSubmit={submit} className="crm-form erp-form">
          {config.fields.map((field) => (
            <label key={field.name}>
              {field.label}
              {field.type === "select" ? (
                <select
                  name={field.name}
                  required={field.required}
                  defaultValue=""
                >
                  <option value="">Sélectionner</option>
                  {field.options?.map(([value, text]) => (
                    <option key={value} value={value}>
                      {text}
                    </option>
                  ))}
                </select>
              ) : field.type === "textarea" ? (
                <textarea
                  name={field.name}
                  rows={4}
                  required={field.required}
                  placeholder={field.placeholder}
                />
              ) : (
                <input
                  name={field.name}
                  type={field.type}
                  required={field.required}
                  placeholder={field.placeholder}
                  defaultValue={field.defaultValue}
                  min={field.type === "number" ? 0 : undefined}
                />
              )}
            </label>
          ))}
          <button className="submit" disabled={busy}>
            {busy ? "Enregistrement…" : config.submit}
          </button>
        </form>
      </section>
    </div>
  );
}

function Stack({ children }: { children: ReactNode }) {
  return <div className="erp-stack">{children}</div>;
}
function Panel({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <section className="erp-panel">
      <div className="erp-panel-head">
        <div>
          <small>EEG OPERATIONS</small>
          <h2>{title}</h2>
        </div>
        <span>{note}</span>
      </div>
      {children}
    </section>
  );
}
function Kpi({
  label: caption,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <article className="kpi">
      <small>{caption}</small>
      <strong>{value}</strong>
      <span>{note}</span>
    </article>
  );
}
function Attention({
  title,
  value,
  target,
  navigate,
}: {
  title: string;
  value: number;
  target: string;
  navigate: (s: string) => void;
}) {
  return (
    <button onClick={() => navigate(target)}>
      <b>{value}</b>
      <span>{title}</span>
      <i>→</i>
    </button>
  );
}
function Badge({ value }: { value: unknown }) {
  return <span className={`erp-badge ${value}`}>{label(value)}</span>;
}
function Status({
  value,
  options,
  change,
}: {
  value: unknown;
  options: Option[];
  change: (s: string) => void;
}) {
  const current = String(value);
  const merged = options.some(([key]) => key === current)
    ? options
    : [
        ...options,
        [current, current === "refused" ? "Refusé" : label(current)] as Option,
      ];
  return (
    <select
      className="erp-status"
      value={current}
      onChange={(e) => change(e.target.value)}
    >
      {merged.map(([v, t]) => (
        <option value={v} key={v}>
          {t}
        </option>
      ))}
    </select>
  );
}
function filter(rows: Row[], query: string) {
  const q = query.trim().toLowerCase();
  return q
    ? rows.filter((row) => JSON.stringify(row).toLowerCase().includes(q))
    : rows;
}

type Column = {
  title: string;
  field?: string;
  render?: (row: Row) => ReactNode;
};
function Col(props: Column) {
  void props;
  return null;
}
const PAGE_SIZE = 25;

function DataTable({
  rows,
  query,
  empty,
  children,
}: {
  rows: Row[];
  query: string;
  empty: string;
  children: ReactNode;
}) {
  const columns = (Array.isArray(children) ? children : [children])
    .filter(Boolean)
    .map((child) => (child as { props: Column }).props);
  const [sort, setSort] = useState<SortState>(null);
  const [page, setPage] = useState(0);

  const matched = useMemo(() => filter(rows, query), [rows, query]);
  const ordered = useMemo(() => sortRows(matched, sort), [matched, sort]);
  const total = ordered.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const visible = ordered.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  // Un filtre ou un tri qui change ramène à la première page.
  const signature = `${query}|${sort?.key || ""}|${sort?.dir || ""}`;
  const [lastSignature, setLastSignature] = useState(signature);
  if (lastSignature !== signature) {
    setLastSignature(signature);
    if (page !== 0) setPage(0);
  }

  const changeSort = (key: string) =>
    setSort((value) =>
      value?.key === key
        ? value.dir === "asc"
          ? { key, dir: "desc" }
          : null
        : { key, dir: "asc" },
    );

  return (
    <div className="table-wrap erp-table">
      <table>
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th
                key={`${c.title}-${i}`}
                aria-sort={
                  c.field && sort?.key === c.field
                    ? sort.dir === "asc"
                      ? "ascending"
                      : "descending"
                    : undefined
                }
              >
                <SortHeader
                  title={c.title}
                  field={c.field}
                  sort={sort}
                  change={changeSort}
                />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map((row) => (
            <tr key={row.id}>
              {columns.map((c, i) => (
                <td key={`${row.id}-${i}`}>
                  {c.render ? c.render(row) : label(row[c.field || ""])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!total && <div className="empty">{empty}</div>}
      <Pagination
        total={total}
        page={current}
        size={PAGE_SIZE}
        change={setPage}
      />
    </div>
  );
}
