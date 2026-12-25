import { type ManeuverKey, shiftDieStep } from "./constants";

export type PavorMode = "normal" | "controlar" | "abracar";

export interface RolledDie {
  label: string;
  die: number;
  value: number;
  isBonus?: boolean;
  isPavorConverted?: boolean;
  cancelledByPavor?: boolean;
  discarded?: boolean;
}

export interface ClampedSteps {
  cappedIncreases: number;
  reductions: number;
  netSteps: number;
}

/** Playtest Gamma p. 52: max +2 step increases per test, unlimited reductions. */
export function clampStepModifiers(increases: number, reductions: number): ClampedSteps {
  const safeInc = Math.max(0, Math.floor(increases));
  const safeRed = Math.max(0, Math.floor(reductions));
  const cappedIncreases = Math.min(2, safeInc);
  return {
    cappedIncreases,
    reductions: safeRed,
    netSteps: cappedIncreases - safeRed
  };
}

export interface ClampedNumericMod {
  cappedBonus: number;
  penalties: number;
  netMod: number;
}

/** Playtest Gamma p. 52: max +2 numeric bonus per test, unlimited penalties. */
export function clampNumericModifiers(bonuses: number, penalties: number): ClampedNumericMod {
  const safeBonus = Math.max(0, Math.floor(bonuses));
  const safePen = Math.max(0, Math.floor(penalties));
  const cappedBonus = Math.min(2, safeBonus);
  return {
    cappedBonus,
    penalties: safePen,
    netMod: cappedBonus - safePen
  };
}

export function applyStepDeltaToDice(
  attrDie: number,
  skillDie: number | null,
  netSteps: number,
  target: "attr" | "skill" | "both" = "attr"
): { attrDie: number; skillDie: number | null } {
  if (netSteps === 0) return { attrDie, skillDie };

  let nextAttr = attrDie;
  let nextSkill = skillDie;

  if (skillDie === null || target === "attr") {
    nextAttr = shiftDieStep(attrDie, netSteps);
  } else if (target === "skill") {
    nextSkill = shiftDieStep(skillDie, netSteps);
  } else {
    // Distribute steps intelligently: increases push lowest first; reductions lower highest first
    const stepDir = netSteps > 0 ? 1 : -1;
    let remaining = Math.abs(netSteps);
    while (remaining > 0) {
      if (stepDir > 0) {
        if (nextAttr <= nextSkill! && nextAttr < 12) nextAttr = shiftDieStep(nextAttr, 1);
        else if (nextSkill! < 12) nextSkill = shiftDieStep(nextSkill!, 1);
        else break;
      } else {
        if (nextAttr >= nextSkill! && nextAttr > 4) nextAttr = shiftDieStep(nextAttr, -1);
        else if (nextSkill! > 4) nextSkill = shiftDieStep(nextSkill!, -1);
        else break;
      }
      remaining--;
    }
  }

  return { attrDie: nextAttr, skillDie: nextSkill };
}

export interface EvaluateTestInput {
  testRolls: { label: string; die: number; value: number; isBonus?: boolean }[];
  pavorRoll?: { die: number; value: number } | null;
  pavorMode?: PavorMode;
  numericMod?: number;
  dt?: number | null;
  critThreshold?: number;
  isAttack?: boolean;
  isExtended?: boolean;
}

export interface EvaluatedTestResult {
  dice: RolledDie[];
  keptDice: RolledDie[];
  pavorRoll: { die: number; value: number } | null;
  pavorMode: PavorMode;
  pavorCleared: boolean;
  allCancelledByPavor: boolean;
  pavorPdCost: number;
  numericMod: number;
  rawSum: number;
  total: number;
  ra: number;
  ra2: number;
  rb: number;
  isCrit: boolean;
  isCritFail: boolean;
  dt: number | null;
  isSuccess: boolean | null;
  extendedPoints: number;
}

/**
 * Evaluates a Playtest Gamma test (p. 48-53, 61):
 * - Max 2 bonus dice, max 3 dice summed (if 4 dice rolled, lowest is discarded).
 * - Dado de Pavor:
 *   - normal: cancels any test die strictly lower than pavorRoll.value; clears Pavor on 1; if ALL cancelled -> total 0, crit fail.
 *   - controlar: caller spends 1 PD before rolling (reduces pavor die 1 step).
 *   - abracar: caller spends 5 PD to convert pavor die into a bonus die.
 * - RA / RA2 / RB are ALWAYS computed from all rolled test dice (even cancelled ones, per p. 61).
 * - Critical Success: 2+ test dice share a value >= critThreshold (default 6, 5 for Certeira).
 * - Critical Failure: all test dice are 1, OR all test dice are cancelled by Pavor.
 */
export function evaluateTest(input: EvaluateTestInput): EvaluatedTestResult {
  const pavorMode: PavorMode = input.pavorMode ?? "normal";
  const critThreshold = input.critThreshold ?? 6;
  const numericMod = input.numericMod ?? 0;
  const dt = input.dt ?? null;
  const pavorRoll = input.pavorRoll ?? null;

  // Enforce max 2 bonus dice
  const nonBonus = input.testRolls.filter((r) => !r.isBonus);
  const bonus = input.testRolls.filter((r) => r.isBonus).slice(0, 2);

  const workingDice: RolledDie[] = [
    ...nonBonus.map((r) => ({ ...r, cancelledByPavor: false, discarded: false })),
    ...bonus.map((r) => ({ ...r, isBonus: true, cancelledByPavor: false, discarded: false }))
  ];

  let pavorPdCost = 0;
  let pavorCleared = false;
  let allCancelledByPavor = false;

  if (pavorRoll) {
    if (pavorMode === "controlar") {
      pavorPdCost = 1;
      // Note: reduced die should already be rolled by caller; still acts as normal Pavor!
      if (pavorRoll.value === 1) {
        pavorCleared = true;
      } else {
        for (const d of workingDice) {
          if (d.value < pavorRoll.value) {
            d.cancelledByPavor = true;
          }
        }
      }
    } else if (pavorMode === "abracar") {
      pavorPdCost = 5;
      // Convert Pavor die into a bonus die; keep-best-3 discards the lowest die if > 3 survive
      workingDice.push({
        label: "Pavor (Abraçado)",
        die: pavorRoll.die,
        value: pavorRoll.value,
        isBonus: true,
        isPavorConverted: true,
        cancelledByPavor: false,
        discarded: false
      });
    } else {
      if (pavorRoll.value === 1) {
        pavorCleared = true;
      } else {
        for (const d of workingDice) {
          if (d.value < pavorRoll.value) {
            d.cancelledByPavor = true;
          }
        }
      }
    }
  }

  // RA, RA2, RB across ALL rolled test dice (including cancelled/discarded per p. 61)
  const allValuesDesc = workingDice.map((d) => d.value).sort((a, b) => b - a);
  const ra = allValuesDesc.length > 0 ? allValuesDesc[0] : 0;
  const ra2 = allValuesDesc.length > 1 ? allValuesDesc[1] : 0;
  const rb = allValuesDesc.length > 0 ? allValuesDesc[allValuesDesc.length - 1] : 0;

  // Determine which dice count toward sum (max 3 kept, Pavor-cancelled excluded first)
  const surviving = workingDice.filter((d) => !d.cancelledByPavor);
  if (pavorRoll && pavorMode !== "abracar" && workingDice.length > 0 && surviving.length === 0) {
    allCancelledByPavor = true;
  }

  // If more than 3 surviving dice, discard the lowest surviving die(s)
  if (surviving.length > 3) {
    const sortedSurviving = [...surviving].sort((a, b) => a.value - b.value);
    const toDiscardCount = surviving.length - 3;
    for (let i = 0; i < toDiscardCount; i++) {
      sortedSurviving[i].discarded = true;
    }
  }

  const keptDice = workingDice.filter((d) => !d.cancelledByPavor && !d.discarded);
  const rawSum = keptDice.reduce((sum, d) => sum + d.value, 0);
  const total = allCancelledByPavor ? 0 : Math.max(0, rawSum + numericMod);

  // Crits (calculated over ALL rolled test dice per p. 53 & p. 61; suppressed if all cancelled by Pavor)
  const counts: Record<number, number> = {};
  let isCrit = false;
  if (!allCancelledByPavor) {
    for (const d of workingDice) {
      counts[d.value] = (counts[d.value] ?? 0) + 1;
      if (counts[d.value] >= 2 && d.value >= critThreshold) {
        isCrit = true;
      }
    }
  }

  const allOnes = workingDice.length > 0 && workingDice.every((d) => d.value === 1);
  const isCritFail = allCancelledByPavor || allOnes;

  // Success resolution
  let isSuccess: boolean | null = null;
  if (isCritFail) {
    isSuccess = false;
  } else if (isCrit) {
    isSuccess = true;
  } else if (dt !== null) {
    isSuccess = total >= dt;
  }

  // Extended test points (p. 51-52): success adds RA, crit adds RA + RA2
  let extendedPoints = 0;
  if (input.isExtended && isSuccess === true) {
    extendedPoints = isCrit ? ra + ra2 : ra;
  }

  return {
    dice: workingDice,
    keptDice,
    pavorRoll,
    pavorMode,
    pavorCleared,
    allCancelledByPavor,
    pavorPdCost,
    numericMod,
    rawSum,
    total,
    ra,
    ra2,
    rb,
    isCrit,
    isCritFail,
    dt,
    isSuccess,
    extendedPoints
  };
}

export interface AttackDamageInput {
  ra: number;
  ra2: number;
  isCrit: boolean;
  weaponMod: number;
  adaptableTwoHanded?: boolean;
  cruelBonus?: number;
  rajadaRolls?: number[];
  extraMod?: number;
}

export interface AttackDamageResult {
  baseDiceDamage: number;
  weaponMod: number;
  adaptableBonus: number;
  cruelBonus: number;
  rajadaSum: number;
  rajadaMissed: boolean;
  extraMod: number;
  total: number;
}

export function calculateAttackDamage(input: AttackDamageInput): AttackDamageResult {
  const rajadaRolls = input.rajadaRolls ?? [];
  const rajadaMissed = rajadaRolls.some((r) => r === 1);
  if (rajadaMissed) {
    return {
      baseDiceDamage: 0,
      weaponMod: input.weaponMod,
      adaptableBonus: 0,
      cruelBonus: 0,
      rajadaSum: 0,
      rajadaMissed: true,
      extraMod: 0,
      total: 0
    };
  }

  const baseDiceDamage = input.isCrit ? input.ra + input.ra2 : input.ra;
  const adaptableBonus = input.adaptableTwoHanded ? 1 : 0;
  const cruelBonus = input.isCrit ? (input.cruelBonus ?? 0) : 0;
  const rajadaSum = rajadaRolls.reduce((sum, r) => sum + r, 0);
  const extraMod = input.extraMod ?? 0;
  const total = Math.max(0, baseDiceDamage + input.weaponMod + adaptableBonus + cruelBonus + rajadaSum + extraMod);

  return {
    baseDiceDamage,
    weaponMod: input.weaponMod,
    adaptableBonus,
    cruelBonus,
    rajadaSum,
    rajadaMissed: false,
    extraMod,
    total
  };
}

export interface OpposedResult {
  winner: "a" | "b" | "tie";
  margin: number;
  tieBreaker?: "ra" | "reroll";
}

/** Playtest Gamma p. 49: highest total wins; tie goes to highest RA; if still tied, reroll highest die. */
export function resolveOpposedTest(
  a: { total: number; ra: number },
  b: { total: number; ra: number }
): OpposedResult {
  if (a.total > b.total) return { winner: "a", margin: a.total - b.total };
  if (b.total > a.total) return { winner: "b", margin: b.total - a.total };
  if (a.ra > b.ra) return { winner: "a", margin: 0, tieBreaker: "ra" };
  if (b.ra > a.ra) return { winner: "b", margin: 0, tieBreaker: "ra" };
  return { winner: "tie", margin: 0, tieBreaker: "reroll" };
}

export interface ManeuverOutcome {
  maneuver: ManeuverKey;
  success: boolean;
  strongEffect: boolean;
  bonusDamage: number;
  applyCondition: string | null;
  summary: string;
}

/** Playtest Gamma p. 67 maneuver outcomes. */
export function resolveManeuverOutcome(
  maneuver: ManeuverKey,
  won: boolean,
  margin: number,
  rb: number
): ManeuverOutcome {
  if (!won) {
    return {
      maneuver,
      success: false,
      strongEffect: false,
      bonusDamage: 0,
      applyCondition: null,
      summary: "Manobra falhou."
    };
  }
  const strong = margin >= 5;
  switch (maneuver) {
    case "agarrar":
      return {
        maneuver,
        success: true,
        strongEffect: strong,
        bonusDamage: 0,
        applyCondition: "agarrado",
        summary: "Alvo ficou Agarrado!"
      };
    case "derrubar":
      return {
        maneuver,
        success: true,
        strongEffect: strong,
        bonusDamage: strong ? rb : 0,
        applyCondition: "caido",
        summary: strong
          ? `Alvo caiu violentamente e sofre ${rb} de dano de impacto (RB)!`
          : "Alvo ficou Caído!"
      };
    case "desarmar":
      return {
        maneuver,
        success: true,
        strongEffect: strong,
        bonusDamage: 0,
        applyCondition: null,
        summary: strong
          ? "Alvo desarmado! Você pode pegar o item (se tiver mão livre) ou arremessá-lo."
          : "Alvo derrubou o item empunhado!"
      };
    case "empurrar":
      return {
        maneuver,
        success: true,
        strongEffect: strong,
        bonusDamage: 0,
        applyCondition: strong ? "caido" : null,
        summary: strong
          ? "Alvo empurrado com força e ficou Caído!"
          : "Alvo empurrado para trás!"
      };
    case "quebrar":
      return {
        maneuver,
        success: true,
        strongEffect: strong,
        bonusDamage: 0,
        applyCondition: null,
        summary: "Atingiu o objeto! Aplique o dano do ataque ao objeto."
      };
  }
}

/** Playtest Gamma p. 57: DT = Nível + valor do dado do atributo-chave. */
export function computeSaveDT(nivel: number, attrDie: number): number {
  return Math.max(0, nivel) + Math.max(0, attrDie);
}
