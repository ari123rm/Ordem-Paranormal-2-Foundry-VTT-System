import { type AttributeKey, type SkillKey, type WeaponTraitKey, shiftDieStep } from "./constants";

export interface ConditionStackResult {
  add: string[];
  remove: string[];
}

/**
 * Resolves Playtest Gamma condition stacking rules (p. 61-62):
 * - Enfraquecido (attr) + Enfraquecido (attr) -> Debilitado (attr)
 * - Fatigado + Fatigado -> Exausto
 * - (Fatigado | Exausto) + Exausto -> Inconsciente
 * - Inconsciente -> also applies Caído & Indefeso
 * - Paralisado -> also applies Indefeso
 */
export function getConditionStackUpgrade(
  existingIds: ReadonlySet<string>,
  incomingId: string
): ConditionStackResult {
  const add: string[] = [];
  const remove: string[] = [];

  if (incomingId.startsWith("enfraquecido-")) {
    const attr = incomingId.replace("enfraquecido-", "");
    const debilitadoId = `debilitado-${attr}`;
    if (existingIds.has(debilitadoId)) {
      return { add: [], remove: [] };
    }
    if (existingIds.has(incomingId)) {
      remove.push(incomingId);
      add.push(debilitadoId);
    } else {
      add.push(incomingId);
    }
  } else if (incomingId.startsWith("debilitado-")) {
    const attr = incomingId.replace("debilitado-", "");
    const enfraquecidoId = `enfraquecido-${attr}`;
    if (existingIds.has(enfraquecidoId)) remove.push(enfraquecidoId);
    if (!existingIds.has(incomingId)) add.push(incomingId);
  } else if (incomingId === "fatigado") {
    if (existingIds.has("exausto")) {
      if (!existingIds.has("inconsciente")) add.push("inconsciente");
    } else if (existingIds.has("fatigado")) {
      remove.push("fatigado");
      add.push("exausto");
    } else {
      add.push("fatigado");
    }
  } else if (incomingId === "exausto") {
    if (existingIds.has("exausto") || existingIds.has("fatigado")) {
      if (existingIds.has("fatigado")) remove.push("fatigado");
      if (!existingIds.has("inconsciente")) add.push("inconsciente");
    } else {
      add.push("exausto");
    }
  } else {
    if (!existingIds.has(incomingId)) add.push(incomingId);
  }

  // Secondary implied conditions
  const finalSet = new Set(existingIds);
  for (const r of remove) finalSet.delete(r);
  for (const a of add) finalSet.add(a);

  if (add.includes("inconsciente")) {
    if (!finalSet.has("caido") && !add.includes("caido")) add.push("caido");
    if (!finalSet.has("indefeso") && !add.includes("indefeso")) add.push("indefeso");
  }
  if (add.includes("paralisado")) {
    if (!finalSet.has("indefeso") && !add.includes("indefeso")) add.push("indefeso");
  }

  return { add, remove };
}

export function getAttributeStepPenaltyFromConditions(
  conditions: ReadonlySet<string>,
  attr: AttributeKey
): number {
  let delta = 0;
  if (conditions.has(`debilitado-${attr}`)) delta -= 2;
  else if (conditions.has(`enfraquecido-${attr}`)) delta -= 1;

  if (attr === "fisico") {
    if (conditions.has("exausto")) delta -= 2;
    else if (conditions.has("fatigado")) delta -= 1;
  }
  return delta;
}

export function getEffectiveAttributeDie(
  baseDie: number,
  conditions: ReadonlySet<string>,
  attr: AttributeKey,
  extraSteps = 0
): number {
  const totalSteps = getAttributeStepPenaltyFromConditions(conditions, attr) + extraSteps;
  if (totalSteps === 0) return baseDie;
  return shiftDieStep(baseDie, totalSteps);
}

export interface ModifierReason {
  label: string;
  effect: string;
  kind: "bonus" | "penalty" | "block";
}

export interface RollModifierContext {
  attrKey: AttributeKey;
  skillKey?: SkillKey | null;
  actorConditions: ReadonlySet<string>;
  targetConditions?: ReadonlySet<string>;
  isAttack?: boolean;
  isUnarmed?: boolean;
  attackType?: "melee" | "ranged" | null;
  isManeuver?: boolean;
  range?: "short" | "long";
  weaponTraits?: readonly WeaponTraitKey[];
  weaponUnproficient?: boolean;
  armorUnproficient?: boolean;
  invertLethality?: boolean;
  alongadaFirstAttack?: boolean;
  usingAimedBonus?: boolean;
  usingFintadoBonus?: boolean;
  overloaded?: boolean;
  skillPenalties?: Partial<Record<SkillKey, number>>;
  attrPenalties?: Partial<Record<AttributeKey, number>>;
  bonusSkillMods?: number;
  numericPenaltyOverride?: number;
}

export interface ComputedRollModifiers {
  stepIncreases: number;
  stepReductions: number;
  bonusDice: number[];
  numericBonuses: number;
  numericPenalties: number;
  dtModifier: number;
  blockedReason: string | null;
  reasons: ModifierReason[];
}

export function getRollModifiersFromContext(ctx: RollModifierContext): ComputedRollModifiers {
  let stepIncreases = 0;
  let stepReductions = 0;
  const bonusDice: number[] = [];
  let numericBonuses = 0;
  let numericPenalties = 0;
  let dtModifier = 0;
  let blockedReason: string | null = null;
  const reasons: ModifierReason[] = [];

  const ac = ctx.actorConditions;
  const tc = ctx.targetConditions ?? new Set<string>();
  const traits = new Set(ctx.weaponTraits ?? []);
  const skill = ctx.skillKey ?? null;

  // Actor incapacitating conditions block actions/attacks
  if (ctx.isAttack) {
    if (ac.has("inconsciente")) {
      blockedReason = "Inconsciente: não pode realizar ações.";
      reasons.push({ label: "Inconsciente", effect: "Bloqueado", kind: "block" });
    } else if (ac.has("atordoado")) {
      blockedReason = "Atordoado: não pode realizar ações.";
      reasons.push({ label: "Atordoado", effect: "Bloqueado", kind: "block" });
    } else if (ac.has("paralisado")) {
      blockedReason = "Paralisado: só pode realizar ações puramente mentais.";
      reasons.push({ label: "Paralisado", effect: "Bloqueado", kind: "block" });
    } else if (ac.has("moribundo")) {
      blockedReason = "Moribundo: não pode agir.";
      reasons.push({ label: "Moribundo", effect: "Bloqueado", kind: "block" });
    }
  }

  // Actor blocking conditions on attacks
  if (
    ctx.isAttack &&
    ac.has("agarrado") &&
    !ctx.isUnarmed &&
    !traits.has("pequena")
  ) {
    blockedReason = "Agarrado: só pode fazer ataques desarmados ou com armas pequenas.";
    reasons.push({ label: "Agarrado", effect: "Arma bloqueada", kind: "block" });
  }

  // Target cover
  if (ctx.isAttack && tc.has("cobertura-total")) {
    blockedReason = "Alvo sob Cobertura Total: não pode ser atacado.";
    reasons.push({ label: "Cobertura Total (Alvo)", effect: "Bloqueado", kind: "block" });
  }

  // Range DT modifier (Playtest Gamma p. 67)
  if (ctx.isAttack && ctx.range === "long") {
    dtModifier += 3;
    reasons.push({ label: "Alcance Longo", effect: "+3 DT", kind: "penalty" });
  }

  // Light cover (Playtest Gamma p. 69)
  if (ctx.isAttack && tc.has("cobertura-leve")) {
    dtModifier += 3;
    reasons.push({ label: "Cobertura Leve (Alvo)", effect: "+3 DT", kind: "penalty" });
  }

  // Actor conditions
  if (ctx.isAttack && ac.has("agarrado")) {
    stepReductions += 1;
    reasons.push({ label: "Agarrado", effect: "-1 passo", kind: "penalty" });
  }
  if (ctx.isAttack && ctx.attackType === "melee" && ac.has("caido")) {
    stepReductions += 1;
    reasons.push({ label: "Caído", effect: "-1 passo (corpo a corpo)", kind: "penalty" });
  }
  if (ac.has("cego") && (ctx.isAttack || skill === "acrobacia" || skill === "atletismo" || skill === "percepcao")) {
    stepReductions += 2;
    reasons.push({ label: "Cego", effect: "-2 passos", kind: "penalty" });
  }
  if (ac.has("ofuscado") && (ctx.isAttack || skill === "percepcao")) {
    stepReductions += 1;
    reasons.push({ label: "Ofuscado", effect: "-1 passo", kind: "penalty" });
  }
  if (ac.has("distraido") && skill === "percepcao") {
    stepReductions += 2;
    reasons.push({ label: "Distraído", effect: "-2 passos (Percepção)", kind: "penalty" });
  }
  if (ac.has("surdo") && skill === "percepcao") {
    stepReductions += 2;
    reasons.push({ label: "Surdo", effect: "-2 passos (Percepção)", kind: "penalty" });
  }
  if ((ac.has("lento") || ctx.overloaded) && (skill === "acrobacia" || skill === "atletismo" || skill === "luta")) {
    stepReductions += 2;
    reasons.push({
      label: ctx.overloaded && !ac.has("lento") ? "Sobrecarregado (Lento)" : "Lento",
      effect: "-2 passos",
      kind: "penalty"
    });
  }

  // Target conditions
  if (ctx.isAttack && ctx.attackType === "melee" && tc.has("caido")) {
    stepIncreases += 1;
    reasons.push({ label: "Alvo Caído", effect: "+1 passo (corpo a corpo)", kind: "bonus" });
  }
  if (ctx.isAttack && (tc.has("indefeso") || tc.has("paralisado") || tc.has("inconsciente"))) {
    bonusDice.push(10);
    reasons.push({ label: "Alvo Indefeso", effect: "+d10", kind: "bonus" });
  }
  if ((ctx.isAttack || skill === "percepcao") && tc.has("invisivel")) {
    stepReductions += 2;
    reasons.push({ label: "Alvo Invisível", effect: "-2 passos", kind: "penalty" });
  }
  if (ctx.isAttack && tc.has("ocultacao-total")) {
    stepReductions += 2;
    reasons.push({ label: "Ocultação Total (Alvo)", effect: "-2 passos", kind: "penalty" });
  } else if (ctx.isAttack && tc.has("ocultacao-leve")) {
    stepReductions += 1;
    reasons.push({ label: "Ocultação Leve (Alvo)", effect: "-1 passo", kind: "penalty" });
  }

  // Tactical buffs
  if (ctx.isAttack && ctx.attackType === "ranged" && ctx.usingAimedBonus) {
    bonusDice.push(6);
    reasons.push({ label: "Mirando", effect: "+d6", kind: "bonus" });
  }
  if (ctx.isAttack && ctx.usingFintadoBonus) {
    stepIncreases += 2;
    reasons.push({ label: "Fintar", effect: "+2 passos", kind: "bonus" });
  }

  // Weapon traits
  if (ctx.isAttack && traits.has("desbalanceada")) {
    stepReductions += 1;
    reasons.push({ label: "Desbalanceada", effect: "-1 passo", kind: "penalty" });
  }
  if (ctx.isAttack && ctx.alongadaFirstAttack && traits.has("alongada")) {
    stepIncreases += 1;
    reasons.push({ label: "Alongada", effect: "+1 passo (1º ataque)", kind: "bonus" });
  }
  if (ctx.isManeuver && traits.has("funcional")) {
    stepIncreases += 1;
    reasons.push({ label: "Funcional", effect: "+1 passo (manobra)", kind: "bonus" });
  }

  // Proficiencies & lethality
  if (ctx.isAttack && ctx.weaponUnproficient) {
    stepReductions += 2;
    reasons.push({ label: "Sem treinamento (Arma)", effect: "-2 passos", kind: "penalty" });
  }
  if (ctx.armorUnproficient && ctx.attrKey === "fisico") {
    stepReductions += 2;
    reasons.push({ label: "Sem treinamento (Vestuário)", effect: "-2 passos (Físico)", kind: "penalty" });
  }
  if (ctx.isAttack && ctx.invertLethality) {
    stepReductions += 2;
    reasons.push({ label: "Inverter Letalidade", effect: "-2 passos", kind: "penalty" });
  }

  // Persistent injuries/traumas numeric modifiers
  if (ctx.attrPenalties && ctx.attrPenalties[ctx.attrKey]) {
    const val = ctx.attrPenalties[ctx.attrKey]!;
    if (val < 0) {
      numericPenalties += Math.abs(val);
      reasons.push({ label: `Sequela (${ctx.attrKey})`, effect: `${val}`, kind: "penalty" });
    } else if (val > 0) {
      numericBonuses += val;
      reasons.push({ label: `Bônus (${ctx.attrKey})`, effect: `+${val}`, kind: "bonus" });
    }
  }
  if (skill && ctx.skillPenalties && ctx.skillPenalties[skill]) {
    const val = ctx.skillPenalties[skill]!;
    if (val < 0) {
      numericPenalties += Math.abs(val);
      reasons.push({ label: `Sequela (${skill})`, effect: `${val}`, kind: "penalty" });
    } else if (val > 0) {
      numericBonuses += val;
      reasons.push({ label: `Bônus (${skill})`, effect: `+${val}`, kind: "bonus" });
    }
  }
  if (ctx.bonusSkillMods) {
    if (ctx.bonusSkillMods > 0) numericBonuses += ctx.bonusSkillMods;
    else numericPenalties += Math.abs(ctx.bonusSkillMods);
  }
  if (ctx.numericPenaltyOverride) {
    numericPenalties += Math.abs(ctx.numericPenaltyOverride);
  }

  return {
    stepIncreases,
    stepReductions,
    bonusDice,
    numericBonuses,
    numericPenalties,
    dtModifier,
    blockedReason,
    reasons
  };
}
