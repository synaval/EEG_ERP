import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { getBucket, safeObjectName } from "../../../../lib/storage";
import {
  attachments,
  clientSites,
  companyDepartments,
  criticalControlActions,
  criticalControls,
  criticalRisks,
  criticalVerifications,
  hseActivities,
  hseZones,
  incidentActions,
  incidentControlFailures,
  incidentReports,
  integratedHseRecords,
  maintenanceAssets,
  managementProcesses,
} from "../../../../db/schema";
import { canAccessCompany, getErpSession, resolveTenantScope } from "../../../crm/auth";

const error=(message:string,status=400)=>Response.json({error},{status});
const clean=(value:unknown,max=1000)=>String(value||"").trim().slice(0,max);
const id=(value:unknown)=>Number(value)||null;
const oneOf=(value:unknown,values:string[],fallback:string)=>values.includes(String(value))?String(value):fallback;
const reference=()=>`INC-${new Date().getFullYear()}-${String(Date.now()).slice(-7)}`;
const workflowReference=(prefix:string)=>`${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-8)}`;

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
  const [sites,zones,activities,processes,departments,assets,risks,controls,verifications,incidents,failures,actions,workflowActions]=await Promise.all([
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
    db.select().from(criticalControlActions).where(eq(criticalControlActions.companyId,companyId)).orderBy(desc(criticalControlActions.id)),
  ]);
  return Response.json({companyId,sites,zones,activities,processes,departments,assets,risks,controls,verifications,incidents,failures,actions,workflowActions});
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
    const clientKey=clean(payload.clientKey||request.headers.get("X-EEG-Offline-Id"),100)||null;
    if(clientKey){const [existing]=await db.select().from(criticalVerifications).where(eq(criticalVerifications.clientKey,clientKey)).limit(1);if(existing)return Response.json({row:existing,idempotent:true});}
    const controlState=oneOf(payload.controlState,["active","difficult","absent"],payload.result==="green"?"active":payload.result==="red"?"absent":"difficult");
    const result=controlState==="active"?"green":controlState==="absent"?"red":"amber";
    const decision=oneOf(payload.decision,["go","no_go","stop_work"],"");
    const erosionFactor=clean(payload.erosionFactor,500);const justification=clean(payload.justification,1200);const immediateAction=clean(payload.immediateAction,1200);
    if(!decision)return error("Décision GO, NO_GO ou STOP_WORK obligatoire");
    if(controlState!=="active"&&!erosionFactor)return error("Facteur d’érosion obligatoire pour un contrôle dégradé ou absent");
    if(controlState==="absent"&&decision==="go")return error("Un contrôle absent interdit la décision GO");
    if(result!=="green"&&!immediateAction)return error("Action immédiate obligatoire pour un contrôle dégradé ou absent");
    if(decision!=="go"&&!justification)return error("Justification obligatoire pour une décision de sécurité");
    const dicf=["dicfDesign","dicfImplementation","dicfControl","dicfFollowUp"] as const;
    if(dicf.some(key=>!["compliant","degraded"].includes(String(payload[key]))))return error("Les quatre gestes DICF doivent être renseignés");
    const now=new Date().toISOString();
    const [row]=await db.insert(criticalVerifications).values({companyId,controlId,siteId:id(payload.siteId),zoneId:id(payload.zoneId),assetId:id(payload.assetId)||control.assetId,verificationLevel:oneOf(payload.verificationLevel,["frontline","supervisor","manager","expert"],"frontline"),result,clientKey,dicfDesign:String(payload.dicfDesign),dicfImplementation:String(payload.dicfImplementation),dicfControl:String(payload.dicfControl),dicfFollowUp:String(payload.dicfFollowUp),controlState,erosionFactor,decision,immediateAction,justification,signature:clean(payload.signature,240)||`${session.user.displayName} · ${session.user.email}`,language:oneOf(payload.language,["fr","en","pt"],"fr"),capturedAt:clean(payload.capturedAt,40)||now,offlineDurationS:Math.max(0,Math.min(43200,Number(payload.offlineDurationS)||0)),evidence:clean(payload.evidence,4000),verifier:clean(payload.verifier,160)||session.user.displayName,latitude:clean(payload.latitude,40),longitude:clean(payload.longitude,40),verifiedAt:now}).returning();
    const photo=String(payload.evidencePhoto||"");
    if(photo.startsWith("data:image/")&&photo.length<2_100_000){
      const match=photo.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);if(match){const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));const filename=safeObjectName(clean(payload.evidencePhotoName,180)||`ccv-${row.id}.jpg`);const objectKey=`critical_verification/${row.id}/${crypto.randomUUID()}-${filename}`;await getBucket().put(objectKey,bytes,{httpMetadata:{contentType:match[1]},customMetadata:{uploadedBy:session.user.email,source:"ccv_flash"}});await db.insert(attachments).values({entityType:"critical_verification",entityId:row.id,filename,objectKey,contentType:match[1],size:bytes.length,purpose:"evidence",uploadedBy:session.user.email});}
    }
    await db.update(criticalControls).set({health:result,lastVerifiedAt:row.verifiedAt}).where(eq(criticalControls.id,controlId));
    if(result!=="green"){
      const due=new Date(Date.now()+(result==="red"?0:72*60*60*1000)).toISOString();
      await db.insert(criticalControlActions).values({companyId,verificationId:row.id,controlId,title:`${result==="red"?"Rétablir":"Sécuriser"} ${control.code} · ${control.name}`,actionType:decision==="stop_work"?"stop_work":"corrective",owner:control.owner,dueDate:due,status:"open",effectivenessReview:`Action immédiate : ${immediateAction}`});
    }
    if(decision==="stop_work"||result==="red"){
      const assetId=id(payload.assetId)||control.assetId;
      if(assetId)await db.update(maintenanceAssets).set({status:"out_of_service"}).where(and(eq(maintenanceAssets.id,assetId),eq(maintenanceAssets.companyId,companyId)));
      await db.insert(integratedHseRecords).values({companyId,recordType:"stop_work",code:workflowReference("STOP"),title:`Arrêt de travail · ${control.code}`,siteId:id(payload.siteId),zoneId:id(payload.zoneId),assetId,criticalRiskId:control.riskId,owner:control.owner,severity:"critical",status:"open",dueDate:now,description:`${justification}\nAction immédiate : ${immediateAction}\nCCV : ${row.id}`,evidence:clean(payload.evidence,4000),createdBy:session.user.displayName});
    }
    return Response.json({row,workflow:{actionCreated:result!=="green",workStopped:decision==="stop_work"||result==="red"}},{status:201});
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
  if(action==="closeCriticalAction"){
    const actionId=id(payload.actionId);const review=clean(payload.effectivenessReview,1200);if(!actionId||!review)return error("Action et preuve d’efficacité obligatoires");
    const [current]=await db.select().from(criticalControlActions).where(and(eq(criticalControlActions.id,actionId),eq(criticalControlActions.companyId,companyId))).limit(1);if(!current)return error("Action introuvable",404);
    if(clean(payload.validatedBy,160)===current.owner)return error("Le responsable de l’action ne peut pas valider seul son efficacité");
    await db.update(criticalControlActions).set({status:"closed",effectivenessReview:review,effectivenessValidatedBy:clean(payload.validatedBy,160)||session.user.displayName,closedAt:new Date().toISOString()}).where(and(eq(criticalControlActions.id,actionId),eq(criticalControlActions.companyId,companyId)));
    return Response.json({ok:true});
  }
  return error("Action CRM inconnue");
}
