import { readSheet } from "read-excel-file/universal";

export type ImportRow = {
  line: number;
  name: string;
  uniqueCode: string;
  internalCode: string;
  assetType: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  location: string;
  capacity: string;
  unit: string;
  operation: string;
  frequencyLabel: string;
  supplier: string;
  observations: string;
  status: string;
  regulatoryRequired: boolean;
  reminderDaysBefore: number;
  triggerType: string;
  intervalValue: number;
  intervalUnit: string;
  lastMaintenance: string;
  nextMaintenance: string;
  secondaryPlan: null | {
    name: string;
    triggerType: string;
    intervalValue: number;
    intervalUnit: string;
  };
  sourceValues: Record<string, string>;
};

export type ParsedImport = {
  filename: string;
  format: "csv" | "xlsx";
  sheetName: string;
  headerLine: number;
  headers: string[];
  rows: ImportRow[];
  ignoredRows: number;
  sites: string[];
  warnings: string[];
};

const monthKeys = [
  "janv",
  "fev",
  "mar",
  "avr",
  "mai",
  "jun",
  "jul",
  "aou",
  "sep",
  "oct",
  "nov",
  "dec",
] as const;

const knownHeaders = new Set([
  "name",
  "nom",
  "designation",
  "description",
  "equipement",
  "assetname",
  "code",
  "codeinterne",
  "uniquecode",
  "idunique",
  "identifiant",
  "serialnumber",
  "numerodeserie",
  "ndeserie",
  "serie",
  "numserie",
  "capacite",
  "unitedemesure",
  "site",
  "localisation",
  "location",
  "emplacement",
  "zone",
  "teste",
  "test",
  "controle",
  "operation",
  "typeentretien",
  "delaidessai",
  "periodicite",
  "periodicitemois",
  "frequence",
  "intervalle",
  "fournisseur",
  "supplier",
  "prestataire",
  "observations",
  "observation",
  "commentaire",
  "status",
  "statut",
  "etat",
  "prochaincontrole",
  "prochaineecheance",
  "prochainemaintenance",
  "dernierentretien",
  "dernieremaintenance",
  "alertejours",
  "reglementaire",
  "soumiscontrole",
]);

export function normalizeKey(value: unknown) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function text(value: unknown) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? "").trim();
}

export function parseCsv(textValue: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  const text = textValue.replace(/^\uFEFF/, "");
  const firstLogicalLine = text.split(/\r?\n/, 1)[0] || "";
  const separator =
    (firstLogicalLine.match(/;/g) || []).length >
    (firstLogicalLine.match(/,/g) || []).length
      ? ";"
      : ",";
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"' && quoted && text[index + 1] === '"') {
      value += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === separator && !quoted) {
      row.push(value.trim());
      value = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(value.trim());
      rows.push(row);
      row = [];
      value = "";
    } else {
      value += char;
    }
  }
  row.push(value.trim());
  if (row.some(Boolean)) rows.push(row);
  while (rows.length && !rows.at(-1)?.some(Boolean)) rows.pop();
  return rows;
}

async function spreadsheetRows(file: File) {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".xlsx")) {
    const data = await readSheet(await file.arrayBuffer());
    return {
      format: "xlsx" as const,
      sheetName: "Première feuille",
      rows: data.map((row) => row.slice(0, 200).map((cell) => text(cell))),
    };
  }
  if (!lower.endsWith(".csv") && !["text/csv", "application/csv"].includes(file.type))
    throw new Error("Format non pris en charge. Utilisez un fichier CSV ou Excel .xlsx.");
  return {
    format: "csv" as const,
    sheetName: "Données CSV",
    rows: parseCsv(await file.text()).map((row) => row.slice(0, 200)),
  };
}

function pick(values: Record<string, string>, aliases: string[]) {
  for (const alias of aliases) {
    const value = values[alias];
    if (value !== undefined && value !== "") return value;
  }
  return "";
}

function code(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

function booleanValue(value: string) {
  return ["1", "true", "yes", "oui", "obligatoire"].includes(
    normalizeKey(value),
  );
}

function statusValue(value: string, wholeRow: string) {
  const normalized = normalizeKey(value);
  const normalizedRow = normalizeKey(wholeRow);
  if (["maintenance", "enmaintenance"].includes(normalized)) return "maintenance";
  if (
    ["attention", "asurveiller", "partiellementconforme"].includes(normalized)
  )
    return "attention";
  if (
    ["outofservice", "horsservice", "inactif"].includes(normalized) ||
    /foradeservi|nefonctionnepas/.test(normalizedRow)
  )
    return "out_of_service";
  if (/arecharger|sansgoupille|goupilleenlev/.test(normalizedRow))
    return "attention";
  return "operational";
}

function frequency(value: string, operation: string) {
  const normalized = normalizeKey(value);
  const explicitMonths = Number(value);
  let triggerType = "condition";
  let intervalValue = 0;
  let intervalUnit = "au besoin";
  if (Number.isFinite(explicitMonths) && explicitMonths > 0) {
    triggerType = "time";
    intervalValue = Math.min(120, Math.round(explicitMonths));
    intervalUnit = "months";
  } else if (/semestr|6mois/.test(normalized)) {
    triggerType = "time";
    intervalValue = 6;
    intervalUnit = "months";
  } else if (/annuel|annuelle|12mois/.test(normalized)) {
    triggerType = "time";
    intervalValue = 12;
    intervalUnit = "months";
  } else if (/trimestr|3mois/.test(normalized)) {
    triggerType = "time";
    intervalValue = 3;
    intervalUnit = "months";
  } else if (/mensuel|1mois/.test(normalized)) {
    triggerType = "time";
    intervalValue = 1;
    intervalUnit = "months";
  } else {
    const hours = value.replace(/\s/g, "").match(/(\d+)h/i);
    if (hours) {
      triggerType = "runtime";
      intervalValue = Math.min(1_000_000, Number(hours[1]));
      intervalUnit = "heures";
    }
  }
  const years = operation.match(/(\d+)\s*ans?/i);
  return {
    triggerType,
    intervalValue,
    intervalUnit,
    secondaryPlan: years
      ? {
          name: `Vérification périodique · ${years[1]} ans`,
          triggerType: "time",
          intervalValue: Math.min(120, Number(years[1]) * 12),
          intervalUnit: "months",
        }
      : null,
  };
}

function monthMarker(value: string) {
  const normalized = normalizeKey(value);
  if (value.includes("\u0081") || /prevu|planned/.test(normalized))
    return "planned";
  if (value.includes("\u0098") || /realise|completed/.test(normalized))
    return "completed";
  return "";
}

function monthEnd(year: number, month: number) {
  const day = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function addMonths(isoDate: string, months: number) {
  const date = new Date(`${isoDate.slice(0, 10)}T12:00:00.000Z`);
  if (!Number.isFinite(date.getTime())) return "";
  const originalDay = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
  date.setUTCDate(Math.min(originalDay, lastDay));
  return date.toISOString().slice(0, 10);
}

function validDate(value: string) {
  const match = value.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (!match) return "";
  const iso = `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
  return Number.isFinite(new Date(`${iso}T00:00:00Z`).getTime()) ? iso : "";
}

function inferType(name: string) {
  const normalized = normalizeKey(name);
  if (normalized.includes("pont")) return "PONT-ELEVATEUR";
  if (normalized.includes("extincteur")) return "EXTINCTEUR";
  if (normalized.includes("compresseur") || normalized.includes("reservoir"))
    return "COMPRESSEUR";
  if (normalized.includes("groupeelectrogene")) return "GROUPE-ELECTROGENE";
  if (
    /micrometre|multimetre|miultimetre|pachimetre|cledynam/.test(normalized)
  )
    return "INSTRUMENT-MESURE";
  if (normalized.includes("pistoletair")) return "OUTILLAGE-PNEUMATIQUE";
  if (/filtre.*eaux|karcher/.test(normalized)) return "EQUIPEMENT-LAVAGE";
  if (normalized.includes("incend")) return "SYSTEME-INCENDIE";
  return "EQUIPEMENT-ATELIER";
}

function headerScore(row: string[]) {
  return row.reduce((score, cell) => {
    const key = normalizeKey(cell);
    return score + (knownHeaders.has(key) ? 1 : 0);
  }, 0);
}

export async function parseImportFile(file: File): Promise<ParsedImport> {
  const parsed = await spreadsheetRows(file);
  if (!parsed.rows.length) throw new Error("Le fichier ne contient aucune donnée.");
  const candidates = parsed.rows.slice(0, 30).map((row, index) => ({
    index,
    score: headerScore(row),
  }));
  const header = candidates.sort(
    (left, right) => right.score - left.score || left.index - right.index,
  )[0];
  if (!header || header.score < 2)
    throw new Error(
      "Aucune ligne d’en-tête exploitable. Ajoutez au minimum une désignation et un code, un site ou une périodicité.",
    );
  const rawHeaders = parsed.rows[header.index].map(text);
  const yearText = parsed.rows
    .slice(Math.max(0, header.index - 2), header.index + 2)
    .flat()
    .join(" ");
  const scheduleYear =
    Number(yearText.match(/\b20\d{2}\b/)?.[0]) || new Date().getUTCFullYear();
  const subheader = parsed.rows[header.index + 1] || [];
  const hasMonthSubheader = subheader.some((cell) =>
    monthKeys.includes(normalizeKey(cell).slice(0, 4) as (typeof monthKeys)[number]),
  );
  const headers = rawHeaders.map((cell, index) => {
    const base = normalizeKey(cell);
    if (hasMonthSubheader) {
      const month = normalizeKey(subheader[index]).slice(0, 4);
      if (monthKeys.includes(month as (typeof monthKeys)[number])) return month;
    }
    if (base) return base;
    return `colonne${index + 1}`;
  });
  const start = header.index + (hasMonthSubheader ? 2 : 1);
  const isMaintenanceRegister =
    hasMonthSubheader &&
    headers.includes("teste") &&
    headers.includes("delaidessai");
  let ignoredRows = 0;
  const provisional: ImportRow[] = [];
  for (let index = start; index < parsed.rows.length; index += 1) {
    const source = parsed.rows[index];
    const values = Object.fromEntries(
      headers.map((headerName, cellIndex) => [headerName, text(source[cellIndex])]),
    );
    const name = pick(values, [
      "name",
      "nom",
      "designation",
      "description",
      "equipement",
      "assetname",
    ]);
    if (/^legende/i.test(normalizeKey(name))) break;
    if (!name || /^nettoyagedesequipements/i.test(normalizeKey(name))) {
      ignoredRows += 1;
      continue;
    }
    const operation = pick(values, [
      "teste",
      "test",
      "controle",
      "operation",
      "typeentretien",
    ]);
    const frequencyLabel = pick(values, [
      "delaidessai",
      "periodicite",
      "periodicitemois",
      "frequence",
      "intervalle",
    ]);
    const plan = frequency(frequencyLabel, operation);
    const plannedMonths = monthKeys
      .map((key, monthIndex) => ({
        month: monthIndex + 1,
        marker: monthMarker(values[key] || ""),
      }))
      .filter((entry) => entry.marker === "planned")
      .map((entry) => entry.month);
    const completedMonths = monthKeys
      .map((key, monthIndex) => ({
        month: monthIndex + 1,
        marker: monthMarker(values[key] || ""),
      }))
      .filter((entry) => entry.marker === "completed")
      .map((entry) => entry.month);
    const lastMaintenance =
      validDate(
        pick(values, [
          "dernierentretien",
          "dernieremaintenance",
          "derniercontrole",
        ]),
      ) ||
      (completedMonths.length
        ? monthEnd(scheduleYear, completedMonths.at(-1) || 1)
        : "");
    const explicitNext = validDate(
      pick(values, [
        "prochaincontrole",
        "prochaineecheance",
        "prochainemaintenance",
      ]),
    );
    const nextMaintenance =
      explicitNext ||
      (plannedMonths.length ? monthEnd(scheduleYear, plannedMonths[0]) : "") ||
      (lastMaintenance && plan.triggerType === "time"
        ? addMonths(lastMaintenance, plan.intervalValue)
        : "");
    const internalCode = pick(values, [
      "code",
      "codeinterne",
      "uniquecode",
      "idunique",
      "identifiant",
    ]);
    const serialNumber = pick(values, [
      "serialnumber",
      "numerodeserie",
      "ndeserie",
      "serie",
      "numserie",
    ]);
    const location = pick(values, [
      "site",
      "localisation",
      "location",
      "emplacement",
      "zone",
    ]);
    const observations = pick(values, [
      "observations",
      "observation",
      "commentaire",
      "notes",
    ]);
    const allText = source.map(text).join(" ");
    provisional.push({
      line: index + 1,
      name: name.slice(0, 220),
      uniqueCode: code(internalCode),
      internalCode,
      assetType: pick(values, ["type", "typedactif"]) || inferType(name),
      manufacturer: pick(values, ["manufacturer", "fabricant", "marque"]),
      model: pick(values, ["model", "modele"]),
      serialNumber,
      location,
      capacity: pick(values, ["capacite", "capacity"]),
      unit: pick(values, ["unitedemesure", "unite", "unit"]),
      operation: operation || "Entretien",
      frequencyLabel: frequencyLabel || "À programmer",
      supplier: pick(values, ["fournisseur", "supplier", "prestataire"]),
      observations,
      status: statusValue(pick(values, ["status", "statut", "etat"]), allText),
      regulatoryRequired: booleanValue(
        pick(values, ["reglementaire", "soumiscontrole"]),
      ),
      reminderDaysBefore: Math.min(
        180,
        Math.max(1, Number(pick(values, ["alertejours"])) || 30),
      ),
      triggerType: plan.triggerType,
      intervalValue: plan.intervalValue,
      intervalUnit: plan.intervalUnit,
      lastMaintenance,
      nextMaintenance,
      secondaryPlan: plan.secondaryPlan,
      sourceValues: values,
    });
  }
  if (!provisional.length)
    throw new Error("Aucun équipement exploitable n’a été détecté.");
  const codeCounts = new Map<string, number>();
  const rows = provisional.map((row) => {
    const fallbackName =
      code(row.name).slice(0, 24).replace(/-+$/g, "") || "EQUIPEMENT";
    const fallback = `AST-${scheduleYear}-${fallbackName}-${row.line}`;
    const normalizedName = normalizeKey(row.name);
    let base = row.uniqueCode || fallback;
    if (isMaintenanceRegister && normalizedName.includes("extincteur"))
      base = `EXT-${row.uniqueCode || row.line}`;
    else if (isMaintenanceRegister && normalizedName.startsWith("aspirateur"))
      base = `ASP-${row.uniqueCode || "SN"}-${row.line}`;
    else if (
      isMaintenanceRegister &&
      (normalizedName.includes("compresseur") ||
        normalizedName.includes("reservoir")) &&
      row.uniqueCode === "R-R"
    )
      base = "COMP-R-R";
    const count = (codeCounts.get(base) || 0) + 1;
    codeCounts.set(base, count);
    return {
      ...row,
      uniqueCode: count === 1 ? base : `${base}-${row.line}`,
    };
  });
  const missingDates = rows.filter(
    (row) => row.triggerType === "time" && !row.nextMaintenance,
  ).length;
  return {
    filename: file.name,
    format: parsed.format,
    sheetName: parsed.sheetName,
    headerLine: header.index + 1,
    headers: rawHeaders
      .map((value, index) => value || (hasMonthSubheader ? text(subheader[index]) : ""))
      .filter(Boolean)
      .slice(0, 30),
    rows,
    ignoredRows,
    sites: [...new Set(rows.map((row) => row.location).filter(Boolean))].sort(),
    warnings: [
      ...(rows.some((row) => !row.internalCode)
        ? ["Les codes manquants seront générés automatiquement et resteront stables pour ce fichier."]
        : []),
      ...(missingDates
        ? [`${missingDates} plan(s) périodique(s) n’ont pas de prochaine date et seront marqués « à programmer ».`]
        : []),
    ],
  };
}
