import { describe, expect, it } from "vitest";
import {
  getPatamarBonus,
  getPatamarForLevel,
  shiftDieStep,
  shiftPavorDie,
  CRITICAL_FAILURE_TABLE,
  INJURY_TABLE,
  TRAUMA_TABLE
} from "./constants";
import {
  getConditionStackUpgrade,
  getEffectiveAttributeDie,
  getRollModifiersFromContext
} from "./condition-engine";
import {
  applyStepDeltaToDice,
  calculateAttackDamage,
  clampNumericModifiers,
  clampStepModifiers,
  computeSaveDT,
  evaluateTest,
  resolveManeuverOutcome,
  resolveOpposedTest
} from "./roll-engine";
import {
  calculateDamageApplication,
  calculateEncumbrance,
  lookupTableEntry
} from "./damage-engine";

describe("Dice steps & Pavor shifts", () => {
  it("shifts along d4-d12 and clamps both ends", () => {
    expect(shiftDieStep(6, 1)).toBe(8);
    expect(shiftDieStep(6, 2)).toBe(10);
    expect(shiftDieStep(10, 2)).toBe(12);
    expect(shiftDieStep(12, 3)).toBe(12);
    expect(shiftDieStep(4, -1)).toBe(4);
    expect(shiftDieStep(8, -2)).toBe(4);
    expect(shiftDieStep(20, 1)).toBe(20);
    expect(shiftDieStep(20, -1)).toBe(12);
  });

  it("shifts pavor die properly", () => {
    expect(shiftPavorDie(0, 1)).toBe(4);
    expect(shiftPavorDie(6, 1)).toBe(8);
    expect(shiftPavorDie(12, 1)).toBe(12);
    expect(shiftPavorDie(4, -1)).toBe(0);
    expect(shiftPavorDie(0, -1)).toBe(0);
  });

  it("computes patamar & bonus by level", () => {
    expect(getPatamarForLevel(1)).toBe("iniciante");
    expect(getPatamarBonus(getPatamarForLevel(2))).toBe(0);
    expect(getPatamarForLevel(3)).toBe("veterano");
    expect(getPatamarBonus(getPatamarForLevel(5))).toBe(1);
    expect(getPatamarForLevel(6)).toBe("elite");
    expect(getPatamarBonus(getPatamarForLevel(8))).toBe(2);
    expect(getPatamarForLevel(9)).toBe("lenda");
    expect(getPatamarBonus(getPatamarForLevel(10))).toBe(3);
  });
});

describe("Modifier clamping (Playtest Gamma p. 52)", () => {
  it("caps step increases at +2 but allows unlimited reductions", () => {
    expect(clampStepModifiers(4, 0)).toEqual({ cappedIncreases: 2, reductions: 0, netSteps: 2 });
    expect(clampStepModifiers(3, 5)).toEqual({ cappedIncreases: 2, reductions: 5, netSteps: -3 });
  });

  it("caps numeric bonuses at +2 but allows unlimited penalties", () => {
    expect(clampNumericModifiers(5, 0)).toEqual({ cappedBonus: 2, penalties: 0, netMod: 2 });
    expect(clampNumericModifiers(4, 6)).toEqual({ cappedBonus: 2, penalties: 6, netMod: -4 });
  });

  it("applies step delta to chosen dice", () => {
    expect(applyStepDeltaToDice(6, 6, 2, "attr")).toEqual({ attrDie: 10, skillDie: 6 });
    expect(applyStepDeltaToDice(6, 6, 2, "skill")).toEqual({ attrDie: 6, skillDie: 10 });
    expect(applyStepDeltaToDice(6, 8, 2, "both")).toEqual({ attrDie: 10, skillDie: 8 });
    expect(applyStepDeltaToDice(10, 6, -2, "both")).toEqual({ attrDie: 6, skillDie: 6 });
  });
});

describe("evaluateTest (p. 48-53, 61)", () => {
  it("sums attr + skill + numeric mod without affecting RA/RB/crits", () => {
    const res = evaluateTest({
      testRolls: [
        { label: "Emoção", die: 10, value: 6 },
        { label: "Carisma", die: 8, value: 4 }
      ],
      numericMod: 1,
      dt: 11
    });
    expect(res.total).toBe(11);
    expect(res.rawSum).toBe(10);
    expect(res.ra).toBe(6);
    expect(res.rb).toBe(4);
    expect(res.isSuccess).toBe(true);
    expect(res.isCrit).toBe(false);
  });

  it("discards lowest die when 4 dice are rolled (keep best 3)", () => {
    const res = evaluateTest({
      testRolls: [
        { label: "Físico", die: 8, value: 7 },
        { label: "Luta", die: 6, value: 2 },
        { label: "Bônus 1", die: 6, value: 5, isBonus: true },
        { label: "Bônus 2", die: 8, value: 4, isBonus: true }
      ],
      dt: 15
    });
    expect(res.dice.filter((d) => d.discarded)).toHaveLength(1);
    expect(res.dice.find((d) => d.discarded)?.value).toBe(2);
    expect(res.total).toBe(7 + 5 + 4);
    expect(res.ra).toBe(7);
    expect(res.ra2).toBe(5);
    expect(res.rb).toBe(2);
    expect(res.isSuccess).toBe(true);
  });

  it("caps bonus dice at 2", () => {
    const res = evaluateTest({
      testRolls: [
        { label: "Físico", die: 8, value: 4 },
        { label: "Luta", die: 6, value: 4 },
        { label: "B1", die: 6, value: 3, isBonus: true },
        { label: "B2", die: 6, value: 5, isBonus: true },
        { label: "B3", die: 12, value: 12, isBonus: true }
      ]
    });
    expect(res.dice).toHaveLength(4);
    expect(res.ra).toBe(5);
  });

  it("detects critical success on duplicate 6+ and forces success", () => {
    const res = evaluateTest({
      testRolls: [
        { label: "Físico", die: 8, value: 6 },
        { label: "Luta", die: 6, value: 6 }
      ],
      dt: 25,
      isExtended: true
    });
    expect(res.isCrit).toBe(true);
    expect(res.isSuccess).toBe(true);
    expect(res.extendedPoints).toBe(12);
  });

  it("supports Certeira critical threshold of 5+", () => {
    const res = evaluateTest({
      testRolls: [
        { label: "Físico", die: 8, value: 5 },
        { label: "Pontaria", die: 6, value: 5 }
      ],
      critThreshold: 5,
      dt: 20
    });
    expect(res.isCrit).toBe(true);
    expect(res.isSuccess).toBe(true);
  });

  it("detects critical failure when all dice are 1 and forces failure", () => {
    const res = evaluateTest({
      testRolls: [
        { label: "Físico", die: 8, value: 1 },
        { label: "Luta", die: 6, value: 1 }
      ],
      numericMod: 2,
      dt: 2
    });
    expect(res.isCritFail).toBe(true);
    expect(res.isSuccess).toBe(false);
  });

  it("handles Dado de Pavor partial cancellation preserving RA/RB", () => {
    const res = evaluateTest({
      testRolls: [
        { label: "Físico", die: 8, value: 7 },
        { label: "Luta", die: 6, value: 2 }
      ],
      pavorRoll: { die: 6, value: 4 },
      pavorMode: "normal"
    });
    expect(res.total).toBe(7);
    expect(res.ra).toBe(7);
    expect(res.rb).toBe(2);
    expect(res.pavorCleared).toBe(false);
    expect(res.allCancelledByPavor).toBe(false);
  });

  it("handles Dado de Pavor cancelling ALL dice as critical failure", () => {
    const res = evaluateTest({
      testRolls: [
        { label: "Físico", die: 8, value: 3 },
        { label: "Luta", die: 6, value: 1 }
      ],
      pavorRoll: { die: 6, value: 5 },
      pavorMode: "normal"
    });
    expect(res.total).toBe(0);
    expect(res.allCancelledByPavor).toBe(true);
    expect(res.isCritFail).toBe(true);
    expect(res.isSuccess).toBe(false);
    expect(res.ra).toBe(3);
  });

  it("clears Pavor when Pavor die rolls 1", () => {
    const res = evaluateTest({
      testRolls: [
        { label: "Físico", die: 8, value: 6 },
        { label: "Luta", die: 6, value: 5 }
      ],
      pavorRoll: { die: 6, value: 1 },
      pavorMode: "normal"
    });
    expect(res.pavorCleared).toBe(true);
    expect(res.total).toBe(11);
  });

  it("supports Controlar Pavor (1 PD cost) and Abraçar Pavor (5 PD cost -> bonus die)", () => {
    const ctrl = evaluateTest({
      testRolls: [
        { label: "Físico", die: 8, value: 5 },
        { label: "Luta", die: 6, value: 2 }
      ],
      pavorRoll: { die: 4, value: 1 },
      pavorMode: "controlar"
    });
    expect(ctrl.pavorPdCost).toBe(1);
    expect(ctrl.pavorCleared).toBe(true);

    const abra = evaluateTest({
      testRolls: [
        { label: "Físico", die: 8, value: 5 },
        { label: "Luta", die: 6, value: 4 }
      ],
      pavorRoll: { die: 6, value: 6 },
      pavorMode: "abracar"
    });
    expect(abra.pavorPdCost).toBe(5);
    expect(abra.total).toBe(15);
    expect(abra.dice).toHaveLength(3);
  });
});

describe("Attack damage, Rajada, Opposed, Maneuvers & Save DT", () => {
  it("computes normal & critical damage with Adaptável and Cruel", () => {
    expect(
      calculateAttackDamage({ ra: 7, ra2: 5, isCrit: false, weaponMod: 3, adaptableTwoHanded: true })
        .total
    ).toBe(11);
    expect(
      calculateAttackDamage({
        ra: 7,
        ra2: 6,
        isCrit: true,
        weaponMod: 3,
        cruelBonus: 4
      }).total
    ).toBe(7 + 6 + 3 + 4);
  });

  it("misses entirely on Rajada when any d4 rolls 1", () => {
    const miss = calculateAttackDamage({
      ra: 8,
      ra2: 6,
      isCrit: false,
      weaponMod: 4,
      rajadaRolls: [3, 4, 1]
    });
    expect(miss.rajadaMissed).toBe(true);
    expect(miss.total).toBe(0);

    const hit = calculateAttackDamage({
      ra: 8,
      ra2: 6,
      isCrit: false,
      weaponMod: 4,
      rajadaRolls: [3, 4, 2]
    });
    expect(hit.rajadaMissed).toBe(false);
    expect(hit.total).toBe(8 + 4 + 9);
  });

  it("resolves opposed tests and tie-breakers by RA", () => {
    expect(resolveOpposedTest({ total: 12, ra: 6 }, { total: 10, ra: 8 }).winner).toBe("a");
    expect(resolveOpposedTest({ total: 10, ra: 7 }, { total: 10, ra: 5 })).toEqual({
      winner: "a",
      margin: 0,
      tieBreaker: "ra"
    });
    expect(resolveOpposedTest({ total: 10, ra: 6 }, { total: 10, ra: 6 })).toEqual({
      winner: "tie",
      margin: 0,
      tieBreaker: "reroll"
    });
  });

  it("resolves maneuver outcomes including margin >= 5 strong effects", () => {
    expect(resolveManeuverOutcome("derrubar", true, 5, 3)).toMatchObject({
      success: true,
      strongEffect: true,
      bonusDamage: 3,
      applyCondition: "caido"
    });
    expect(resolveManeuverOutcome("empurrar", true, 2, 3)).toMatchObject({
      strongEffect: false,
      applyCondition: null
    });
    expect(resolveManeuverOutcome("empurrar", true, 6, 3)).toMatchObject({
      strongEffect: true,
      applyCondition: "caido"
    });
    expect(resolveManeuverOutcome("agarrar", true, 1, 2).applyCondition).toBe("agarrado");
  });

  it("computes save DT = nivel + attrDie", () => {
    expect(computeSaveDT(4, 8)).toBe(12);
    expect(computeSaveDT(10, 12)).toBe(22);
  });
});

describe("Damage Application, RD, PA, Lesão & Trauma", () => {
  it("applies RD, exceptions, Pungente, PA, and temp PV", () => {
    const res1 = calculateDamageApplication({
      amount: 25,
      damageType: "impacto",
      rd: { geral: 20, excecaoTipos: ["perfuracao"], excecaoElementos: ["sangue"] },
      targetResource: { value: 30, max: 30, temp: 0 }
    });
    expect(res1.finalDamage).toBe(5);
    expect(res1.newValue).toBe(25);

    const resExc = calculateDamageApplication({
      amount: 15,
      damageType: "perfuracao",
      rd: { geral: 20, excecaoTipos: ["perfuracao"] },
      targetResource: { value: 30, max: 30, temp: 0 }
    });
    expect(resExc.finalDamage).toBe(15);
    expect(resExc.rdBypassedBy).toContain("perfuracao");

    const resElem = calculateDamageApplication({
      amount: 12,
      damageType: "corte",
      element: "sangue",
      rd: { geral: 20, excecaoElementos: ["sangue"] },
      targetResource: { value: 30, max: 30, temp: 0 }
    });
    expect(resElem.finalDamage).toBe(12);

    const resPung = calculateDamageApplication({
      amount: 14,
      damageType: "corte",
      isPungente: true,
      rd: { geral: 10 },
      targetResource: { value: 20, max: 20, temp: 4 }
    });
    expect(resPung.rdApplied).toBe(5);
    expect(resPung.finalDamage).toBe(9);
    expect(resPung.tempAbsorbed).toBe(4);
    expect(resPung.newTemp).toBe(0);
    expect(resPung.newValue).toBe(15);

    const resPA = calculateDamageApplication({
      amount: 14,
      damageType: "corte",
      useArmorPoint: true,
      availablePA: 2,
      targetResource: { value: 15, max: 15, temp: 0 }
    });
    expect(resPA.paSpent).toBe(1);
    expect(resPA.paReduction).toBe(10);
    expect(resPA.finalDamage).toBe(4);
    expect(resPA.newValue).toBe(11);
  });

  it("blocks firearm damage when imuneArmasDeFogo is true", () => {
    const res = calculateDamageApplication({
      amount: 20,
      damageType: "perfuracao",
      isFirearm: true,
      rd: { imuneArmasDeFogo: true },
      targetResource: { value: 40, max: 40, temp: 0 }
    });
    expect(res.immune).toBe(true);
    expect(res.finalDamage).toBe(0);
  });

  it("bypasses RD/PA on Perda direta and applies Alquebrado & TEPT on PD", () => {
    const resLoss = calculateDamageApplication({
      amount: 6,
      damageType: "emocional",
      isLoss: true,
      isAlquebrado: true,
      hasTept: true,
      rd: { geral: 20 },
      targetResource: { value: 10, max: 10, temp: 0 }
    });
    expect(resLoss.finalDamage).toBe(7); // TEPT does not apply to perda direta, Alquebrado does
    expect(resLoss.newValue).toBe(3);

    const resEmo = calculateDamageApplication({
      amount: 5,
      damageType: "emocional",
      isAlquebrado: true,
      hasTept: true,
      targetResource: { value: 10, max: 10, temp: 0 }
    });
    expect(resEmo.finalDamage).toBe(7); // 5 + 1 Alquebrado + 1 TEPT
  });

  it("triggers Lesão & Trauma tests with escalating DTs and non-lethal bonus", () => {
    const lesao = calculateDamageApplication({
      amount: 10,
      damageType: "impacto",
      isNonLethal: true,
      lesaoCount: 2,
      targetResource: { value: 6, max: 12, temp: 0, nonLethal: 0 }
    });
    expect(lesao.newValue).toBe(0);
    expect(lesao.needsLesaoTest).toBe(true);
    expect(lesao.lesaoDT).toBe(13);
    expect(lesao.nonLethalLesaoBonus).toBe(true);

    const trauma = calculateDamageApplication({
      amount: 8,
      damageType: "emocional",
      traumaCount: 1,
      targetResource: { value: 5, max: 10, temp: 0 }
    });
    expect(trauma.newValue).toBe(0);
    expect(trauma.needsTraumaTest).toBe(true);
    expect(trauma.traumaDT).toBe(10);
  });

  it("caps Ameaça phase damage without spillover or Lesão tests", () => {
    const res = calculateDamageApplication({
      amount: 99,
      damageType: "perfuracao",
      isAmeaca: true,
      targetResource: { value: 20, max: 60, temp: 0 }
    });
    expect(res.newValue).toBe(0);
    expect(res.excessDamage).toBe(79);
    expect(res.phaseDepleted).toBe(true);
    expect(res.needsLesaoTest).toBe(false);
  });
});

describe("Conditions, Encumbrance & Rule Tables", () => {
  it("stacks Enfraquecido->Debilitado, Fatigado->Exausto->Inconsciente, and auto-adds implied conditions", () => {
    expect(getConditionStackUpgrade(new Set(["enfraquecido-fisico"]), "enfraquecido-fisico")).toEqual({
      add: ["debilitado-fisico"],
      remove: ["enfraquecido-fisico"]
    });
    expect(getConditionStackUpgrade(new Set(["fatigado"]), "fatigado")).toEqual({
      add: ["exausto"],
      remove: ["fatigado"]
    });
    expect(getConditionStackUpgrade(new Set(["exausto"]), "fatigado")).toEqual({
      add: ["inconsciente", "caido", "indefeso"],
      remove: []
    });
    expect(getConditionStackUpgrade(new Set(), "paralisado")).toEqual({
      add: ["paralisado", "indefeso"],
      remove: []
    });
  });

  it("computes effective attribute die with conditions clamped at d4", () => {
    expect(getEffectiveAttributeDie(8, new Set(["enfraquecido-fisico"]), "fisico")).toBe(6);
    expect(getEffectiveAttributeDie(6, new Set(["exausto"]), "fisico")).toBe(4);
    expect(getEffectiveAttributeDie(4, new Set(["debilitado-mente"]), "mente")).toBe(4);
  });

  it("computes roll modifiers from actor/target conditions & weapon traits", () => {
    const mods = getRollModifiersFromContext({
      attrKey: "fisico",
      skillKey: "luta",
      actorConditions: new Set(["agarrado"]),
      targetConditions: new Set(["indefeso", "cobertura-leve"]),
      isAttack: true,
      attackType: "melee",
      weaponTraits: ["pequena"]
    });
    expect(mods.blockedReason).toBeNull();
    expect(mods.stepReductions).toBe(1);
    expect(mods.bonusDice).toContain(10);
    expect(mods.dtModifier).toBe(3);

    const blocked = getRollModifiersFromContext({
      attrKey: "fisico",
      skillKey: "luta",
      actorConditions: new Set(["agarrado"]),
      isAttack: true,
      attackType: "melee",
      weaponTraits: ["alongada"]
    });
    expect(blocked.blockedReason).toBeTruthy();
  });

  it("computes encumbrance, hands & worn limits ignoring cosmetic items", () => {
    const enc = calculateEncumbrance(
      [
        { type: "arma", espacos: 2, equipado: true, empunhadura: "duas-maos" },
        { type: "equipamento", espacos: 0.5, quantidade: 4 },
        { type: "protecao", espacos: 2, vestido: true },
        { type: "equipamento", espacos: 5, cosmetico: true }
      ],
      6
    );
    expect(enc.usedSpaces).toBe(6);
    expect(enc.isOverloaded).toBe(false);
    expect(enc.handsUsed).toBe(2);
    expect(enc.wornUsed).toBe(1);
  });

  it("looks up critical failure, injury and trauma table entries", () => {
    expect(lookupTableEntry(CRITICAL_FAILURE_TABLE, 2).name).toBe("Contusão");
    expect(lookupTableEntry(INJURY_TABLE, 4).id).toBe("morte-subita");
    expect(lookupTableEntry(INJURY_TABLE, 22).id).toBe("surto-adrenalina");
    expect(lookupTableEntry(TRAUMA_TABLE, 6).id).toBe("tept");
    expect(lookupTableEntry(TRAUMA_TABLE, 20).id).toBe("injecao-de-animo");
  });
});
