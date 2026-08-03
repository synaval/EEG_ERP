import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import {
  clientSites,
  companyDepartments,
  criticalControls,
  criticalRisks,
  criticalVerifications,
  hseActivities,
  hseZones,
  incidentActions,
  incidentControlFailures,
  incidentReports,
  maintenanceAssets,
  managementProcesses,
} from "../../../../db/schema";
import { canAccessCompany, getErpSession, resolveTenantScope } from "../../../crm/auth";

const error=(message:string,status=400)=>Response.json({error},{status});
const clean=(value:unknown,max=1000)=>String(value||"").trim().slice(0,max);
const id=(value:unknown)=>Number(value)||null;
const oneOf=(value:unknown,values:string[],fallback:string)=>values.includes(String(value))?String(value):fallback;
const reference=()=>`INC-${new Date().getFullYear()}-${String(Date.now()).slice(-7)}`;

async function scopeFrom(request:Request){
  const session=await getErpSession();
  if(!session)return {error:error("Accès refusé",403)};
  const url=new URL(request.url);
  const companyId=Number(url.searchParams.get("tenantId"))||null;
  const scope=resolveTenantScope(session,companyId);
  if(!scope.valid||!scope.activeCompanyId)return {error:error("Sélectionnez un tenant pour accéder au CRM Engine™",400)};
  if(!canAccessCompany(session,scope.activeCompanyId,"hse.read")&&!session.isSuperAdmin)return {error:error("Droit HSE requis",403)};
  return {session,companyId:scope.activeCompanyId};
}

export async function GET(request:Request){
  const scoped=await scopeFrom(request);if(scoped.error)return scoped.error;
  const companyId=scoped.companyId!;const db=getDb();
  const [sites,zones,activities,processes,departments,assets,risks,controls,verifications,incidents,failures,actions]=await Promise.all([
    db.select().from(clientSites).where(eq(clientSites.companyId,companyId)).orderBy(clientSites.name),
    db.select().from(hseZones).where(eq(hseZones.companyId,companyId)).orderBy(hseZones.code),
    db.select().from(hseActivities).where(eq(hseActivities.companyId,companyId)).orderBy(hseActivities.code),
    db.select().from(managementProcesses).where(eq(managementProcesses.companyId,companyId)).orderBy(managementProcesses.code),
    db.select().from(companyDepartments).where(eq(companyDepartments.companyId,companyId)).orderBy(companyDepartments.code),
    db.select().from(maintenanceAssets).where(eq(maintenanceAssets.companyId,companyId)).orderBy(maintenanceAssets.uniqueCode),
    db.select().from(criticalRisks).where(eq(criticalRisks.companyId,companyId)).orderBy(criticalRisks.code),
    db.select().from(criticalControls).where(eq(criticalControls.companyId,companyId)).orderBy(criticalControls.code),
    db.select().from(criticalVerifications).where(eq(criticalVerifications.companyId,companyId)).orderBy(desc(criticalVerifications.id)).limit(200),
    db.select().from(incidentReports).where(eq(incidentReports.companyId,companyId)).orderBy(desc(incidentReports.occurredAt)),
    db.select().from(incidentControlFailures).where(eq(incidentControlFailures.companyId,companyId)).orderBy(desc(incidentControlFailures.id)),
    db.select().from(incidentActions).where(eq(incidentActions.companyId,companyId)).orderBy(desc(incidentActions.id)),
  ]);
  return Response.json({companyId,sites,zones,activities,processes,departments,assets,risks,controls,verifications,incidents,failures,actions});
}

export async function POST(request:Request){
  const scoped=await scopeFrom(request);if(scoped.error)return scoped.error;
  const session=scoped.session!;const companyId=scoped.companyId!;
  if(!canAccessCompany(session,companyId,"hse.write")&&!session.isSuperAdmin)return error("Droit d’écriture HSE requis",403);
  const payload=await request.json() as Record<string,unknown>;const action=clean(payload.action,60);const db=getDb();
  if(action==="createVerification"){
    const controlId=id(payload.controlId);if(!controlId)return error("Contrôle critique obligatoire");
    const [control]=await db.select().from(criticalControls).where(and(eq(criticalControls.id,controlId),eq(criticalControls.companyId,companyId))).limit(1);
    if(!control)return error("Contrôle hors du tenant",403);
    const result=oneOf(payload.result,["green","amber","red"],"amber");
    const [row]=await db.insert(criticalVerifications).values({companyId,controlId,siteId:id(payload.siteId),zoneId:id(payload.zoneId),assetId:id(payload.assetId),verificationLevel:oneOf(payload.verificationLevel,["frontline","supervisor","manager","expert"],"frontline"),result,evidence:clean(payload.evidence,2000),verifier:clean(payload.verifier,160)||session.user.displayName,latitude:clean(payload.latitude,40),longitude:clean(payload.longitude,40),verifiedAt:new Date().toISOString()}).returning();
    await db.update(criticalControls).set({health:result,lastVerifiedAt:row.verifiedAt}).where(eq(criticalControls.id,controlId));
    return Response.json({row},{status:201});
  }
  if(action==="createIncident"){
    const siteId=id(payload.siteId);const title=clean(payload.title,240);if(!siteId||!title)return error("Site et titre obligatoires");
    const [site]=await db.select().from(clientSites).where(and(eq(clientSites.id,siteId),eq(clientSites.companyId,companyId))).limit(1);if(!site)return error("Site hors du tenant",403);
    const [row]=await db.insert(incidentReports).values({companyId,reportNumber:clean(payload.reportNumber,80)||reference(),siteId,zoneId:id(payload.zoneId),activityId:id(payload.activityId),processId:id(payload.processId),departmentId:id(payload.departmentId),assetId:id(payload.assetId),criticalRiskId:id(payload.criticalRiskId),title,eventType:oneOf(payload.eventType,["accident","incident","near_miss","high_potential"],"incident"),classification:oneOf(payload.classification,["fatality","lti","mtc","first_aid","property_damage","near_miss","environmental"],"near_miss"),severity:oneOf(payload.severity,["low","medium","high","critical"],"high"),occurredAt:clean(payload.occurredAt,40)||new Date().toISOString(),reportedBy:clean(payload.reportedBy,160)||session.user.displayName,personsInvolved:clean(payload.personsInvolved,500),description:clean(payload.description,4000),immediateActions:clean(payload.immediateActions,3000),immediateCauses:clean(payload.immediateCauses,3000),rootCauses:clean(payload.rootCauses,3000),lessonsLearned:clean(payload.lessonsLearned,3000),investigationMethod:clean(payload.investigationMethod,160)||"ICAM / 5 Pourquoi",investigator:clean(payload.investigator,160),status:"investigation"}).returning();
    const controlIds=Array.isArray(payload.failedControlIds)?payload.failedControlIds.map(Number).filter(Boolean):[];
    for(const controlId of controlIds){const [control]=await db.select().from(criticalControls).where(and(eq(criticalControls.id,controlId),eq(criticalControls.companyId,companyId))).limit(1);if(!control)continue;await db.insert(incidentControlFailures).values({companyId,incidentId:row.id,controlId,failureStatus:"failed",failureMode:"Contrôle absent, dégradé ou inefficace lors de l’événement",cause:clean(payload.controlFailureCause,1200)});}
    return Response.json({row},{status:201});
  }
  if(action==="closeIncidentAction"){
    const actionId=id(payload.actionId);if(!actionId)return error("Action obligatoire");
    await db.update(incidentActions).set({status:"closed",effectivenessReview:clean(payload.effectivenessReview,1200),closedAt:new Date().toISOString()}).where(and(eq(incidentActions.id,actionId),eq(incidentActions.companyId,companyId)));
    return Response.json({ok:true});
  }
  return error("Action CRM inconnue");
}
