import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../../../db";
import {
  inspectionRuns,
  inspectionTemplates,
  maintenanceAssets,
} from "../../../../../db/schema";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const db = getDb();
  const [asset] = await db
    .select()
    .from(maintenanceAssets)
    .where(eq(maintenanceAssets.qrToken, String(token).slice(0, 80)))
    .limit(1);
  if (!asset)
    return Response.json({ error: "Équipement introuvable" }, { status: 404 });
  const runs = await db
    .select()
    .from(inspectionRuns)
    .where(eq(inspectionRuns.assetId, asset.id))
    .orderBy(desc(inspectionRuns.id));
  const run = runs.find((row) => row.status === "completed") || null;
  const [template] = run
    ? await db
        .select()
        .from(inspectionTemplates)
        .where(eq(inspectionTemplates.id, run.templateId))
        .limit(1)
    : [];
  const nextControlAt = run?.nextDueDate || asset.nextControlAt;
  const due = nextControlAt ? new Date(nextControlAt) : null;
  const days = due ? Math.ceil((due.getTime() - Date.now()) / 86400000) : null;
  let publicStatus = "unknown";
  if (run?.verdict === "non_compliant") publicStatus = "non_compliant";
  else if ((!run || run.verdict === "pending") && due) publicStatus = "scheduled_pending";
  else if (!run || !due) publicStatus = "unknown";
  else if (days !== null && days < 0) publicStatus = "expired";
  else if (run.verdict === "reservations") publicStatus = "reservations";
  else if (days !== null && days <= Math.max(1, asset.reminderDaysBefore || 30)) publicStatus = "due_soon";
  else publicStatus = "valid";
  return Response.json({
    equipment: {
      name: asset.name,
      assetType: asset.assetType,
      manufacturer: asset.manufacturer,
      model: asset.model,
      serialNumber: asset.serialNumber,
      location: asset.location,
      publicStatus,
      lastControlAt: run?.completedAt || "",
      nextControlAt,
      verdict: run?.verdict || "pending",
      controlName: template?.name || (nextControlAt ? "Contrôle réglementaire programmé" : "Aucun contrôle validé"),
      inspectorName: run?.inspectorName || "",
      reportHash: run?.reportHash || "",
      hasReport: Boolean(run),
    },
  });
}
