import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../../../../db";
import {
  assetSpareParts,
  attachments,
  auditEvents,
  inventoryItems,
  inventoryMovements,
  iotDevices,
  iotReadings,
  interventions,
  maintenanceAssets,
  maintenanceWorkOrderParts,
  maintenanceWorkOrders,
  notifications,
  productionReadings,
  purchaseOrders,
  suppliers,
} from "../../../../db/schema";
import {
  canAccessCompany,
  getErpSession,
  resolveTenantScope,
} from "../../../crm/auth";

const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
const clean = (value: unknown, max = 500) =>
  String(value || "").trim().slice(0, max);
const integer = (value: unknown) => Math.max(0, Math.round(Number(value) || 0));
const oneOf = (value: unknown, values: string[], fallback: string) =>
  values.includes(String(value)) ? String(value) : fallback;
const now = () => new Date().toISOString();
const reference = (prefix: string) =>
  `${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-7)}`;

async function sha256(value: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(bytes))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function minutesBetween(start: string, end: string) {
  const from = new Date(start).getTime();
  const to = new Date(end).getTime();
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return 0;
  return Math.round((to - from) / 60_000);
}

function maintenanceKpis(
  workOrders: Array<typeof maintenanceWorkOrders.$inferSelect>,
  readings: Array<typeof productionReadings.$inferSelect>,
) {
  const corrective = workOrders
    .filter(
      (row) =>
        row.workType === "corrective" &&
        ["completed", "closed"].includes(row.status),
    )
    .sort((left, right) => left.reportedAt.localeCompare(right.reportedAt));
  const repairDurations = corrective
    .map(
      (row) =>
        row.downtimeMinutes ||
        minutesBetween(
          row.startedAt || row.reportedAt,
          row.restoredAt || row.completedAt,
        ),
    )
    .filter((value) => value > 0);
  const intervals: number[] = [];
  const byAsset = new Map<number, typeof corrective>();
  corrective.forEach((row) => {
    const rows = byAsset.get(row.assetId) || [];
    rows.push(row);
    byAsset.set(row.assetId, rows);
  });
  byAsset.forEach((rows) => {
    for (let index = 1; index < rows.length; index += 1) {
      const previous = rows[index - 1];
      const current = rows[index];
      const duration = minutesBetween(
        previous.restoredAt || previous.completedAt,
        current.reportedAt,
      );
      if (duration > 0) intervals.push(duration);
    }
  });
  const average = (values: number[]) =>
    values.length
      ? Math.round(
          values.reduce((sum, value) => sum + value, 0) / values.length,
        )
      : 0;
  const mtbfMinutes = average(intervals);
  const mttrMinutes = average(repairDurations);
  const availability =
    mtbfMinutes + mttrMinutes > 0
      ? Math.round((mtbfMinutes / (mtbfMinutes + mttrMinutes)) * 1000) / 10
      : 0;
  const completed = workOrders.filter((row) =>
    ["completed", "closed"].includes(row.status),
  );
  const preventive = completed.filter((row) => row.workType !== "corrective");
  const maintenanceCostXof = workOrders.reduce(
    (sum, row) =>
      sum + row.laborCostXof + row.partsCostXof + row.externalCostXof,
    0,
  );
  let plannedMinutes = 0;
  let operatingMinutes = 0;
  let idealMinutes = 0;
  let totalUnits = 0;
  let goodUnits = 0;
  readings.forEach((row) => {
    plannedMinutes += row.plannedMinutes;
    operatingMinutes += Math.max(0, row.plannedMinutes - row.downtimeMinutes);
    idealMinutes += (row.idealCycleSeconds * row.totalUnits) / 60;
    totalUnits += row.totalUnits;
    goodUnits += row.goodUnits;
  });
  const oeeAvailability =
    plannedMinutes > 0 ? operatingMinutes / plannedMinutes : 0;
  const oeePerformance =
    operatingMinutes > 0 ? Math.min(1, idealMinutes / operatingMinutes) : 0;
  const oeeQuality = totalUnits > 0 ? goodUnits / totalUnits : 0;
  return {
    mtbfMinutes,
    mttrMinutes,
    availability,
    plannedMaintenanceRate: completed.length
      ? Math.round((preventive.length / completed.length) * 1000) / 10
      : 0,
    maintenanceCostXof,
    oee: Math.round(
      oeeAvailability * oeePerformance * oeeQuality * 10_000,
    ) / 100,
    oeeAvailability: Math.round(oeeAvailability * 10_000) / 100,
    oeePerformance: Math.round(oeePerformance * 10_000) / 100,
    oeeQuality: Math.round(oeeQuality * 10_000) / 100,
    failureCount: corrective.length,
    completedWorkOrders: completed.length,
  };
}

export async function GET(request: Request) {
  const session = await getErpSession();
  if (!session) return error("Accès refusé", 403);
  const url = new URL(request.url);
  const scope = resolveTenantScope(
    session,
    Number(url.searchParams.get("tenantId")) || null,
  );
  if (!scope.valid) return error("Tenant hors de votre périmètre", 403);
  const companyId = scope.activeCompanyId;
  const db = getDb();
  const [
    assetRows,
    inventoryRows,
    supplierRows,
    purchaseRows,
    workOrderRows,
    movementRows,
    productionRows,
    deviceRows,
  ] = await Promise.all([
    db
      .select()
      .from(maintenanceAssets)
      .where(companyId ? eq(maintenanceAssets.companyId, companyId) : undefined)
      .orderBy(maintenanceAssets.functionalLocation, maintenanceAssets.name),
    db
      .select()
      .from(inventoryItems)
      .where(companyId ? eq(inventoryItems.companyId, companyId) : undefined)
      .orderBy(inventoryItems.name),
    db
      .select()
      .from(suppliers)
      .where(companyId ? eq(suppliers.companyId, companyId) : undefined)
      .orderBy(suppliers.name),
    db
      .select()
      .from(purchaseOrders)
      .where(companyId ? eq(purchaseOrders.companyId, companyId) : undefined)
      .orderBy(desc(purchaseOrders.id)),
    db
      .select()
      .from(maintenanceWorkOrders)
      .where(
        companyId ? eq(maintenanceWorkOrders.companyId, companyId) : undefined,
      )
      .orderBy(desc(maintenanceWorkOrders.id)),
    db
      .select()
      .from(inventoryMovements)
      .where(
        companyId ? eq(inventoryMovements.companyId, companyId) : undefined,
      )
      .orderBy(desc(inventoryMovements.id))
      .limit(200),
    db
      .select()
      .from(productionReadings)
      .where(
        companyId ? eq(productionReadings.companyId, companyId) : undefined,
      )
      .orderBy(desc(productionReadings.id))
      .limit(200),
    db
      .select()
      .from(iotDevices)
      .where(companyId ? eq(iotDevices.companyId, companyId) : undefined)
      .orderBy(iotDevices.name),
  ]);
  const assetIds = assetRows.map((row) => row.id);
  const workOrderIds = workOrderRows.map((row) => row.id);
  const deviceIds = deviceRows.map((row) => row.id);
  const [spareRows, workOrderPartRows, readingRows, ticketAttachmentRows] = await Promise.all([
    assetIds.length
      ? db
          .select()
          .from(assetSpareParts)
          .where(inArray(assetSpareParts.assetId, assetIds))
      : Promise.resolve([]),
    workOrderIds.length
      ? db
          .select()
          .from(maintenanceWorkOrderParts)
          .where(inArray(maintenanceWorkOrderParts.workOrderId, workOrderIds))
      : Promise.resolve([]),
    deviceIds.length
      ? db
          .select()
          .from(iotReadings)
          .where(inArray(iotReadings.deviceId, deviceIds))
          .orderBy(desc(iotReadings.id))
          .limit(300)
      : Promise.resolve([]),
    workOrderIds.length
      ? db
          .select()
          .from(attachments)
          .where(
            and(
              eq(attachments.entityType, "maintenance_work_order"),
              inArray(attachments.entityId, workOrderIds),
            ),
          )
          .orderBy(desc(attachments.id))
      : Promise.resolve([]),
  ]);
  return Response.json({
    scope: { mode: scope.mode, activeCompanyId: companyId },
    assets: assetRows,
    inventory: inventoryRows,
    suppliers: supplierRows,
    purchaseOrders: purchaseRows,
    workOrders: workOrderRows,
    spareParts: spareRows,
    workOrderParts: workOrderPartRows,
    movements: movementRows,
    productionReadings: productionRows,
    devices: deviceRows.map((row) => {
      const device = { ...row } as Partial<typeof row>;
      delete device.secretHash;
      return device;
    }),
    readings: readingRows,
    ticketAttachments: ticketAttachmentRows.map((row) => ({
      ...row,
      url: `/api/erp/files/${row.id}`,
    })),
    kpis: maintenanceKpis(workOrderRows, productionRows),
  });
}

export async function POST(request: Request) {
  const session = await getErpSession();
  const user = session?.user;
  if (!session || !user) return error("Accès refusé", 403);
  const payload = (await request.json()) as Record<string, unknown>;
  const scope = resolveTenantScope(
    session,
    Number(payload.tenantScopeId) || null,
  );
  if (!scope.valid) return error("Tenant hors de votre périmètre", 403);
  const companyId =
    scope.activeCompanyId ||
    (session.isSuperAdmin ? Number(payload.companyId) || null : null);
  if (!companyId)
    return error("Sélectionnez un tenant avant de modifier la GMAO", 400);
  if (!canAccessCompany(session, companyId, "maintenance.write"))
    return error("Action non autorisée sur ce tenant", 403);
  const action = clean(payload.action, 80);
  const db = getDb();
  const [asset] = Number(payload.assetId)
    ? await db
        .select()
        .from(maintenanceAssets)
        .where(
          and(
            eq(maintenanceAssets.id, Number(payload.assetId)),
            eq(maintenanceAssets.companyId, companyId),
          ),
        )
        .limit(1)
    : [];

  if (action === "updateHierarchy") {
    if (!asset) return error("Équipement introuvable", 404);
    const hasParentAssetId = Object.prototype.hasOwnProperty.call(
      payload,
      "parentAssetId",
    );
    const parentAssetId = hasParentAssetId
      ? Number(payload.parentAssetId) || null
      : asset.parentAssetId;
    if (parentAssetId === asset.id)
      return error("Un équipement ne peut pas être son propre parent");
    if (parentAssetId) {
      const [parent] = await db
        .select({ id: maintenanceAssets.id })
        .from(maintenanceAssets)
        .where(
          and(
            eq(maintenanceAssets.id, parentAssetId),
            eq(maintenanceAssets.companyId, companyId),
          ),
        )
        .limit(1);
      if (!parent) return error("Équipement parent hors du tenant", 403);
    }
    const rfidTag =
      payload.rfidTag === undefined
        ? asset.rfidTag
        : clean(payload.rfidTag, 120) || null;
    if (rfidTag) {
      const [duplicate] = await db
        .select({ id: maintenanceAssets.id })
        .from(maintenanceAssets)
        .where(eq(maintenanceAssets.rfidTag, rfidTag))
        .limit(1);
      if (duplicate && duplicate.id !== asset.id)
        return error("Ce tag RFID est déjà utilisé");
    }
    await db
      .update(maintenanceAssets)
      .set({
        parentAssetId,
        functionalLocation:
          payload.functionalLocation === undefined
            ? asset.functionalLocation
            : clean(payload.functionalLocation, 180),
        criticality:
          payload.criticality === undefined
            ? asset.criticality
            : oneOf(
                payload.criticality,
                ["low", "medium", "high", "critical"],
                "medium",
              ),
        rfidTag,
      })
      .where(eq(maintenanceAssets.id, asset.id));
    return Response.json({ ok: true });
  }

  if (action === "createWorkOrder") {
    if (!asset) return error("Équipement introuvable", 404);
    const title = clean(payload.title, 220);
    if (!title) return error("L’objet de la demande est obligatoire");
    const workType = oneOf(
      payload.workType,
      ["corrective", "preventive", "condition"],
      "corrective",
    );
    const priority = oneOf(
      payload.priority,
      ["low", "normal", "high", "critical"],
      "normal",
    );
    const [row] = await db
      .insert(maintenanceWorkOrders)
      .values({
        companyId,
        assetId: asset.id,
        reference: reference("OT"),
        workType,
        priority,
        title,
        description: clean(payload.description, 3000),
        assignedTo: clean(payload.assignedTo, 160),
        dueDate: clean(payload.dueDate, 20),
        reportedAt: clean(payload.reportedAt, 40) || now(),
        createdBy: user.email.toLowerCase(),
      })
      .returning();
    if (
      workType === "corrective" &&
      ["high", "critical"].includes(priority)
    ) {
      await db
        .update(maintenanceAssets)
        .set({ status: priority === "critical" ? "out_of_service" : "attention" })
        .where(eq(maintenanceAssets.id, asset.id));
      await db.insert(notifications).values({
        companyId,
        userEmail: user.email.toLowerCase(),
        title: priority === "critical" ? "Panne critique" : "Panne prioritaire",
        message: `${asset.name} · ${title}`,
        type: "critical",
        entityType: "maintenance_work_order",
        entityId: row.id,
      });
    }
    await db.insert(auditEvents).values({
      entityType: "maintenance_work_order",
      entityId: row.id,
      action: "reported",
      actor: user.email.toLowerCase(),
      metadataJson: JSON.stringify({ companyId, assetId: asset.id, priority }),
    });
    return Response.json({ row }, { status: 201 });
  }

  if (action === "updateWorkOrder") {
    const workOrderId = Number(payload.workOrderId);
    const [current] = workOrderId
      ? await db
          .select()
          .from(maintenanceWorkOrders)
          .where(
            and(
              eq(maintenanceWorkOrders.id, workOrderId),
              eq(maintenanceWorkOrders.companyId, companyId),
            ),
          )
          .limit(1)
      : [];
    if (!current) return error("Ordre de maintenance introuvable", 404);
    const status = oneOf(
      payload.status,
      [
        "reported",
        "acknowledged",
        "planned",
        "in_progress",
        "waiting_parts",
        "completed",
        "cancelled",
      ],
      current.status,
    );
    const timestamp = now();
    const restoredAt =
      payload.restoredAt === undefined
        ? status === "completed"
          ? current.restoredAt || timestamp
          : current.restoredAt
        : clean(payload.restoredAt, 40);
    const completedAt =
      status === "completed"
        ? current.completedAt || timestamp
        : current.completedAt;
    const downtimeMinutes =
      payload.downtimeMinutes === undefined
        ? restoredAt
          ? minutesBetween(current.reportedAt, restoredAt)
          : current.downtimeMinutes
        : integer(payload.downtimeMinutes);
    await db
      .update(maintenanceWorkOrders)
      .set({
        status,
        priority: oneOf(
          payload.priority,
          ["low", "normal", "high", "critical"],
          current.priority,
        ),
        assignedTo:
          payload.assignedTo === undefined
            ? current.assignedTo
            : clean(payload.assignedTo, 160),
        dueDate:
          payload.dueDate === undefined
            ? current.dueDate
            : clean(payload.dueDate, 20),
        acknowledgedAt:
          status === "acknowledged"
            ? current.acknowledgedAt || timestamp
            : current.acknowledgedAt,
        startedAt:
          status === "in_progress"
            ? current.startedAt || timestamp
            : current.startedAt,
        restoredAt,
        completedAt,
        failureMode:
          payload.failureMode === undefined
            ? current.failureMode
            : clean(payload.failureMode, 180),
        rootCause:
          payload.rootCause === undefined
            ? current.rootCause
            : clean(payload.rootCause, 1500),
        resolution:
          payload.resolution === undefined
            ? current.resolution
            : clean(payload.resolution, 2000),
        downtimeMinutes,
        laborMinutes:
          payload.laborMinutes === undefined
            ? current.laborMinutes
            : integer(payload.laborMinutes),
        laborCostXof:
          payload.laborCostXof === undefined
            ? current.laborCostXof
            : integer(payload.laborCostXof),
        externalCostXof:
          payload.externalCostXof === undefined
            ? current.externalCostXof
            : integer(payload.externalCostXof),
      })
      .where(eq(maintenanceWorkOrders.id, current.id));
    if (current.interventionId) {
      const interventionStatus =
        status === "completed"
          ? "completed"
          : status === "cancelled"
            ? "cancelled"
            : ["in_progress", "waiting_parts"].includes(status)
              ? "on_site"
              : clean(payload.assignedTo, 160) || current.assignedTo
                ? "assigned"
                : "planned";
      await db
        .update(interventions)
        .set({
          status: interventionStatus,
          priority: oneOf(
            payload.priority,
            ["low", "normal", "high", "critical"],
            current.priority,
          ),
          technician:
            payload.assignedTo === undefined
              ? current.assignedTo
              : clean(payload.assignedTo, 160),
          report:
            status === "completed"
              ? clean(payload.resolution, 2000) || current.resolution
              : undefined,
        })
        .where(eq(interventions.id, current.interventionId));
    }
    if (status === "completed")
      await db
        .update(maintenanceAssets)
        .set({ status: "operational", lastMaintenance: completedAt })
        .where(eq(maintenanceAssets.id, current.assetId));
    await db.insert(auditEvents).values({
      entityType: "maintenance_work_order",
      entityId: current.id,
      action: `status_${status}`,
      actor: user.email.toLowerCase(),
      metadataJson: JSON.stringify({ downtimeMinutes }),
    });
    return Response.json({ ok: true });
  }

  if (action === "createInventoryItem") {
    const sku = clean(payload.sku, 80).toUpperCase();
    const name = clean(payload.name, 220);
    if (!sku || !name) return error("Référence et désignation obligatoires");
    const [duplicate] = await db
      .select({ id: inventoryItems.id })
      .from(inventoryItems)
      .where(
        and(
          eq(inventoryItems.companyId, companyId),
          eq(inventoryItems.sku, sku),
        ),
      )
      .limit(1);
    if (duplicate)
      return error("Cette référence existe déjà dans ce tenant");
    const [row] = await db
      .insert(inventoryItems)
      .values({
        companyId,
        sku,
        name,
        category: clean(payload.category, 100) || "Pièce de rechange",
        quantity: integer(payload.quantity),
        minimumStock: integer(payload.minimumStock),
        unit: clean(payload.unit, 30) || "unité",
        location: clean(payload.location, 160),
        unitCostXof: integer(payload.unitCostXof),
      })
      .returning();
    return Response.json({ row }, { status: 201 });
  }

  if (action === "addSparePart") {
    if (!asset) return error("Équipement introuvable", 404);
    const inventoryItemId = Number(payload.inventoryItemId);
    const [item] = inventoryItemId
      ? await db
          .select()
          .from(inventoryItems)
          .where(
            and(
              eq(inventoryItems.id, inventoryItemId),
              eq(inventoryItems.companyId, companyId),
            ),
          )
          .limit(1)
      : [];
    if (!item) return error("Pièce hors du tenant", 403);
    const [existing] = await db
      .select()
      .from(assetSpareParts)
      .where(
        and(
          eq(assetSpareParts.assetId, asset.id),
          eq(assetSpareParts.inventoryItemId, inventoryItemId),
        ),
      )
      .limit(1);
    const values = {
      recommendedQuantity: Math.max(1, integer(payload.recommendedQuantity)),
      criticality: oneOf(
        payload.criticality,
        ["low", "medium", "high", "critical"],
        "medium",
      ),
    };
    if (existing)
      await db
        .update(assetSpareParts)
        .set(values)
        .where(eq(assetSpareParts.id, existing.id));
    else
      await db.insert(assetSpareParts).values({
        assetId: asset.id,
        inventoryItemId,
        ...values,
      });
    return Response.json({ ok: true });
  }

  if (action === "moveStock") {
    const inventoryItemId = Number(payload.inventoryItemId);
    const quantity = Math.max(1, integer(payload.quantity));
    const movementType = oneOf(
      payload.movementType,
      ["in", "out", "reserve", "release"],
      "out",
    );
    const [item] = inventoryItemId
      ? await db
          .select()
          .from(inventoryItems)
          .where(
            and(
              eq(inventoryItems.id, inventoryItemId),
              eq(inventoryItems.companyId, companyId),
            ),
          )
          .limit(1)
      : [];
    if (!item) return error("Article introuvable", 404);
    const workOrderId = Number(payload.workOrderId) || null;
    if (workOrderId) {
      const [workOrder] = await db
        .select({ id: maintenanceWorkOrders.id })
        .from(maintenanceWorkOrders)
        .where(
          and(
            eq(maintenanceWorkOrders.id, workOrderId),
            eq(maintenanceWorkOrders.companyId, companyId),
          ),
        )
        .limit(1);
      if (!workOrder) return error("Ordre de maintenance hors du tenant", 403);
    }
    const [linkedPart] = workOrderId
      ? await db
          .select()
          .from(maintenanceWorkOrderParts)
          .where(
            and(
              eq(maintenanceWorkOrderParts.workOrderId, workOrderId),
              eq(maintenanceWorkOrderParts.inventoryItemId, item.id),
            ),
          )
          .limit(1)
      : [];
    const reservedForOrder = linkedPart
      ? Math.max(0, linkedPart.quantityPlanned - linkedPart.quantityUsed)
      : 0;
    const availableUnreserved = item.quantity - item.reservedQuantity;
    const availableForOutput =
      availableUnreserved + Math.min(item.reservedQuantity, reservedForOrder);
    if (movementType === "out" && availableForOutput < quantity)
      return error("Stock disponible insuffisant");
    if (
      movementType === "reserve" &&
      availableUnreserved < quantity
    )
      return error("Stock non réservé insuffisant");
    if (
      movementType === "release" &&
      (workOrderId
        ? reservedForOrder < quantity
        : item.reservedQuantity < quantity)
    )
      return error("Quantité réservée insuffisante");
    const nextQuantity =
      movementType === "in"
        ? item.quantity + quantity
        : movementType === "out"
          ? item.quantity - quantity
          : item.quantity;
    const nextReserved =
      movementType === "reserve"
        ? item.reservedQuantity + quantity
      : movementType === "release"
          ? item.reservedQuantity - quantity
          : movementType === "out" && workOrderId
            ? Math.max(
                0,
                item.reservedQuantity - Math.min(quantity, reservedForOrder),
              )
            : item.reservedQuantity;
    await db
      .update(inventoryItems)
      .set({ quantity: nextQuantity, reservedQuantity: nextReserved })
      .where(eq(inventoryItems.id, item.id));
    const unitCostXof = integer(payload.unitCostXof) || item.unitCostXof;
    const [movement] = await db
      .insert(inventoryMovements)
      .values({
        companyId,
        inventoryItemId: item.id,
        workOrderId,
        movementType,
        quantity,
        unitCostXof,
        reference: clean(payload.reference, 120),
        note: clean(payload.note, 500),
        occurredAt: now(),
        actor: user.email.toLowerCase(),
      })
      .returning();
    if (workOrderId && ["reserve", "release"].includes(movementType)) {
      const quantityPlanned =
        movementType === "reserve"
          ? (linkedPart?.quantityPlanned || 0) + quantity
          : Math.max(0, (linkedPart?.quantityPlanned || 0) - quantity);
      if (linkedPart)
        await db
          .update(maintenanceWorkOrderParts)
          .set({ quantityPlanned })
          .where(eq(maintenanceWorkOrderParts.id, linkedPart.id));
      else
        await db.insert(maintenanceWorkOrderParts).values({
          workOrderId,
          inventoryItemId: item.id,
          quantityPlanned,
          unitCostXof,
        });
    }
    if (workOrderId && movementType === "out") {
      if (linkedPart)
        await db
          .update(maintenanceWorkOrderParts)
          .set({
            quantityUsed: linkedPart.quantityUsed + quantity,
            unitCostXof,
          })
          .where(eq(maintenanceWorkOrderParts.id, linkedPart.id));
      else
        await db.insert(maintenanceWorkOrderParts).values({
          workOrderId,
          inventoryItemId: item.id,
          quantityUsed: quantity,
          unitCostXof,
        });
      const parts = await db
        .select()
        .from(maintenanceWorkOrderParts)
        .where(eq(maintenanceWorkOrderParts.workOrderId, workOrderId));
      await db
        .update(maintenanceWorkOrders)
        .set({
          partsCostXof: parts.reduce(
            (sum, row) => sum + row.quantityUsed * row.unitCostXof,
            0,
          ),
        })
        .where(eq(maintenanceWorkOrders.id, workOrderId));
    }
    return Response.json({ movement }, { status: 201 });
  }

  if (action === "createSupplier") {
    const name = clean(payload.name, 220);
    if (!name) return error("Le nom du fournisseur est obligatoire");
    const [row] = await db
      .insert(suppliers)
      .values({
        companyId,
        name,
        contactName: clean(payload.contactName, 160),
        email: clean(payload.email, 180),
        phone: clean(payload.phone, 60),
      })
      .returning();
    return Response.json({ row }, { status: 201 });
  }

  if (action === "createPurchaseRequest") {
    const supplierId = Number(payload.supplierId);
    const inventoryItemId = Number(payload.inventoryItemId);
    const [supplier] = supplierId
      ? await db
          .select()
          .from(suppliers)
          .where(
            and(
              eq(suppliers.id, supplierId),
              eq(suppliers.companyId, companyId),
            ),
          )
          .limit(1)
      : [];
    const [item] = inventoryItemId
      ? await db
          .select()
          .from(inventoryItems)
          .where(
            and(
              eq(inventoryItems.id, inventoryItemId),
              eq(inventoryItems.companyId, companyId),
            ),
          )
          .limit(1)
      : [];
    if (!supplier || !item)
      return error("Fournisseur ou article hors du tenant", 403);
    const requestedQuantity = Math.max(1, integer(payload.requestedQuantity));
    const unitCostXof = integer(payload.unitCostXof) || item.unitCostXof;
    const [row] = await db
      .insert(purchaseOrders)
      .values({
        companyId,
        supplierId,
        inventoryItemId,
        number: reference("ACH"),
        title: `Réapprovisionnement · ${item.name}`,
        status: "ordered",
        requestedQuantity,
        totalXof: requestedQuantity * unitCostXof,
        expectedDate: clean(payload.expectedDate, 20),
        reorderSource: clean(payload.reorderSource, 60) || "gmao",
      })
      .returning();
    return Response.json({ row }, { status: 201 });
  }

  if (action === "receivePurchase") {
    const purchaseOrderId = Number(payload.purchaseOrderId);
    const [order] = purchaseOrderId
      ? await db
          .select()
          .from(purchaseOrders)
          .where(
            and(
              eq(purchaseOrders.id, purchaseOrderId),
              eq(purchaseOrders.companyId, companyId),
            ),
          )
          .limit(1)
      : [];
    if (!order?.inventoryItemId)
      return error("Commande GMAO introuvable", 404);
    const remaining = Math.max(
      0,
      order.requestedQuantity - order.receivedQuantity,
    );
    const quantity = Math.min(
      remaining,
      Math.max(1, integer(payload.quantity)),
    );
    if (!quantity) return error("Cette commande est déjà entièrement reçue");
    const [item] = await db
      .select()
      .from(inventoryItems)
      .where(
        and(
          eq(inventoryItems.id, order.inventoryItemId),
          eq(inventoryItems.companyId, companyId),
        ),
      )
      .limit(1);
    if (!item) return error("Article introuvable", 404);
    const receivedQuantity = order.receivedQuantity + quantity;
    await db
      .update(purchaseOrders)
      .set({
        receivedQuantity,
        status:
          receivedQuantity >= order.requestedQuantity
            ? "received"
            : "partially_received",
      })
      .where(eq(purchaseOrders.id, order.id));
    await db
      .update(inventoryItems)
      .set({ quantity: item.quantity + quantity })
      .where(eq(inventoryItems.id, item.id));
    await db.insert(inventoryMovements).values({
      companyId,
      inventoryItemId: item.id,
      purchaseOrderId: order.id,
      movementType: "in",
      quantity,
      unitCostXof:
        order.requestedQuantity > 0
          ? Math.round(order.totalXof / order.requestedQuantity)
          : item.unitCostXof,
      reference: order.number,
      note: "Réception fournisseur",
      occurredAt: now(),
      actor: user.email.toLowerCase(),
    });
    return Response.json({ ok: true, receivedQuantity });
  }

  if (action === "addProductionReading") {
    if (!asset) return error("Équipement introuvable", 404);
    const plannedMinutes = integer(payload.plannedMinutes);
    const totalUnits = integer(payload.totalUnits);
    if (!plannedMinutes || !totalUnits)
      return error("Temps requis et production totale obligatoires");
    const [row] = await db
      .insert(productionReadings)
      .values({
        companyId,
        assetId: asset.id,
        periodStart: clean(payload.periodStart, 40),
        periodEnd: clean(payload.periodEnd, 40),
        plannedMinutes,
        downtimeMinutes: Math.min(
          plannedMinutes,
          integer(payload.downtimeMinutes),
        ),
        totalUnits,
        goodUnits: Math.min(totalUnits, integer(payload.goodUnits)),
        idealCycleSeconds: integer(payload.idealCycleSeconds),
        createdBy: user.email.toLowerCase(),
      })
      .returning();
    return Response.json({ row }, { status: 201 });
  }

  if (action === "createIotDevice") {
    if (!asset) return error("Équipement introuvable", 404);
    const name = clean(payload.name, 180);
    const metric = clean(payload.metric, 80);
    if (!name || !metric) return error("Nom et mesure obligatoires");
    const token = crypto.randomUUID().replaceAll("-", "");
    const [row] = await db
      .insert(iotDevices)
      .values({
        companyId,
        assetId: asset.id,
        code: clean(payload.code, 80) || reference("IOT"),
        name,
        deviceType: clean(payload.deviceType, 80) || "sensor",
        metric,
        unit: clean(payload.unit, 30),
        thresholdMin: clean(payload.thresholdMin, 50),
        thresholdMax: clean(payload.thresholdMax, 50),
        secretHash: await sha256(token),
      })
      .returning();
    const device = { ...row } as Partial<typeof row>;
    delete device.secretHash;
    return Response.json({ device, token }, { status: 201 });
  }

  if (action === "recordSensorReading") {
    const deviceId = Number(payload.deviceId);
    const [device] = deviceId
      ? await db
          .select()
          .from(iotDevices)
          .where(
            and(
              eq(iotDevices.id, deviceId),
              eq(iotDevices.companyId, companyId),
            ),
          )
          .limit(1)
      : [];
    if (!device) return error("Capteur introuvable", 404);
    const value = clean(payload.value, 60);
    if (!value || !Number.isFinite(Number(value)))
      return error("Valeur de mesure invalide");
    const capturedAt = clean(payload.capturedAt, 40) || now();
    const [row] = await db
      .insert(iotReadings)
      .values({
        deviceId: device.id,
        assetId: device.assetId,
        metric: device.metric,
        value,
        unit: device.unit,
        source: "manual",
        capturedAt,
      })
      .returning();
    await db
      .update(iotDevices)
      .set({ lastSeenAt: capturedAt, status: "active" })
      .where(eq(iotDevices.id, device.id));
    return Response.json({ row }, { status: 201 });
  }

  return error("Action GMAO inconnue", 404);
}
