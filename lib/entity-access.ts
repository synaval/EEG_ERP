import { eq } from "drizzle-orm";
import { getDb } from "../db";
import {
  clients,
  companies,
  companyDepartments,
  documents,
  hseEvents,
  interventions,
  maintenanceAssets,
  maintenanceWorkOrders,
  managementProcesses,
  procurementEvidenceRecords,
  projects,
  serviceTickets,
} from "../db/schema";
import { canAccessCompany, type ErpSession } from "../app/crm/auth";

export async function entityCompanyId(
  entityType: string,
  entityId: number,
): Promise<number | null> {
  const db = getDb();
  if (entityType === "company") {
    const [row] = await db.select({ companyId: companies.id }).from(companies).where(eq(companies.id, entityId)).limit(1);
    return row?.companyId ?? null;
  }
  if (entityType === "client") {
    const [row] = await db.select({ companyId: clients.companyId }).from(clients).where(eq(clients.id, entityId)).limit(1);
    return row?.companyId ?? null;
  }
  if (entityType === "document") {
    const [row] = await db.select({ companyId: documents.companyId, clientId: documents.clientId }).from(documents).where(eq(documents.id, entityId)).limit(1);
    if (row?.companyId) return row.companyId;
    if (row?.clientId) return entityCompanyId("client", row.clientId);
  }
  if (entityType === "project") {
    const [row] = await db.select({ companyId: projects.companyId }).from(projects).where(eq(projects.id, entityId)).limit(1);
    return row?.companyId ?? null;
  }
  if (entityType === "intervention") {
    const [row] = await db.select({ companyId: interventions.companyId }).from(interventions).where(eq(interventions.id, entityId)).limit(1);
    return row?.companyId ?? null;
  }
  if (entityType === "asset") {
    const [row] = await db.select({ clientId: maintenanceAssets.clientId }).from(maintenanceAssets).where(eq(maintenanceAssets.id, entityId)).limit(1);
    return row ? entityCompanyId("client", row.clientId) : null;
  }
  if (entityType === "maintenance_work_order") {
    const [row] = await db.select({ companyId: maintenanceWorkOrders.companyId }).from(maintenanceWorkOrders).where(eq(maintenanceWorkOrders.id, entityId)).limit(1);
    return row?.companyId ?? null;
  }
  if (entityType === "ticket") {
    const [row] = await db.select({ clientId: serviceTickets.clientId }).from(serviceTickets).where(eq(serviceTickets.id, entityId)).limit(1);
    return row ? entityCompanyId("client", row.clientId) : null;
  }
  if (entityType === "hse") {
    const [row] = await db.select({ projectId: hseEvents.projectId }).from(hseEvents).where(eq(hseEvents.id, entityId)).limit(1);
    return row?.projectId ? entityCompanyId("project", row.projectId) : null;
  }
  if (entityType === "department") {
    const [row] = await db.select({ companyId: companyDepartments.companyId }).from(companyDepartments).where(eq(companyDepartments.id, entityId)).limit(1);
    return row?.companyId ?? null;
  }
  if (entityType === "process") {
    const [row] = await db.select({ companyId: managementProcesses.companyId }).from(managementProcesses).where(eq(managementProcesses.id, entityId)).limit(1);
    return row?.companyId ?? null;
  }
  if (entityType === "procurement_evidence") {
    const [row] = await db
      .select({ companyId: procurementEvidenceRecords.companyId })
      .from(procurementEvidenceRecords)
      .where(eq(procurementEvidenceRecords.id, entityId))
      .limit(1);
    return row?.companyId ?? null;
  }
  return null;
}

export async function canAccessEntity(
  session: ErpSession,
  entityType: string,
  entityId: number,
  permission: string,
) {
  if (session.isSuperAdmin) return true;
  const companyId = await entityCompanyId(entityType, entityId);
  return Boolean(companyId && canAccessCompany(session, companyId, permission));
}
