import {
  type DamageType,
  type ElementType,
  type RuleTableEntry
} from "./constants";

export interface DamageReductionConfig {
  geral?: number;
  porTipo?: Partial<Record<DamageType, number>>;
  excecaoTipos?: DamageType[];
  excecaoElementos?: ElementType[];
  imunidadesTipos?: DamageType[];
  imunidadesElementos?: ElementType[];
  resistenciasTipos?: DamageType[];
  resistenciasElementos?: ElementType[];
  imuneArmasDeFogo?: boolean;
}

export interface ResourceSnapshot {
  value: number;
  max: number;
  temp: number;
  nonLethal?: number;
}

export interface DamageApplicationInput {
  amount: number;
  damageType: DamageType;
  element?: ElementType;
  isLoss?: boolean; // Perda de Vida/Determinação ignores RD & PA
  isFirearm?: boolean;
  isPungente?: boolean;
  isNonLethal?: boolean;
  useArmorPoint?: boolean;
  availablePA?: number;
  rd?: DamageReductionConfig;
  immuneDamageTypes?: readonly DamageType[];
  immuneElements?: readonly ElementType[];
  resistantDamageTypes?: readonly DamageType[];
  resistantElements?: readonly ElementType[];
  targetResource: ResourceSnapshot;
  isAlquebrado?: boolean;
  hasTept?: boolean;
  isAmeaca?: boolean;
  lesaoCount?: number;
  traumaCount?: number;
}

export interface DamageApplicationResult {
  resourceKey: "pv" | "pd";
  incomingAmount: number;
  extraPenalty: number; // +1 from Alquebrado or TEPT
  rdApplied: number;
  rdBypassedBy: string | null;
  paSpent: number;
  paReduction: number;
  immune: boolean;
  resistant: boolean;
  finalDamage: number;
  tempAbsorbed: number;
  valueDamage: number;
  newValue: number;
  newTemp: number;
  newNonLethal: number;
  excessDamage: number;
  needsLesaoTest: boolean;
  lesaoDT: number;
  nonLethalLesaoBonus: boolean;
  needsTraumaTest: boolean;
  traumaDT: number;
  phaseDepleted: boolean;
  breakdown: string[];
}

export function calculateDamageApplication(input: DamageApplicationInput): DamageApplicationResult {
  const isEmotional = input.damageType === "emocional";
  const resourceKey: "pv" | "pd" = isEmotional ? "pd" : "pv";
  const element: ElementType = input.element ?? "mundano";
  const rd = input.rd ?? {};
  const breakdown: string[] = [];

  let working = Math.max(0, Math.floor(input.amount));
  const incomingAmount = working;
  breakdown.push(`Base: ${working}`);

  // Immunities (damage type, paranormal element, firearms) — bypassed by Perda direta
  const makeImmuneResult = (reason: string): DamageApplicationResult => {
    breakdown.push(reason);
    return {
      resourceKey,
      incomingAmount,
      extraPenalty: 0,
      rdApplied: incomingAmount,
      rdBypassedBy: null,
      paSpent: 0,
      paReduction: 0,
      immune: true,
      resistant: false,
      finalDamage: 0,
      tempAbsorbed: 0,
      valueDamage: 0,
      newValue: input.targetResource.value,
      newTemp: input.targetResource.temp,
      newNonLethal: input.targetResource.nonLethal ?? 0,
      excessDamage: 0,
      needsLesaoTest: false,
      lesaoDT: 7 + 3 * (input.lesaoCount ?? 0),
      nonLethalLesaoBonus: false,
      needsTraumaTest: false,
      traumaDT: 7 + 3 * (input.traumaCount ?? 0),
      phaseDepleted: false,
      breakdown
    };
  };

  const immuneDamageSet = new Set<DamageType>([
    ...(rd.imunidadesTipos ?? []),
    ...(input.immuneDamageTypes ?? [])
  ]);
  const immuneElementSet = new Set<ElementType>([
    ...(rd.imunidadesElementos ?? []),
    ...(input.immuneElements ?? [])
  ]);
  const resistantDamageSet = new Set<DamageType>([
    ...(rd.resistenciasTipos ?? []),
    ...(input.resistantDamageTypes ?? [])
  ]);
  const resistantElementSet = new Set<ElementType>([
    ...(rd.resistenciasElementos ?? []),
    ...(input.resistantElements ?? [])
  ]);

  if (!input.isLoss) {
    if (immuneDamageSet.has(input.damageType)) {
      return makeImmuneResult(`Imune a ${input.damageType}`);
    }
    if (element !== "mundano" && immuneElementSet.has(element)) {
      return makeImmuneResult(`Imune a ${element}`);
    }
    if (!isEmotional && input.isFirearm && rd.imuneArmasDeFogo) {
      return makeImmuneResult("Imune a armas de fogo");
    }
  }

  // Extra penalty for TEPT on non-loss emotional damage (applied before RD)
  let extraPenalty = 0;
  if (isEmotional && !input.isLoss && input.hasTept && working > 0) {
    extraPenalty += 1;
    working += 1;
    breakdown.push("TEPT: +1 emocional");
  }

  // RD calculation (bypassed by Perda de Vida/Determinação)
  let rdApplied = 0;
  let rdBypassedBy: string | null = null;

  if (input.isLoss) {
    rdBypassedBy = "Perda direta (ignora RD/PA)";
    breakdown.push("Perda direta: ignora RD e PA");
  } else {
    const excTipos = rd.excecaoTipos ?? [];
    const excElementos = rd.excecaoElementos ?? [];

    if (excTipos.includes(input.damageType)) {
      rdBypassedBy = `Exceção (${input.damageType})`;
      breakdown.push(`RD ignorada (${input.damageType})`);
    } else if (element !== "mundano" && excElementos.includes(element)) {
      rdBypassedBy = `Exceção (${element})`;
      breakdown.push(`RD ignorada (${element})`);
    } else {
      const baseRd = (rd.geral ?? 0) + (rd.porTipo?.[input.damageType] ?? 0);
      if (baseRd > 0) {
        const effectiveRd = input.isPungente ? Math.max(0, baseRd - 5) : baseRd;
        rdApplied = Math.min(working, effectiveRd);
        working -= rdApplied;
        breakdown.push(
          input.isPungente
            ? `RD ${baseRd} (-5 Pungente = ${effectiveRd}) -> -${rdApplied}`
            : `RD -${rdApplied}`
        );
      }
    }
  }

  // Alquebrado: whenever you LOSE PD (after RD), lose +1 PD (p. 61)
  if (isEmotional && input.isAlquebrado && working > 0) {
    extraPenalty += 1;
    working += 1;
    breakdown.push("Alquebrado: +1 PD");
  }

  // Resistances (D&D 5e style: half damage, rounded down) — bypassed by Perda direta
  let resistant = false;
  if (
    !input.isLoss &&
    (resistantDamageSet.has(input.damageType) ||
      (element !== "mundano" && resistantElementSet.has(element)))
  ) {
    resistant = true;
    const beforeRes = working;
    working = Math.floor(working / 2);
    breakdown.push(`Resistência (½): ${beforeRes} → ${working}`);
  }

  // Armor Point (Playtest Gamma p. 85: spend 1 PA max to reduce damage by 10)
  let paSpent = 0;
  let paReduction = 0;
  if (!input.isLoss && !isEmotional && input.useArmorPoint && (input.availablePA ?? 0) > 0 && working > 0) {
    paSpent = 1;
    paReduction = Math.min(working, 10);
    working -= paReduction;
    breakdown.push(`1 PA: -${paReduction}`);
  }

  const finalDamage = working;

  // Apply to temp first, then value
  const oldTemp = Math.max(0, input.targetResource.temp);
  const oldValue = Math.max(0, input.targetResource.value);
  const oldNonLethal = Math.max(0, input.targetResource.nonLethal ?? 0);

  const tempAbsorbed = Math.min(oldTemp, finalDamage);
  const newTemp = oldTemp - tempAbsorbed;
  const remaining = finalDamage - tempAbsorbed;

  const valueDamage = Math.min(oldValue, remaining);
  const excessDamage = Math.max(0, remaining - oldValue);
  const newValue = Math.max(0, oldValue - remaining);

  let newNonLethal = oldNonLethal;
  if (!isEmotional && input.isNonLethal && valueDamage > 0) {
    newNonLethal += valueDamage;
  }

  const phaseDepleted = Boolean(input.isAmeaca && !isEmotional && oldValue > 0 && newValue === 0);

  // Trigger Lesão / Trauma tests (Playtest Gamma p. 58 & 60)
  // Characters reduced to 0 (or losing PV/PD after Temp absorption while at 0) must test!
  const needsLesaoTest = Boolean(!input.isAmeaca && !isEmotional && remaining > 0 && newValue === 0);
  const needsTraumaTest = Boolean(!input.isAmeaca && isEmotional && remaining > 0 && newValue === 0);

  const lesaoDT = 7 + 3 * (input.lesaoCount ?? 0);
  const traumaDT = 7 + 3 * (input.traumaCount ?? 0);
  const nonLethalLesaoBonus = Boolean(needsLesaoTest && newNonLethal > 0);

  return {
    resourceKey,
    incomingAmount,
    extraPenalty,
    rdApplied,
    rdBypassedBy,
    paSpent,
    paReduction,
    immune: false,
    resistant,
    finalDamage,
    tempAbsorbed,
    valueDamage,
    newValue,
    newTemp,
    newNonLethal,
    excessDamage,
    needsLesaoTest,
    lesaoDT,
    nonLethalLesaoBonus,
    needsTraumaTest,
    traumaDT,
    phaseDepleted,
    breakdown
  };
}

export interface EncumbranceItem {
  type: string;
  espacos?: number;
  quantidade?: number;
  equipado?: boolean;
  vestido?: boolean;
  empunhadura?: "uma-mao" | "duas-maos";
  cosmetico?: boolean;
}

export interface EncumbranceSummary {
  usedSpaces: number;
  normalLimit: number;
  maxLimit: number;
  isOverloaded: boolean; // > fisico (becomes Lento)
  isOverMax: boolean; // > fisico * 2
  handsUsed: number;
  handsMax: number;
  wornUsed: number;
  wornMax: number;
}

export function calculateEncumbrance(
  items: readonly EncumbranceItem[],
  fisicoDie: number,
  hasMaoComprometida = false
): EncumbranceSummary {
  let usedSpaces = 0;
  let handsUsed = 0;
  let wornUsed = 0;

  for (const item of items) {
    if (item.cosmetico) continue;
    const qty = Math.max(0, item.quantidade ?? 1);
    if (qty === 0) continue;
    const space = item.espacos ?? 0;
    usedSpaces += space * qty;

    if (item.equipado) {
      if (item.type === "arma") {
        handsUsed += item.empunhadura === "duas-maos" ? 2 : 1;
      } else if (item.type === "equipamento") {
        handsUsed += 1;
      }
    }
    if (item.vestido) {
      wornUsed += 1;
    }
  }

  // Avoid floating point noise like 1.5000000002
  usedSpaces = Math.round(usedSpaces * 100) / 100;
  const normalLimit = Math.max(0, fisicoDie);
  const maxLimit = normalLimit * 2;

  return {
    usedSpaces,
    normalLimit,
    maxLimit,
    isOverloaded: usedSpaces > normalLimit,
    isOverMax: usedSpaces > maxLimit,
    handsUsed,
    handsMax: hasMaoComprometida ? 1 : 2,
    wornUsed,
    wornMax: 2
  };
}

export function lookupTableEntry(
  table: readonly RuleTableEntry[],
  rollTotal: number
): RuleTableEntry {
  if (table.length === 0) {
    throw new Error("lookupTableEntry called with empty table");
  }
  if (!Number.isFinite(rollTotal)) return table[0];
  const found = table.find((e) => rollTotal >= e.min && rollTotal <= e.max);
  if (found) return found;
  if (rollTotal < table[0].min) return table[0];
  return table[table.length - 1];
}
