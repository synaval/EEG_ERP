import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../../../../db";
import {
  businessWorkflowHistory, businessWorkflowInstances, clientSites, companyDepartments,
  criticalRisks, employees, hrLifecycleRecords, hrProfiles, hseActivities, hseZones,
  integratedHseRecords, maintenanceAssets, managementProcesses,
} from "../../../../db/schema";
import { canAccessCompany, getErpSession, resolveTenantScope } from "../../../crm/auth";

const fail=(message:string,status=400)=>Response.json({error:message},{status});
const clean=(v:unknown,n=2000)=>String(v??"").trim().slice(0,n);
const num=(v:unknown)=>Number(v)||null;
const allowed=(v:unknown,list:string[],fallback:string)=>list.includes(String(v))?String(v):fallback;
const ref=(prefix:string)=>`${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-7)}`;
const hseRecordTypes=["risk_assessment","inspection","permit_to_work","loto","jsa","toolbox_talk","safety_observation","chemical","ppe","emergency_test","environment","contractor_induction","sse_event","hira","hazop","fmea","management_of_change","bowtie","duerp","sse_visit"];
const hseCommonKeys=new Set(["action","recordId","recordType","code","title","siteId","zoneId","processId","departmentId","activityId","assetId","criticalRiskId","owner","severity","status","dueDate","description","evidence","stopWork"]);
const hseRequirements=(p:Record<string,unknown>)=>JSON.stringify({stopWork:p.stopWork==="on",evidenceRequired:true,toolData:Object.fromEntries(Object.entries(p).filter(([key])=>!hseCommonKeys.has(key)).map(([key,value])=>[key,clean(value,4000)]))});

async function tenant(request:Request,write=false){
  const session=await getErpSession(); if(!session)return {error:fail("Accès refusé",403)};
  const params=new URL(request.url).searchParams;
  const id=Number(params.get("tenantId"))||null;
  const domain=params.get("domain")==="hr"?"hr":"hse";
  const scope=resolveTenantScope(session,id);
  if(!scope.valid||!scope.activeCompanyId)return {error:fail("Sélectionnez un tenant",400)};
  const permission=`${domain}.${write?"write":"read"}`;
  if(!session.isSuperAdmin&&!canAccessCompany(session,scope.activeCompanyId,permission))return {error:fail(`Droit ${domain.toUpperCase()} requis`,403)};
  return {session,companyId:scope.activeCompanyId,domain};
}

export async function GET(request:Request){
  const scoped=await tenant(request);if(scoped.error)return scoped.error;const companyId=scoped.companyId!;const domain=scoped.domain!;const db=getDb();
  const profiles=await db.select().from(hrProfiles).where(eq(hrProfiles.companyId,companyId));
  const employeeIds=profiles.map(x=>x.employeeId);
  const [hse,hr,workflows,history,sites,zones,departments,processes,activities,assets,risks,people]=await Promise.all([
    domain==="hse"?db.select().from(integratedHseRecords).where(eq(integratedHseRecords.companyId,companyId)).orderBy(desc(integratedHseRecords.id)):Promise.resolve([]),
    domain==="hr"?db.select().from(hrLifecycleRecords).where(eq(hrLifecycleRecords.companyId,companyId)).orderBy(desc(hrLifecycleRecords.id)):Promise.resolve([]),
    db.select().from(businessWorkflowInstances).where(and(eq(businessWorkflowInstances.companyId,companyId),eq(businessWorkflowInstances.targetType,domain==="hr"?"hr_record":"hse_record"))).orderBy(desc(businessWorkflowInstances.id)),
    db.select().from(businessWorkflowHistory).where(eq(businessWorkflowHistory.companyId,companyId)).orderBy(desc(businessWorkflowHistory.id)),
    db.select().from(clientSites).where(eq(clientSites.companyId,companyId)),db.select().from(hseZones).where(eq(hseZones.companyId,companyId)),
    db.select().from(companyDepartments).where(eq(companyDepartments.companyId,companyId)),db.select().from(managementProcesses).where(eq(managementProcesses.companyId,companyId)),
    db.select().from(hseActivities).where(eq(hseActivities.companyId,companyId)),db.select().from(maintenanceAssets).where(eq(maintenanceAssets.companyId,companyId)),
    db.select().from(criticalRisks).where(eq(criticalRisks.companyId,companyId)),employeeIds.length?db.select().from(employees).where(inArray(employees.id,employeeIds)):Promise.resolve([]),
  ]);
  return Response.json({companyId,hse,hr,workflows,history,profiles,people,sites,zones,departments,processes,activities,assets,risks});
}

export async function POST(request:Request){
  const scoped=await tenant(request,true);if(scoped.error)return scoped.error;const companyId=scoped.companyId!;const domain=scoped.domain!;const session=scoped.session!;const db=getDb();
  const p=await request.json() as Record<string,unknown>;const action=clean(p.action,60);const actor=session.user.displayName;
  if(action==="createHseRecord"){
    if(domain!=="hse")return fail("Action HSE interdite dans le domaine RH",403);
    const recordType=allowed(p.recordType,hseRecordTypes,"inspection");
    const [row]=await db.insert(integratedHseRecords).values({companyId,recordType,code:clean(p.code,80)||ref("HSE"),title:clean(p.title,240),siteId:num(p.siteId),zoneId:num(p.zoneId),processId:num(p.processId),departmentId:num(p.departmentId),activityId:num(p.activityId),assetId:num(p.assetId),criticalRiskId:num(p.criticalRiskId),owner:clean(p.owner,160),severity:allowed(p.severity,["low","medium","high","critical"],"medium"),status:"open",dueDate:clean(p.dueDate,40),description:clean(p.description),requirementsJson:hseRequirements(p),evidence:clean(p.evidence),createdBy:actor,updatedAt:new Date().toISOString()}).returning();
    await db.insert(businessWorkflowInstances).values({companyId,targetType:"hse_record",targetId:row.id,workflowCode:`hse_${recordType}`,currentStep:"submitted",status:"open",assignee:row.owner,slaDueAt:row.dueDate,priority:row.severity,createdBy:actor});
    return Response.json({row},{status:201});
  }
  if(action==="updateHseRecord"){
    if(domain!=="hse")return fail("Action HSE interdite dans le domaine RH",403);
    const recordId=num(p.recordId);if(!recordId)return fail("Dossier HSE obligatoire");
    const [existing]=await db.select().from(integratedHseRecords).where(and(eq(integratedHseRecords.id,recordId),eq(integratedHseRecords.companyId,companyId))).limit(1);if(!existing)return fail("Dossier hors du tenant",403);
    const [row]=await db.update(integratedHseRecords).set({recordType:allowed(p.recordType,hseRecordTypes,existing.recordType),code:clean(p.code,80)||existing.code,title:clean(p.title,240)||existing.title,siteId:num(p.siteId),zoneId:num(p.zoneId),processId:num(p.processId),departmentId:num(p.departmentId),activityId:num(p.activityId),assetId:num(p.assetId),criticalRiskId:num(p.criticalRiskId),owner:clean(p.owner,160),severity:allowed(p.severity,["low","medium","high","critical"],existing.severity),status:allowed(p.status,["draft","open","in_progress","submitted","approved","closed"],existing.status),dueDate:clean(p.dueDate,40),description:clean(p.description),requirementsJson:hseRequirements(p),evidence:clean(p.evidence),updatedAt:new Date().toISOString()}).where(and(eq(integratedHseRecords.id,recordId),eq(integratedHseRecords.companyId,companyId))).returning();
    return Response.json({row});
  }
  if(action==="createEmployee"){
    if(domain!=="hr")return fail("Action RH interdite dans le domaine HSE",403);
    const employeeNumber=clean(p.employeeNumber,80),fullName=clean(p.fullName,200);if(!employeeNumber||!fullName)return fail("Matricule et nom obligatoires");
    const [person]=await db.insert(employees).values({employeeNumber,fullName,jobTitle:clean(p.jobTitle,160),department:clean(p.department,160),email:clean(p.email,200),phone:clean(p.phone,80),qualification:clean(p.qualification,500),status:"active"}).returning();
    await db.insert(hrProfiles).values({companyId,employeeId:person.id,siteId:num(p.siteId),departmentId:num(p.departmentId),processId:num(p.processId),hireDate:clean(p.hireDate,40),emergencyContact:clean(p.emergencyContact,240),skillsSummary:clean(p.qualification,1000),medicalFitness:"not_assessed",updatedAt:new Date().toISOString()});
    return Response.json({person},{status:201});
  }
  if(action==="createHrRecord"){
    if(domain!=="hr")return fail("Action RH interdite dans le domaine HSE",403);
    const employeeId=num(p.employeeId);const recordType=allowed(p.recordType,["contract","attendance","leave","recruitment","onboarding","offboarding","skill","training","performance","medical_visit","authorization"],"onboarding");
    if(employeeId){const profile=await db.select().from(hrProfiles).where(and(eq(hrProfiles.companyId,companyId),eq(hrProfiles.employeeId,employeeId))).limit(1);if(!profile.length)return fail("Collaborateur hors du tenant",403)}
    const [row]=await db.insert(hrLifecycleRecords).values({companyId,employeeId,recordType,reference:clean(p.reference,80)||ref("RH"),title:clean(p.title,240),status:"submitted",owner:clean(p.owner,160),startDate:clean(p.startDate,40),endDate:clean(p.endDate,40),expiryDate:clean(p.expiryDate,40),score:Number(p.score)||0,detailsJson:JSON.stringify({notes:clean(p.description),renewalRequired:Boolean(p.expiryDate)}),evidence:clean(p.evidence),createdBy:actor,updatedAt:new Date().toISOString()}).returning();
    await db.insert(businessWorkflowInstances).values({companyId,targetType:"hr_record",targetId:row.id,workflowCode:`hr_${recordType}`,currentStep:"manager_review",status:"open",assignee:row.owner,slaDueAt:row.expiryDate||row.endDate,priority:"normal",createdBy:actor});
    return Response.json({row},{status:201});
  }
  if(action==="transitionWorkflow"){
    const workflowId=num(p.workflowId);if(!workflowId)return fail("Workflow obligatoire");
    const [flow]=await db.select().from(businessWorkflowInstances).where(and(eq(businessWorkflowInstances.id,workflowId),eq(businessWorkflowInstances.companyId,companyId),eq(businessWorkflowInstances.targetType,domain==="hr"?"hr_record":"hse_record"))).limit(1);if(!flow)return fail("Workflow hors du tenant ou du domaine",403);
    const decision=allowed(p.decision,["approve","reject","return","close"],"approve");const toStep=decision==="approve"?"approved":decision==="close"?"closed":decision==="reject"?"rejected":"correction_required";const status=["approved","closed","rejected"].includes(toStep)?"closed":"open";
    await db.insert(businessWorkflowHistory).values({companyId,workflowInstanceId:flow.id,fromStep:flow.currentStep,toStep,decision,comment:clean(p.comment),actor});
    await db.update(businessWorkflowInstances).set({currentStep:toStep,status,updatedAt:new Date().toISOString()}).where(eq(businessWorkflowInstances.id,flow.id));
    return Response.json({success:true});
  }
  return fail("Action inconnue");
}
