import { describe, expect, it } from "vitest";
import {
  AREA_SHAPES,
  CONDITION_MAP,
  DAMAGE_TYPES,
  ELEMENTS,
  INJURY_TABLE,
  TRAUMA_TABLE,
  collectConditionIds,
  formatDuracaoLabel,
  normalizeAlcanceKey,
  normalizeDuracaoTipo,
  shiftDieStep,
  shiftPavorDie
} from "./constants";
import { getRollModifiersFromContext } from "./condition-engine";
import {
  calculateDamageApplication,
  calculateEncumbrance,
  lookupTableEntry
} from "./damage-engine";
import {
  clampNumericModifiers,
  clampStepModifiers,
  evaluateTest
} from "./roll-engine";

describe("Regression tests: pure-logic edge cases & known bugs", () => {
  describe("evaluateTest (src/rules/roll-engine.ts)", () => {
    it("abracar keeps embraced Pavor die when 2 bonus dice are already present", () => {
      const res = evaluateTest({
        testRolls: [
          { label: "Físico", die: 8, value: 4 },
          { label: "Luta", die: 6, value: 3 },
          { label: "Bônus 1", die: 6, value: 2, isBonus: true },
          { label: "Bônus 2", die: 6, value: 5, isBonus: true }
        ],
        pavorRoll: { die: 8, value: 8 },
        pavorMode: "abracar"
      });
      // Expected once fixed: either converted die is kept (and lowest discarded) or user isn't charged 5 PD.
      expect(res.pavorPdCost).toBe(5);
      expect(res.dice.some((d) => d.isPavorConverted)).toBe(true);
    });

    it("allCancelledByPavor with duplicate 6+ sets isCritFail true and suppresses isCrit", () => {
      const res = evaluateTest({
        testRolls: [
          { label: "Físico", die: 8, value: 6 },
          { label: "Luta", die: 6, value: 6 }
        ],
        pavorRoll: { die: 8, value: 7 },
        pavorMode: "normal"
      });
      expect(res.allCancelledByPavor).toBe(true);
      expect(res.isCritFail).toBe(true);
      expect(res.isSuccess).toBe(false);
      // Expected once fixed: all-cancelled critical failure should not also flag isCrit = true.
      expect(res.isCrit).toBe(false);
    });

    it("handles Pavor rolling 1 simultaneously with all-1s test dice", () => {
      const res = evaluateTest({
        testRolls: [
          { label: "Físico", die: 6, value: 1 },
          { label: "Vigor", die: 6, value: 1 }
        ],
        pavorRoll: { die: 6, value: 1 },
        pavorMode: "normal"
      });
      expect(res.pavorCleared).toBe(true);
      expect(res.isCritFail).toBe(true);
      expect(res.isSuccess).toBe(false);
    });

    it("handles empty testRolls without NaN", () => {
      const res = evaluateTest({ testRolls: [], dt: 7 });
      expect(res.total).toBe(0);
      expect(res.ra).toBe(0);
      expect(res.rb).toBe(0);
      expect(Number.isNaN(res.total)).toBe(false);
    });

    it("clamps negative modifier inputs safely to 0", () => {
      expect(clampStepModifiers(-3, -2)).toEqual({
        cappedIncreases: 0,
        reductions: 0,
        netSteps: 0
      });
      expect(clampNumericModifiers(-5, -4)).toEqual({
        cappedBonus: 0,
        penalties: 0,
        netMod: 0
      });
    });
  });

  describe("calculateDamageApplication (src/rules/damage-engine.ts)", () => {
    it("does not trigger Lesão test at 0 PV when temp PV completely absorbs the hit", () => {
      const res = calculateDamageApplication({
        amount: 3,
        damageType: "impacto",
        targetResource: { value: 0, max: 10, temp: 5, nonLethal: 0 }
      });
      expect(res.tempAbsorbed).toBe(3);
      expect(res.newTemp).toBe(2);
      expect(res.valueDamage).toBe(0);
      // Expected once fixed: no Lesão test when remaining === 0 (PV was not touched).
      expect(res.needsLesaoTest).toBe(false);
    });

    it("Alquebrado only adds +1 PD after emotional RD if PD is actually lost", () => {
      const res = calculateDamageApplication({
        amount: 5,
        damageType: "emocional",
        isAlquebrado: true,
        rd: { geral: 5 },
        targetResource: { value: 10, max: 10, temp: 0 }
      });
      // Expected once fixed: RD blocks all 5 emotional damage, so 0 PD is lost and Alquebrado shouldn't trigger.
      expect(res.finalDamage).toBe(0);
    });

    it("clamps negative damage amounts to 0", () => {
      const res = calculateDamageApplication({
        amount: -10,
        damageType: "impacto",
        targetResource: { value: 10, max: 10, temp: 0 }
      });
      expect(res.finalDamage).toBe(0);
      expect(res.newValue).toBe(10);
    });

    it("bypasses firearm immunity, RD, and PA on direct loss (isLoss)", () => {
      const res = calculateDamageApplication({
        amount: 6,
        damageType: "perfuracao",
        isLoss: true,
        isFirearm: true,
        useArmorPoint: true,
        availablePA: 3,
        rd: { geral: 20, imuneArmasDeFogo: true },
        targetResource: { value: 10, max: 10, temp: 0 }
      });
      expect(res.immune).toBe(false);
      expect(res.rdApplied).toBe(0);
      expect(res.paSpent).toBe(0);
      expect(res.finalDamage).toBe(6);
      expect(res.newValue).toBe(4);
    });

    it("clamps Pungente RD reduction at 0 (never amplifies damage)", () => {
      const res = calculateDamageApplication({
        amount: 8,
        damageType: "corte",
        isPungente: true,
        rd: { geral: 3 },
        targetResource: { value: 10, max: 10, temp: 0 }
      });
      expect(res.rdApplied).toBe(0);
      expect(res.finalDamage).toBe(8);
    });

    it("does not spend PA when availablePA is 0", () => {
      const res = calculateDamageApplication({
        amount: 10,
        damageType: "corte",
        useArmorPoint: true,
        availablePA: 0,
        targetResource: { value: 15, max: 15, temp: 0 }
      });
      expect(res.paSpent).toBe(0);
      expect(res.paReduction).toBe(0);
      expect(res.finalDamage).toBe(10);
    });

    it("does not bypass RD for mundano element even if listed in excecaoElementos", () => {
      const res = calculateDamageApplication({
        amount: 10,
        damageType: "impacto",
        element: "mundano",
        rd: { geral: 4, excecaoElementos: ["mundano"] },
        targetResource: { value: 15, max: 15, temp: 0 }
      });
      expect(res.rdApplied).toBe(4);
      expect(res.finalDamage).toBe(6);
    });

    it("does not accumulate nonLethal when hit is fully absorbed by temp PV", () => {
      const res = calculateDamageApplication({
        amount: 4,
        damageType: "impacto",
        isNonLethal: true,
        targetResource: { value: 10, max: 10, temp: 5, nonLethal: 0 }
      });
      expect(res.newTemp).toBe(1);
      expect(res.newNonLethal).toBe(0);
    });
  });

  describe("calculateEncumbrance & lookupTableEntry (src/rules/damage-engine.ts)", () => {
    it("quantity 0 items are not counted in encumbrance", () => {
      const enc = calculateEncumbrance(
        [{ type: "equipamento", espacos: 2, quantidade: 0 }],
        6
      );
      expect(enc.usedSpaces).toBe(0);
    });

    it("avoids floating point noise and enforces strict > thresholds", () => {
      const enc = calculateEncumbrance(
        [
          { type: "equipamento", espacos: 0.1, quantidade: 1 },
          { type: "equipamento", espacos: 0.2, quantidade: 1 }
        ],
        6
      );
      expect(enc.usedSpaces).toBe(0.3);

      const exact = calculateEncumbrance(
        [{ type: "arma", espacos: 6, quantidade: 1 }],
        6
      );
      expect(exact.isOverloaded).toBe(false);
      expect(exact.isOverMax).toBe(false);

      const overMax = calculateEncumbrance(
        [{ type: "arma", espacos: 13, quantidade: 1 }],
        6
      );
      expect(overMax.isOverloaded).toBe(true);
      expect(overMax.isOverMax).toBe(true);
    });

    it("clamps out-of-range table lookups to first/last entry", () => {
      expect(lookupTableEntry(INJURY_TABLE, -5).id).toBe("morte-subita");
      expect(lookupTableEntry(TRAUMA_TABLE, 999).id).toBe("injecao-de-animo");
    });
  });

  describe("getRollModifiersFromContext (src/rules/condition-engine.ts)", () => {
    it("agarrado blocks non-unarmed weapons with empty weaponTraits array", () => {
      const mods = getRollModifiersFromContext({
        attrKey: "fisico",
        skillKey: "luta",
        actorConditions: new Set(["agarrado"]),
        isAttack: true,
        attackType: "melee",
        weaponTraits: []
      });
      // Expected once fixed: empty traits (non-unarmed weapon without pequena) should still be blocked when agarrado.
      expect(mods.blockedReason).toBeTruthy();
    });

    it("incapacitating conditions (inconsciente/atordoado/paralisado/moribundo) block attacks", () => {
      for (const status of ["inconsciente", "atordoado", "paralisado", "moribundo"]) {
        const mods = getRollModifiersFromContext({
          attrKey: "fisico",
          skillKey: "luta",
          actorConditions: new Set([status]),
          isAttack: true,
          attackType: "melee"
        });
        expect(mods.blockedReason).toBeTruthy();
      }
    });

    it("allows pequena weapon while agarrado with -1 step penalty", () => {
      const mods = getRollModifiersFromContext({
        attrKey: "fisico",
        skillKey: "luta",
        actorConditions: new Set(["agarrado"]),
        isAttack: true,
        attackType: "melee",
        weaponTraits: ["pequena"]
      });
      expect(mods.blockedReason).toBeNull();
      expect(mods.stepReductions).toBe(1);
    });
  });

  describe("shiftDieStep & shiftPavorDie (src/rules/constants.ts)", () => {
    it("documents shiftPavorDie(4, -1) returning 0 (causes Controlar UI to show d0)", () => {
      expect(shiftPavorDie(4, -1)).toBe(0);
    });

    it("handles d20 multi-step downgrade and NaN safely", () => {
      expect(shiftDieStep(20, -2)).toBe(10);
      expect(shiftDieStep(Number.NaN, 1)).toBe(6);
    });
  });

  describe("Alcance, Área, Duração & Sustentando (Playtest Gamma p. 55–56)", () => {
    it("registers sustentando in CONDITION_MAP with valid Foundry icon", () => {
      expect(CONDITION_MAP.sustentando).toBeDefined();
      expect(CONDITION_MAP.sustentando.name).toBe("Sustentando");
      expect(CONDITION_MAP.sustentando.img).toMatch(/^icons\/.*\.webp$/);
    });

    it("registers all 17 damage, paranormal element, and firearm immunities with WebP icons", () => {
      const expectedIds = [
        ...DAMAGE_TYPES.map((dt) => `imune-dano-${dt}`),
        ...ELEMENTS.filter((el) => el !== "mundano").map((el) => `imune-elem-${el}`),
        "imune-armas-de-fogo"
      ];
      expect(expectedIds).toHaveLength(17);
      for (const id of expectedIds) {
        expect(CONDITION_MAP[id], `missing ${id}`).toBeDefined();
        expect(CONDITION_MAP[id].isImmunity).toBe(true);
        expect(CONDITION_MAP[id].img).toMatch(/^icons\/.*\.webp$/);
      }
    });

    it("blocks damage when immune by type or paranormal element, unless Perda direta", () => {
      const byType = calculateDamageApplication({
        amount: 12,
        damageType: "fogo",
        immuneDamageTypes: ["fogo"],
        targetResource: { value: 20, max: 20, temp: 0 }
      });
      expect(byType.immune).toBe(true);
      expect(byType.finalDamage).toBe(0);
      expect(byType.newValue).toBe(20);

      const byElem = calculateDamageApplication({
        amount: 10,
        damageType: "corte",
        element: "sangue",
        immuneElements: ["sangue"],
        targetResource: { value: 20, max: 20, temp: 0 }
      });
      expect(byElem.immune).toBe(true);
      expect(byElem.finalDamage).toBe(0);

      const byLoss = calculateDamageApplication({
        amount: 7,
        damageType: "fogo",
        element: "sangue",
        isLoss: true,
        immuneDamageTypes: ["fogo"],
        immuneElements: ["sangue"],
        targetResource: { value: 20, max: 20, temp: 0 }
      });
      expect(byLoss.immune).toBe(false);
      expect(byLoss.finalDamage).toBe(7);
      expect(byLoss.newValue).toBe(13);
    });

    it("deduplicates single and array condition IDs via collectConditionIds", () => {
      expect(collectConditionIds("caido", ["agarrado", "caido", "", "fustigado"])).toEqual([
        "agarrado",
        "caido",
        "fustigado"
      ]);
      expect(collectConditionIds("atordoado", [])).toEqual(["atordoado"]);
      expect(collectConditionIds("", [])).toEqual([]);
    });

    it("normalizes legacy alcance strings cleanly", () => {
      expect(normalizeAlcanceKey("Pessoal")).toBe("pessoal");
      expect(normalizeAlcanceKey("Toque")).toBe("pessoal");
      expect(normalizeAlcanceKey("Curto")).toBe("curto");
      expect(normalizeAlcanceKey("Longo (~100m)")).toBe("longo");
      expect(normalizeAlcanceKey("Ilimitado")).toBe("ilimitado");
      expect(normalizeAlcanceKey("")).toBe("curto");
    });

    it("normalizes duration strings and formats labels", () => {
      expect(normalizeDuracaoTipo("Instantâneo")).toBe("instantaneo");
      expect(normalizeDuracaoTipo("Sustentado")).toBe("sustentado");
      expect(normalizeDuracaoTipo("3 rodadas")).toBe("rodadas");
      expect(normalizeDuracaoTipo("Cena")).toBe("cena");
      expect(normalizeDuracaoTipo("Ciclo Curto")).toBe("ciclo-curto");
      expect(normalizeDuracaoTipo("Ciclo Longo")).toBe("ciclo-longo");
      expect(normalizeDuracaoTipo("Permanente")).toBe("permanente");
      expect(formatDuracaoLabel("rodadas", 1)).toBe("1 rodada");
      expect(formatDuracaoLabel("rodadas", 3)).toBe("3 rodadas");
      expect(formatDuracaoLabel("sustentado", 1, 1, "PD")).toBe("Sustentado (1 PD/rod.)");
      expect(formatDuracaoLabel("sustentado", 1, 2, "PV")).toBe("Sustentado (2 PV/rod.)");
    });

    it("includes all 4 Foundry MeasuredTemplate area shapes", () => {
      expect(AREA_SHAPES).toEqual(["circle", "cone", "ray", "rect"]);
    });
  });
});
