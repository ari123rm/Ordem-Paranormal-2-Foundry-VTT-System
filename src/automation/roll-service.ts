import {
  ALCANCE_INFO,
  AREA_SHAPE_INFO,
  ATTRIBUTE_LABELS,
  CONFUSED_TABLE,
  CRITICAL_FAILURE_TABLE,
  DAMAGE_TYPE_LABELS,
  ELEMENT_LABELS,
  INJURY_TABLE,
  MANEUVERS,
  PURSUER_ACTIONS_TABLE,
  SKILL_MAP,
  SYSTEM_ID,
  TRAUMA_TABLE,
  collectConditionIds,
  formatDuracaoLabel,
  normalizeAlcanceKey,
  normalizeDuracaoTipo,
  shiftDieStep,
  shiftPavorDie,
  type AlcanceKey,
  type AlvoTipo,
  type AreaShape,
  type AttributeKey,
  type DamageType,
  type DuracaoTipo,
  type ElementType,
  type ManeuverKey,
  type SkillKey,
  type WeaponTraitKey
} from "../rules/constants";
import { getRollModifiersFromContext } from "../rules/condition-engine";
import {
  calculateAttackDamage,
  clampNumericModifiers,
  clampStepModifiers,
  computeSaveDT,
  evaluateTest,
  type EvaluatedTestResult
} from "../rules/roll-engine";
import { lookupTableEntry } from "../rules/damage-engine";
import {
  escapeHtml,
  getActorActiveStatuses,
  getUserTargetActors
} from "../integrations/foundry-helpers";
import { playCombatAnimation, showScrollingText } from "../integrations/animations";
import { getSystemSetting } from "../settings";
import { getChatImage } from "../sheets/components/actor-sheet/ChatHelpers";
import { RollDialog } from "../sheets/components/actor-sheet/RollDialog";
import { RajadaDialog } from "../sheets/components/actor-sheet/RajadaDialog";
import {
  applyCondition,
  applySustainedEffect,
  endSustainedEffect,
  removeCondition
} from "./condition-service";
import { applyDamageToActor, applyHealingToActor, applySequelaEffect } from "./damage-service";
import {
  DAMAGE_TYPE_FA,
  getItemChatIcon,
  renderCardFooter,
  renderCardHeader,
  renderCollapsibleDesc,
  renderDamageStrip,
  renderEffectTray,
  renderRollStrip,
  renderSummonRow,
  wrapChatCard
} from "./chat-cards";
import { ActivityPickerDialog } from "../sheets/components/actor-sheet/ActivityPickerDialog";
import {
  callOp2Hook,
  getActorSystem,
  getItemSystem,
  type EffectDurationMeta,
  type ItemActivity,
  type ItemCost,
  type Op2ActorLike,
  type Op2ChatFlags,
  type Op2ItemLike,
  type RollDialogResult,
  type ThreatAction
} from "../types/models";

async function waitDice3d(message: ChatMessage.Implementation | undefined): Promise<void> {
  const dice3d = (
    game as unknown as {
      dice3d?: { waitFor3DAnimationByMessageID?: (id: string) => Promise<void> };
    }
  ).dice3d;
  if (!message?.id || !dice3d?.waitFor3DAnimationByMessageID) return;
  try {
    await dice3d.waitFor3DAnimationByMessageID(message.id);
  } catch {
    // Non-fatal
  }
}

function extractItemEffectsPayload(
  item: Op2ItemLike
): NonNullable<Op2ChatFlags["itemEffects"]> {
  const effects = Array.from(item.effects?.values?.() ?? []).filter((e) => !e.disabled);
  return effects.map((e) => {
    const obj = (e as unknown as { toObject?: () => Record<string, unknown> }).toObject?.() ?? {
      name: e.name,
      img: e.img,
      description: (e as unknown as { description?: string }).description ?? "",
      statuses: Array.from(e.statuses ?? [])
    };
    const desc = String(
      (obj as { description?: string }).description ?? ""
    )
      .replace(/<[^>]+>/g, "")
      .trim();
    return {
      name: String(e.name ?? "Efeito"),
      img: String(e.img ?? "icons/svg/aura.svg"),
      description: desc,
      effectData: obj
    };
  });
}

export async function postCombatActionCard(
  actor: Op2ActorLike,
  params: {
    title: string;
    subtitle: string;
    description: string;
    conditionId?: string;
  }
): Promise<void> {
  const themeColor = getActorSystem(actor).themeColor || "#c52222";
  const actorImg = getChatImage(actor);
  const flags: Op2ChatFlags = {
    kind: "info",
    ...(params.conditionId ? { conditionToApply: params.conditionId } : {})
  };
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: wrapChatCard(
      `
        ${renderCardHeader({ img: actorImg, title: params.title, subtitle: params.subtitle })}
        ${renderCollapsibleDesc(params.description, "Detalhes")}
        ${renderEffectTray(params.conditionId)}
      `,
      themeColor
    ),
    flags: { [SYSTEM_ID]: flags }
  } as never);
}

async function executeRollFormula(
  attrDie: number,
  attrLabel: string,
  skillDie: number | null,
  skillLabel: string,
  bonusDice: number[],
  pavorDie: number,
  pavorMode: "normal" | "controlar" | "abracar"
): Promise<{
  roll: Roll;
  testRolls: { label: string; die: number; value: number; isBonus?: boolean }[];
  pavorRoll: { die: number; value: number } | null;
}> {
  const parts: string[] = [`1d${attrDie}[${attrLabel}]`];
  if (skillDie !== null) parts.push(`1d${skillDie}[${skillLabel}]`);
  const limitedBonus = bonusDice.filter((d) => d > 0).slice(0, 2);
  limitedBonus.forEach((d, idx) => parts.push(`1d${d}[BÔNUS ${idx + 1}]`));

  const effectivePavorDie =
    pavorDie > 0
      ? pavorMode === "controlar"
        ? shiftPavorDie(pavorDie as 0 | 4 | 6 | 8 | 10 | 12, -1)
        : pavorDie
      : 0;

  if (effectivePavorDie > 0) {
    parts.push(`1d${effectivePavorDie}[PAVOR]`);
  }

  const roll = new Roll(parts.join(" + "));
  await roll.evaluate();

  const dieTerms = roll.dice;
  let cursor = 0;
  const testRolls: { label: string; die: number; value: number; isBonus?: boolean }[] = [];

  const attrTerm = dieTerms[cursor++];
  if (attrTerm) {
    testRolls.push({
      label: attrLabel,
      die: attrTerm.faces ?? attrDie,
      value: attrTerm.results?.[0]?.result ?? 1
    });
  }

  if (skillDie !== null && dieTerms[cursor]) {
    const skillTerm = dieTerms[cursor++];
    testRolls.push({
      label: skillLabel,
      die: skillTerm.faces ?? skillDie,
      value: skillTerm.results?.[0]?.result ?? 1
    });
  }

  for (let i = 0; i < limitedBonus.length && cursor < dieTerms.length; i++) {
    const bt = dieTerms[cursor++];
    testRolls.push({
      label: `Bônus ${i + 1}`,
      die: bt.faces ?? limitedBonus[i],
      value: bt.results?.[0]?.result ?? 1,
      isBonus: true
    });
  }

  let pavorRoll: { die: number; value: number } | null = null;
  if (effectivePavorDie > 0 && cursor < dieTerms.length) {
    const pt = dieTerms[cursor++];
    pavorRoll = {
      die: pt.faces ?? effectivePavorDie,
      value: pt.results?.[0]?.result ?? 1
    };
  }

  return { roll, testRolls, pavorRoll };
}

export interface RollTestOptions {
  skillName: string;
  skillKey?: SkillKey | null;
  baseAttrKey: AttributeKey;
  skillValue: number | null;
  dtOverride?: number | null;
  bonusDicePreset?: number[];
  stepModPreset?: number;
  numericModPreset?: number;
  isExtended?: boolean;
  skipDialog?: boolean;
  onEvaluated?: (result: EvaluatedTestResult) => Promise<void> | void;
}

function isWearingUnproficientArmor(actor: Op2ActorLike): boolean {
  if (actor.type !== "character") return false;
  const actorSys = getActorSystem(actor);
  return Array.from(actor.items.values()).some((i) => {
    if (i.type !== "protecao") return false;
    const pSys = getItemSystem(i);
    if (!pSys.vestido || pSys.treinamento === "simples") return false;
    const mapKey =
      pSys.treinamento === "historicas"
        ? "vestuarioHistorico"
        : pSys.treinamento === "taticas"
          ? "vestuarioTatico"
          : "vestuarioPesado";
    return !actorSys.treinamentos?.[mapKey];
  });
}

export async function rollTest(actor: Op2ActorLike, options: RollTestOptions): Promise<EvaluatedTestResult | null> {
  const actorSys = getActorSystem(actor);
  const isCharacter = actor.type === "character";
  const statuses = getActorActiveStatuses(actor);
  const derived = actor.op2Derived;

  const autoMods = getRollModifiersFromContext({
    attrKey: options.baseAttrKey,
    skillKey: options.skillKey ?? null,
    actorConditions: statuses,
    armorUnproficient: isWearingUnproficientArmor(actor),
    overloaded: isCharacter ? derived?.encumbrance?.isOverloaded : false,
    attrPenalties: isCharacter ? derived?.attrPenalties : undefined,
    skillPenalties: isCharacter ? derived?.skillPenalties : undefined
  });

  const clampedAutoSteps = clampStepModifiers(
    autoMods.stepIncreases + Math.max(0, options.stepModPreset ?? 0),
    autoMods.stepReductions + Math.max(0, -(options.stepModPreset ?? 0))
  );
  const clampedAutoNum = clampNumericModifiers(
    autoMods.numericBonuses + Math.max(0, options.numericModPreset ?? 0),
    autoMods.numericPenalties + Math.max(0, -(options.numericModPreset ?? 0))
  );

  let dialogRes: RollDialogResult | null;
  if (options.skipDialog) {
    const attrDie =
      derived?.effectiveAttrs?.[options.baseAttrKey] ??
      actorSys.atributos[options.baseAttrKey] ??
      6;
    dialogRes = {
      selectedAttrKey: options.baseAttrKey,
      finalAttrValue: attrDie,
      finalSkillValue: options.skillValue,
      bonusDice: [...(options.bonusDicePreset ?? []), ...autoMods.bonusDice].slice(0, 2),
      stepMod: clampedAutoSteps.netSteps,
      numericMod: clampedAutoNum.netMod,
      pavorMode: "normal",
      dt: options.dtOverride ?? null
    };
  } else {
    dialogRes = await RollDialog.prompt({
      actor,
      skillName: options.skillName,
      initialAttrKey: options.baseAttrKey,
      initialSkillValue: options.skillValue,
      initialDt: options.dtOverride ?? null,
      initialBonusDice: [...(options.bonusDicePreset ?? []), ...autoMods.bonusDice].slice(0, 2),
      initialStepMod: clampedAutoSteps.netSteps,
      initialNumericMod: clampedAutoNum.netMod,
      modifierReasons: autoMods.reasons,
      pavorDie: isCharacter ? (actorSys.pavor ?? 0) : 0,
      isAttack: false
    });
  }
  if (!dialogRes) return null;

  const attrKey = dialogRes.selectedAttrKey;
  const attrLabel = ATTRIBUTE_LABELS[attrKey] ?? attrKey;
  const pavorDie = isCharacter ? (actorSys.pavor ?? 0) : 0;

  // Pay PD cost for Controlar / Abraçar Pavor before rolling (p. 61)
  if (pavorDie > 0 && dialogRes.pavorMode === "controlar") {
    if (actorSys.pd.value < 1) {
      ui.notifications?.warn("PD insuficiente para Controlar o Pavor (custa 1 PD).");
      return null;
    }
    await actor.update({ system: { pd: { value: actorSys.pd.value - 1 } } } as never);
    showScrollingText(actor, "-1 PD (Controlar Pavor)", "#ce93d8");
  } else if (pavorDie > 0 && dialogRes.pavorMode === "abracar") {
    if (actorSys.pd.value < 5) {
      ui.notifications?.warn("PD insuficiente para Abraçar o Pavor (custa 5 PD).");
      return null;
    }
    await actor.update({ system: { pd: { value: actorSys.pd.value - 5 } } } as never);
    showScrollingText(actor, "-5 PD (Abraçar Pavor)", "#ce93d8");
  }

  // Threat phase bonus die (e.g., +d4 / +d6 / +d8)
  const threatBonusDie =
    actor.type === "ameaca" ? (actor.op2Derived?.activePhaseBonusDie ?? 0) : 0;
  const bonusDice = [
    ...dialogRes.bonusDice,
    ...(threatBonusDie > 0 ? [threatBonusDie] : [])
  ].slice(0, 2);

  const { roll, testRolls, pavorRoll } = await executeRollFormula(
    dialogRes.finalAttrValue,
    attrLabel.toUpperCase(),
    dialogRes.finalSkillValue,
    options.skillName.toUpperCase(),
    bonusDice,
    pavorDie,
    dialogRes.pavorMode
  );

  const evaluated = evaluateTest({
    testRolls,
    pavorRoll,
    pavorMode: dialogRes.pavorMode,
    numericMod: dialogRes.numericMod,
    dt: dialogRes.dt,
    isExtended: options.isExtended
  });

  if (evaluated.pavorCleared && isCharacter && actorSys.pavor > 0) {
    await actor.update({ system: { pavor: 0 } } as never);
    showScrollingText(actor, "PAVOR SUPERADO!", "#66bb6a");
  }

  const themeColor = actorSys.themeColor || "#c52222";
  const actorImg = getChatImage(actor);
  const subtitle = dialogRes.finalSkillValue
    ? `${attrLabel} + ${options.skillName}`
    : `${attrLabel} Puro`;

  const flavor = wrapChatCard(
    `
      ${renderCardHeader({ img: actorImg, title: options.skillName, subtitle })}
      ${renderRollStrip(evaluated, actor.uuid)}
    `,
    themeColor
  );

  const msg = await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    flavor,
    rolls: [roll],
    content: String(evaluated.total),
    flags: { [SYSTEM_ID]: { kind: "test" } }
  } as never);

  await waitDice3d(msg);
  callOp2Hook("op2.rollTest", { actor, options, result: evaluated, message: msg });
  if (options.onEvaluated) await options.onEvaluated(evaluated);
  return evaluated;
}

export async function rollWeaponAttack(
  actor: Op2ActorLike,
  weapon: Op2ItemLike,
  opts: { useRajada?: boolean; range?: "short" | "long" } = {}
): Promise<void> {
  const sys = getItemSystem(weapon);
  const actorSys = getActorSystem(actor);
  const isRanged = sys.proposito === "distancia";
  const defaultSkill: SkillKey = isRanged ? "pontaria" : "luta";
  const customSkill = sys.pericia && SKILL_MAP[sys.pericia as SkillKey] ? (sys.pericia as SkillKey) : null;
  const skillKey: SkillKey = customSkill ?? defaultSkill;
  const skillData = actorSys.pericias[skillKey];
  const baseAttrKey: AttributeKey =
    (skillData?.base as AttributeKey) ?? SKILL_MAP[skillKey]?.defaultBase ?? "fisico";
  const traits = new Set<WeaponTraitKey>(sys.tracos ?? []);
  const hasDisparo = traits.has("disparo");
  const isFirearm = traits.has("fogo");
  const isPungente = traits.has("pungente");
  const critThreshold = traits.has("certeira") ? 5 : 6;
  const isCharacter = actor.type === "character";

  // Check ammo
  if (hasDisparo && sys.municao.max > 0) {
    const needed = opts.useRajada ? 10 : 1;
    if (sys.municao.value < needed) {
      ui.notifications?.warn(
        `Munição insuficiente para ${weapon.name}! (${sys.municao.value}/${needed})`
      );
      return;
    }
  }

  const targets = getUserTargetActors();
  const primaryTarget = targets[0] ?? null;
  const targetStatuses = primaryTarget ? getActorActiveStatuses(primaryTarget) : new Set<string>();
  const actorStatuses = getActorActiveStatuses(actor);

  const weaponUnproficient =
    isCharacter &&
    sys.treinamento !== "simples" &&
    !actorSys.treinamentos?.[sys.treinamento];

  const armorUnproficient = isWearingUnproficientArmor(actor);
  const isUnarmed =
    (weapon.name ?? "").toLowerCase().includes("soco") ||
    (weapon.name ?? "").toLowerCase().includes("desarmado");

  const autoMods = getRollModifiersFromContext({
    attrKey: baseAttrKey,
    skillKey,
    actorConditions: actorStatuses,
    targetConditions: targetStatuses,
    isAttack: true,
    isUnarmed,
    attackType: isRanged ? "ranged" : "melee",
    range: opts.range ?? "short",
    weaponTraits: sys.tracos ?? [],
    weaponUnproficient,
    armorUnproficient,
    overloaded: isCharacter ? actor.op2Derived?.encumbrance?.isOverloaded : false,
    usingAimedBonus: isRanged && actorStatuses.has("mirando"),
    usingFintadoBonus: actorStatuses.has("fintado"),
    attrPenalties: isCharacter ? actor.op2Derived?.attrPenalties : undefined,
    skillPenalties: isCharacter ? actor.op2Derived?.skillPenalties : undefined
  });

  if (autoMods.blockedReason) {
    ui.notifications?.warn(autoMods.blockedReason);
    return;
  }

  const clampedSteps = clampStepModifiers(autoMods.stepIncreases, autoMods.stepReductions);
  const clampedNum = clampNumericModifiers(autoMods.numericBonuses, autoMods.numericPenalties);
  const baseDT = 7 + autoMods.dtModifier;

  const dialogRes = await RollDialog.prompt({
    actor,
    skillName: `Ataque: ${weapon.name}`,
    initialAttrKey: baseAttrKey,
    initialSkillValue: skillData?.value ?? 4,
    initialDt: baseDT,
    initialBonusDice: autoMods.bonusDice.slice(0, 2),
    initialStepMod: clampedSteps.netSteps,
    initialNumericMod: clampedNum.netMod,
    modifierReasons: autoMods.reasons,
    pavorDie: isCharacter ? (actorSys.pavor ?? 0) : 0,
    isAttack: true,
    isRanged,
    weaponTraits: sys.tracos ?? [],
    initialRange: opts.range ?? "short",
    initialUseRajada: Boolean(opts.useRajada)
  });
  if (!dialogRes) return;

  // Validate Pavor PD cost BEFORE deducting ammo so a failed check never wastes ammo
  const pavorDie = isCharacter ? (actorSys.pavor ?? 0) : 0;
  const pavorPdCost =
    pavorDie > 0 && dialogRes.pavorMode === "controlar"
      ? 1 + (actorStatuses.has("alquebrado") ? 1 : 0)
      : pavorDie > 0 && dialogRes.pavorMode === "abracar"
        ? 5 + (actorStatuses.has("alquebrado") ? 1 : 0)
        : 0;
  if (pavorPdCost > 0 && actorSys.pd.value < pavorPdCost) {
    ui.notifications?.warn(`PD insuficiente para essa ação de Pavor (custa ${pavorPdCost} PD).`);
    return;
  }

  // Pay Rajada / Disparo ammo
  const ammoSpent = dialogRes.useRajada ? 10 : hasDisparo && sys.municao.max > 0 ? 1 : 0;
  if (ammoSpent > 0) {
    if (sys.municao.value < ammoSpent) {
      ui.notifications?.warn(`Munição insuficiente (${sys.municao.value}/${ammoSpent}).`);
      return;
    }
    await weapon.update({ system: { municao: { value: sys.municao.value - ammoSpent } } } as never);
  }

  if (pavorPdCost > 0) {
    await actor.update({ system: { pd: { value: actorSys.pd.value - pavorPdCost } } } as never);
    showScrollingText(actor, `-${pavorPdCost} PD (Pavor)`, "#ce93d8");
  }

  // Re-evaluate DT if user changed range in dialog
  let finalDT = dialogRes.dt ?? 7;
  if (isRanged && dialogRes.range === "long" && (opts.range ?? "short") === "short") {
    finalDT += 3;
  } else if (isRanged && dialogRes.range === "short" && (opts.range ?? "short") === "long") {
    finalDT = Math.max(7, finalDT - 3);
  }

  // Apply interactive step toggles (invertLethality / useAlongada) with overflow & +2 cap awareness
  let finalAttrDie = dialogRes.finalAttrValue;
  let finalSkillDie = dialogRes.finalSkillValue;
  const effectiveSteps = clampStepModifiers(
    Math.max(0, dialogRes.stepMod) + (dialogRes.useAlongada ? 1 : 0),
    Math.max(0, -dialogRes.stepMod) + (dialogRes.invertLethality ? 2 : 0)
  );
  const toggleDelta = effectiveSteps.netSteps - dialogRes.stepMod;
  if (toggleDelta !== 0) {
    const dir = toggleDelta > 0 ? 1 : -1;
    let rem = Math.abs(toggleDelta);
    while (rem > 0) {
      const nextA = shiftDieStep(finalAttrDie, dir);
      if (nextA !== finalAttrDie) {
        finalAttrDie = nextA;
      } else if (finalSkillDie !== null) {
        const nextS = shiftDieStep(finalSkillDie, dir);
        if (nextS !== finalSkillDie) finalSkillDie = nextS;
        else break;
      } else {
        break;
      }
      rem--;
    }
  }

  const attrLabel = ATTRIBUTE_LABELS[dialogRes.selectedAttrKey] ?? dialogRes.selectedAttrKey;
  const { roll, testRolls, pavorRoll } = await executeRollFormula(
    finalAttrDie,
    attrLabel.toUpperCase(),
    finalSkillDie,
    SKILL_MAP[skillKey].label.toUpperCase(),
    dialogRes.bonusDice,
    pavorDie,
    dialogRes.pavorMode
  );

  const evaluated = evaluateTest({
    testRolls,
    pavorRoll,
    pavorMode: dialogRes.pavorMode,
    numericMod: dialogRes.numericMod,
    dt: finalDT,
    critThreshold,
    isAttack: true
  });

  if (evaluated.pavorCleared && isCharacter && actorSys.pavor > 0) {
    await actor.update({ system: { pavor: 0 } } as never);
    showScrollingText(actor, "PAVOR SUPERADO!", "#66bb6a");
  }

  // Interactive Rajada push-your-luck d4 roller if attack hit
  let rajadaRolls: number[] = [];
  if (dialogRes.useRajada && evaluated.isSuccess) {
    rajadaRolls = await RajadaDialog.prompt({
      weaponName: weapon.name,
      baseDamage: (evaluated.isCrit ? evaluated.ra + evaluated.ra2 : evaluated.ra) + (sys.danoMod ?? 0)
    });
  }

  // Cruel extra 1d6 on crit (only when hit succeeded!)
  let cruelBonus = 0;
  let cruelRoll: Roll | null = null;
  if (evaluated.isCrit && evaluated.isSuccess && traits.has("cruel")) {
    cruelRoll = await new Roll("1d6").evaluate();
    cruelBonus = cruelRoll.total ?? 0;
  }

  const isNonLethal = dialogRes.invertLethality ? !sys.naoLetal : Boolean(sys.naoLetal);
  const dmg = calculateAttackDamage({
    ra: evaluated.ra,
    ra2: evaluated.ra2,
    isCrit: evaluated.isCrit,
    weaponMod: sys.danoMod ?? 0,
    adaptableTwoHanded: dialogRes.adaptableTwoHanded,
    cruelBonus,
    rajadaRolls
  });

  const hitSuccess = Boolean(evaluated.isSuccess && !dmg.rajadaMissed);
  const dmgType: DamageType = (sys.danoTipo as DamageType) || "impacto";
  const dmgElem: ElementType = (sys.danoElemento as ElementType) || "mundano";
  const targetUuids = targets.map((t) => t.uuid);

  const flags: Op2ChatFlags = {
    kind: "attack",
    attack: {
      attackerUuid: actor.uuid,
      attackTotal: evaluated.total,
      attackRa: evaluated.ra,
      attackType: isRanged ? "ranged" : "melee",
      targetUuids
    }
  };

  const weaponItemEffects = extractItemEffectsPayload(weapon);
  const weaponCondIds = collectConditionIds(sys.aplicaCondicao, sys.aplicaCondicoes);
  if (hitSuccess && weaponItemEffects.length > 0) {
    flags.itemEffects = weaponItemEffects;
  }
  if (hitSuccess && weaponCondIds.length > 0) {
    flags.conditionToApply = weaponCondIds[0];
    flags.conditionsToApply = weaponCondIds;
  }

  if (hitSuccess && dmg.total > 0) {
    flags.damage = {
      amount: dmg.total,
      damageType: dmgType,
      element: dmgElem,
      isFirearm,
      isPungente,
      isNonLethal,
      targetUuids,
      label: weapon.name,
      sourceActorUuid: actor.uuid
    };
  }

  const dmgBreakdown = hitSuccess
    ? `${evaluated.isCrit ? `RA ${evaluated.ra} + RA2 ${evaluated.ra2}` : `RA ${evaluated.ra}`}${
        sys.danoMod ? ` + ${sys.danoMod}` : ""
      }${dmg.adaptableBonus ? " + 1 (Adapt.)" : ""}${dmg.cruelBonus ? ` + ${dmg.cruelBonus} (Cruel)` : ""}${
        dmg.rajadaSum ? ` + ${dmg.rajadaSum} (Rajada: ${rajadaRolls.join(",")})` : ""
      }`
    : dmg.rajadaMissed
      ? `RAJADA PERDEU! (Rolou 1 em [${rajadaRolls.join(", ")}])`
      : "Ataque errou";

  const themeColor = actor.system.themeColor || "#c52222";
  const dmgBtns: string[] = [];
  if (hitSuccess && dmg.total > 0) {
    dmgBtns.push(
      `<button type="button" class="op2-btn op2-btn-xs op2-btn-danger" data-op2-action="apply-damage" title="Aplicar dano completo">${dmg.total}</button>`,
      `<button type="button" class="op2-btn op2-btn-xs op2-btn-muted" data-op2-action="apply-damage-half" title="Aplicar metade">½</button>`,
      `<button type="button" class="op2-btn op2-btn-xs op2-btn-muted" data-op2-action="apply-damage-pa" title="Alvo gasta 1 PA (-10)">PA</button>`
    );
  }
  const extraBtns: string[] = [];
  if (targets.length > 0) {
    extraBtns.push(
      `<button type="button" class="op2-btn op2-btn-sm op2-btn-secondary" data-op2-action="roll-defense"><i class="fas fa-shield-alt"></i> Defender-se</button>`
    );
  }

  const flavor = wrapChatCard(
    `
      ${renderCardHeader({
        img: getItemChatIcon(weapon, "icons/weapons/swords/sword-broad-steel.webp"),
        title: weapon.name,
        subtitle: `${SKILL_MAP[skillKey]?.label ?? skillKey}${isNonLethal ? " · Não-Letal" : ""}${targets.length ? ` → ${targets.map((t) => t.name).join(", ")}` : ""}`,
        badge: isRanged ? "Distância" : "Corpo a Corpo"
      })}
      ${renderRollStrip({ ...evaluated, isSuccess: hitSuccess }, actor.uuid)}
      ${renderDamageStrip({
        icon: DAMAGE_TYPE_FA[dmgType] ?? "fa-burst",
        valueText: hitSuccess
          ? `${dmg.total} ${DAMAGE_TYPE_LABELS[dmgType]}${dmgElem !== "mundano" ? ` (${ELEMENT_LABELS[dmgElem]})` : ""}`
          : dmg.rajadaMissed
            ? "ERRO (RAJADA)"
            : "ERRO",
        detail: dmgBreakdown,
        tone: hitSuccess ? "hit" : "miss",
        buttonsHtml: dmgBtns.join("")
      })}
      ${renderCollapsibleDesc(sys.description, "Descrição")}
      ${hitSuccess ? renderEffectTray(weaponCondIds, weaponItemEffects) : ""}
      ${extraBtns.length > 0 ? `<div class="op2-card-actions">${extraBtns.join("")}</div>` : ""}
      ${renderCardFooter([
        { icon: "fa-ruler", text: ALCANCE_INFO[normalizeAlcanceKey(sys.alcance)].label },
        ...(isRanged && sys.municao?.max > 0
          ? [{ icon: "fa-bullseye", text: `${Math.max(0, sys.municao.value - ammoSpent)}/${sys.municao.max}` }]
          : [])
      ])}
    `,
    themeColor
  );

  const msgRolls = cruelRoll ? [roll, cruelRoll] : [roll];
  const msg = await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    flavor,
    rolls: msgRolls,
    content: String(evaluated.total),
    flags: { [SYSTEM_ID]: flags }
  } as never);

  await waitDice3d(msg);

  // Trigger VFX after 3D dice land
  void playCombatAnimation({
    sourceActor: actor,
    targetActors: targets,
    item: weapon,
    element: dmgElem,
    isRanged,
    isCrit: evaluated.isCrit
  });

  // Auto-apply damage if configured and targets are present
  if (
    hitSuccess &&
    dmg.total > 0 &&
    targets.length > 0 &&
    getSystemSetting<"manual" | "auto">("autoApplyDamage", "manual") === "auto"
  ) {
    for (const target of targets) {
      await applyDamageToActor(target, {
        amount: dmg.total,
        damageType: dmgType,
        element: dmgElem,
        isFirearm,
        isPungente,
        isNonLethal,
        label: weapon.name,
        sourceMessageId: msg?.id ?? undefined
      });
    }
  }
}

export async function rollManeuver(
  actor: Op2ActorLike,
  maneuverKey: ManeuverKey
): Promise<void> {
  const mDef = MANEUVERS.find((m) => m.key === maneuverKey);
  if (!mDef) return;
  const targets = getUserTargetActors();
  const actorSys = getActorSystem(actor);
  const equippedWeapon = Array.from(actor.items.values()).find(
    (i) => i.type === "arma" && getItemSystem(i).equipado
  );
  const weaponTraits = (equippedWeapon ? getItemSystem(equippedWeapon).tracos ?? [] : []) as WeaponTraitKey[];

  const skillData = actorSys.pericias.luta;
  const baseAttrKey = (skillData.base as AttributeKey) ?? "fisico";
  const autoMods = getRollModifiersFromContext({
    attrKey: baseAttrKey,
    skillKey: "luta",
    actorConditions: getActorActiveStatuses(actor),
    isAttack: true,
    attackType: "melee",
    isManeuver: true,
    weaponTraits
  });

  const clampedSteps = clampStepModifiers(autoMods.stepIncreases, autoMods.stepReductions);
  const clampedNum = clampNumericModifiers(autoMods.numericBonuses, autoMods.numericPenalties);

  const result = await rollTest(actor, {
    skillName: `Manobra: ${mDef.label}`,
    skillKey: "luta",
    baseAttrKey,
    skillValue: skillData.value,
    bonusDicePreset: autoMods.bonusDice,
    stepModPreset: clampedSteps.netSteps,
    numericModPreset: clampedNum.netMod
  });
  if (!result) return;

  const condMap: Partial<Record<ManeuverKey, string>> = {
    agarrar: "agarrado",
    derrubar: "caido"
  };

  const flags: Op2ChatFlags = {
    kind: "maneuver",
    maneuver: {
      maneuverKey,
      attackerUuid: actor.uuid,
      attackTotal: result.total,
      attackRa: result.ra,
      rb: result.rb,
      targetUuids: targets.map((t) => t.uuid)
    },
    conditionToApply: condMap[maneuverKey]
  };

  const buttons: string[] = [];
  if (maneuverKey === "derrubar") {
    buttons.push(
      `<button type="button" class="op2-btn op2-btn-sm op2-btn-danger" data-op2-action="apply-maneuver-rb" data-rb="${result.rb}">Margem 5+: ${result.rb} Impacto</button>`
    );
  }

  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: wrapChatCard(
      `
        ${renderCardHeader({
          img: getChatImage(actor),
          title: `Manobra: ${mDef.label}`,
          subtitle: targets.length
            ? `Alvo: ${targets.map((t) => t.name).join(", ")}`
            : "Oposto vs Luta ou Acrobacia",
          badge: `${result.total} (RA ${result.ra})`
        })}
        ${renderCollapsibleDesc(mDef.description, "Regra")}
        ${renderEffectTray(condMap[maneuverKey])}
        ${buttons.length ? `<div class="op2-card-actions">${buttons.join("")}</div>` : ""}
      `,
      actor.system.themeColor || "#c52222"
    ),
    flags: { [SYSTEM_ID]: flags }
  } as never);
}

interface ExecutionSpec {
  title: string;
  subtitle: string;
  description: string;
  alcance: AlcanceKey;
  alvoTipo: AlvoTipo;
  alvoTexto: string;
  areaShape: AreaShape;
  areaSize: number;
  areaWidth: number;
  areaAngle: number;
  criacaoActorUuid: string;
  criacaoActorName: string;
  criacaoActorImg: string;
  duracaoTipo: DuracaoTipo;
  duracaoValor: number;
  sustentadoCustoValor: number;
  sustentadoCustoTipo: "PD" | "PV";
  costs: ItemCost[];
  danoFormula: string;
  danoTipo: DamageType;
  danoElemento: ElementType;
  isPerda: boolean;
  curaFormula: string;
  curaRecurso: "pv" | "pd";
  saveAtivo: boolean;
  saveAttrKey: AttributeKey;
  savePericia: SkillKey;
  saveEfeito: "evita" | "parcial" | "metade";
  saveDtFixa: number;
  saveNexImune: number;
  tabelaRolagem: string;
  aplicaCondicao: string;
  aplicaCondicoes: string[];
  aplicaPavor: boolean;
  isSustainedCandidate: boolean;
}

async function executeSpecCard(
  actor: Op2ActorLike,
  item: Op2ItemLike,
  spec: ExecutionSpec
): Promise<void> {
  const sys = getItemSystem(item);
  const actorSys = getActorSystem(actor);
  const warnings: string[] = [];
  const statuses = getActorActiveStatuses(actor);
  const isAlquebrado = statuses.has("alquebrado");
  const targets = getUserTargetActors();
  const targetUuids = targets.map((t) => t.uuid);

  // Uses deduction
  if (sys.uses && sys.uses.max > 0) {
    if (sys.uses.value > 0) {
      await item.update({ system: { uses: { value: sys.uses.value - 1 } } } as never);
    } else {
      warnings.push("Sem usos restantes!");
    }
  }

  // Costs (PD/PV) — Alquebrado adds +1 PD loss (p. 61)
  const costLabels: string[] = [];
  if (spec.costs.length > 0) {
    for (const cost of spec.costs) {
      const key = cost.type.toLowerCase() === "pv" ? "pv" : "pd";
      const extra = key === "pd" && isAlquebrado ? 1 : 0;
      const totalCost = cost.amount + extra;
      costLabels.push(`${totalCost} ${cost.type}${extra ? " (+1 Alquebrado)" : ""}`);
      const currentVal = actorSys[key].value;
      if (currentVal >= totalCost) {
        await actor.update({ system: { [key]: { value: currentVal - totalCost } } } as never);
        showScrollingText(actor, `-${totalCost} ${cost.type}`, key === "pv" ? "#ff5252" : "#ce93d8");
      } else {
        warnings.push(`Sem ${cost.type} suficiente (precisa ${totalCost})!`);
      }
    }
  }

  // Dispatch system auto-roll table when configured without damage/heal/save
  if (spec.tabelaRolagem && !spec.danoFormula && !spec.curaFormula && !spec.saveAtivo) {
    switch (spec.tabelaRolagem) {
      case "algoz":
        await rollPursuerAction(actor);
        return;
      case "falha-critica":
        await rollCriticalFailureTable(actor);
        return;
      case "confuso":
        await rollConfusedTable(actor);
        return;
      case "lesao":
        await rollLesaoTable(actor);
        return;
      case "trauma":
        await rollTraumaTable(actor);
        return;
    }
  }

  // Apply Sustentando automatically on caster if duration is Sustentado
  if (spec.duracaoTipo === "sustentado" && spec.isSustainedCandidate) {
    await applySustainedEffect(actor, {
      abilityName: spec.title,
      itemUuid: item.uuid,
      costAmount: spec.sustentadoCustoValor,
      costType: spec.sustentadoCustoTipo
    });
  }

  // Build effect duration metadata
  const effectDuration: EffectDurationMeta = {
    duracaoTipo: spec.duracaoTipo,
    duracaoValor: spec.duracaoValor,
    sustentadoCustoValor: spec.sustentadoCustoValor,
    sustentadoCustoTipo: spec.sustentadoCustoTipo,
    sourceActorUuid: actor.uuid,
    abilityName: spec.title
  };

  // Optional damage roll
  let damageTotal = 0;
  let damageHtml = "";
  const extraRolls: Roll[] = [];
  const flags: Op2ChatFlags = {
    kind: "ability",
    effectDuration
  };

  if (spec.danoFormula) {
    try {
      const dRoll = await new Roll(spec.danoFormula).evaluate();
      extraRolls.push(dRoll);
      damageTotal = dRoll.total ?? 0;
      flags.damage = {
        amount: damageTotal,
        damageType: spec.danoTipo,
        element: spec.danoElemento,
        isLoss: spec.isPerda,
        targetUuids,
        label: spec.title,
        sourceActorUuid: actor.uuid
      };
      damageHtml = renderDamageStrip({
        icon: DAMAGE_TYPE_FA[spec.danoTipo] ?? "fa-burst",
        valueText: `${damageTotal} ${DAMAGE_TYPE_LABELS[spec.danoTipo]}${spec.danoElemento !== "mundano" ? ` (${ELEMENT_LABELS[spec.danoElemento]})` : ""}`,
        detail: `${spec.danoFormula}${spec.isPerda ? " · Perda direta" : ""}`,
        tone: "hit",
        buttonsHtml: `<button type="button" class="op2-btn op2-btn-xs op2-btn-danger" data-op2-action="apply-damage">Aplicar</button><button type="button" class="op2-btn op2-btn-xs op2-btn-muted" data-op2-action="apply-damage-half">½</button>`
      });
    } catch {
      warnings.push(`Fórmula de dano inválida: ${spec.danoFormula}`);
    }
  }

  // Optional heal roll
  let healHtml = "";
  if (spec.curaFormula) {
    try {
      const hRoll = await new Roll(spec.curaFormula).evaluate();
      extraRolls.push(hRoll);
      const healAmount = hRoll.total ?? 0;
      flags.heal = {
        amount: healAmount,
        resource: spec.curaRecurso,
        targetUuids: targetUuids.length ? targetUuids : [actor.uuid],
        label: spec.title
      };
      healHtml = renderDamageStrip({
        icon: "fa-heart",
        valueText: `+${healAmount} ${spec.curaRecurso.toUpperCase()}`,
        detail: spec.curaFormula,
        tone: "heal",
        buttonsHtml: `<button type="button" class="op2-btn op2-btn-xs op2-btn-success" data-op2-action="apply-heal">Curar</button>`
      });
    } catch {
      warnings.push(`Fórmula de cura inválida: ${spec.curaFormula}`);
    }
  }

  // Metadata footer items (Alcance / Alvo / Área / Duração)
  const footerItems: Array<{ icon: string; text: string }> = [
    { icon: "fa-ruler", text: ALCANCE_INFO[spec.alcance].label }
  ];
  const buttons: string[] = [];

  if (spec.alvoTipo === "area") {
    const shapeInfo = AREA_SHAPE_INFO[spec.areaShape] ?? AREA_SHAPE_INFO.circle;
    footerItems.push({ icon: "fa-draw-polygon", text: `${shapeInfo.label} ${spec.areaSize}m` });
    flags.template = {
      shape: spec.areaShape,
      size: spec.areaSize,
      width: spec.areaWidth,
      angle: spec.areaAngle,
      label: spec.title,
      color: actorSys.themeColor || "#c52222",
      casterUuid: actor.uuid
    };
    buttons.push(
      `<button type="button" class="op2-btn op2-btn-sm op2-btn-secondary" data-op2-action="place-template"><i class="fas fa-draw-polygon"></i> ${escapeHtml(shapeInfo.label)} (${spec.areaSize}m)</button>`
    );
  } else if (spec.alvoTipo === "pessoal") {
    footerItems.push({ icon: "fa-user", text: "Pessoal" });
  } else if (spec.alvoTipo === "alvo" && spec.alvoTexto) {
    footerItems.push({ icon: "fa-crosshairs", text: spec.alvoTexto });
  }

  const durLabel = formatDuracaoLabel(
    spec.duracaoTipo,
    spec.duracaoValor,
    spec.sustentadoCustoValor,
    spec.sustentadoCustoTipo
  );
  footerItems.push({ icon: "fa-clock", text: durLabel });

  // Summon / Criação box
  let summonHtml = "";
  if (spec.alvoTipo === "criacao" && spec.criacaoActorUuid) {
    const summonName = spec.criacaoActorName || "Invocação";
    const summonImg = spec.criacaoActorImg || "icons/svg/mystery-man.svg";
    flags.summon = {
      actorUuid: spec.criacaoActorUuid,
      actorName: summonName,
      actorImg: summonImg,
      casterUuid: actor.uuid,
      label: spec.title
    };
    summonHtml = renderSummonRow({ img: summonImg, name: summonName });
  }

  // Optional Save DT (Playtest Gamma p. 57: DT = Nível + valor do dado do atributo-chave, ou DT fixa)
  let saveHtml = "";
  if (spec.saveAtivo) {
    const attrDie =
      actor.op2Derived?.effectiveAttrs?.[spec.saveAttrKey] ??
      actorSys.atributos[spec.saveAttrKey] ??
      6;
    const dt = spec.saveDtFixa > 0 ? spec.saveDtFixa : computeSaveDT(actorSys.nivel ?? 1, attrDie);
    const condIds = collectConditionIds(spec.aplicaCondicao, spec.aplicaCondicoes);
    flags.save = {
      pericia: spec.savePericia,
      dt,
      efeito: spec.saveEfeito,
      damageAmount: damageTotal || undefined,
      damageType: spec.danoTipo,
      damageElement: spec.danoElemento,
      isLoss: spec.isPerda,
      nexImune: spec.saveNexImune > 0 ? spec.saveNexImune : undefined,
      aplicaCondicao: condIds[0] || undefined,
      aplicaCondicoes: condIds.length ? condIds : undefined,
      aplicaPavor: spec.aplicaPavor,
      label: spec.title
    };
    if (spec.saveNexImune > 0) {
      footerItems.push({ icon: "fa-shield-alt", text: `NEX ${spec.saveNexImune}%+ imune` });
    }
    if (spec.aplicaPavor) {
      footerItems.push({ icon: "fa-ghost", text: "Aplica Pavor" });
    }
    saveHtml = `<button type="button" class="op2-btn op2-btn-sm op2-btn-secondary" data-op2-action="roll-save" title="${escapeHtml(`Resistência: ${SKILL_MAP[spec.savePericia]?.label ?? spec.savePericia} (${spec.saveEfeito})`)}"><i class="fas fa-shield-alt"></i> ${escapeHtml(SKILL_MAP[spec.savePericia]?.label ?? spec.savePericia)} DT ${dt}</button>`;
    buttons.push(saveHtml);
  }

  const itemEffectsPayload = extractItemEffectsPayload(item);
  const specCondIds = collectConditionIds(spec.aplicaCondicao, spec.aplicaCondicoes);
  if (itemEffectsPayload.length > 0) {
    flags.itemEffects = itemEffectsPayload;
  }
  if (specCondIds.length > 0) {
    flags.conditionToApply = specCondIds[0];
    flags.conditionsToApply = specCondIds;
  }

  void playCombatAnimation({
    sourceActor: actor,
    targetActors: targets,
    item,
    element: spec.danoElemento || "mundano"
  });

  const content = wrapChatCard(
    `
      ${renderCardHeader({
        img: getItemChatIcon(item),
        title: spec.title,
        subtitle: spec.subtitle,
        badge: costLabels.length ? costLabels.join(" + ") : undefined
      })}
      ${warnings.length ? `<div class="op2-alert op2-alert-warn"><span><i class="fas fa-exclamation-triangle"></i> ${escapeHtml(warnings.join(" | "))}</span></div>` : ""}
      ${damageHtml}
      ${healHtml}
      ${summonHtml}
      ${renderCollapsibleDesc(spec.description, "Descrição")}
      ${renderEffectTray(specCondIds, itemEffectsPayload)}
      ${buttons.length ? `<div class="op2-card-actions">${buttons.join("")}</div>` : ""}
      ${renderCardFooter(footerItems)}
    `,
    actorSys.themeColor || "#c52222"
  );

  const abilityMsg = await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content,
    ...(extraRolls.length ? { rolls: extraRolls } : {}),
    flags: { [SYSTEM_ID]: flags }
  } as never);
  await waitDice3d(abilityMsg);
}

export async function rollItemActivity(
  actor: Op2ActorLike,
  item: Op2ItemLike,
  activity: ItemActivity
): Promise<void> {
  if (activity.tipo === "ataque" && item.type === "arma") {
    await rollWeaponAttack(actor, item);
    return;
  }

  await executeSpecCard(actor, item, {
    title: `${item.name}: ${activity.name}`,
    subtitle: `${item.type.toUpperCase()} • ${activity.tipo.toUpperCase()}`,
    description: activity.descricao || "",
    alcance: normalizeAlcanceKey(activity.alcance),
    alvoTipo: activity.alvoTipo || "alvo",
    alvoTexto: activity.alvoTexto || "",
    areaShape: activity.areaShape || "circle",
    areaSize: activity.areaSize || 6,
    areaWidth: activity.areaWidth || 1.5,
    areaAngle: activity.areaAngle || 53.13,
    criacaoActorUuid: activity.criacaoActorUuid || "",
    criacaoActorName: activity.criacaoActorName || "",
    criacaoActorImg: activity.criacaoActorImg || "",
    duracaoTipo: normalizeDuracaoTipo(activity.duracaoTipo),
    duracaoValor: activity.duracaoValor || 1,
    sustentadoCustoValor: activity.sustentadoCustoValor || 1,
    sustentadoCustoTipo: activity.sustentadoCustoTipo === "PV" ? "PV" : "PD",
    costs: activity.costs ?? [],
    danoFormula: activity.danoFormula || "",
    danoTipo: (activity.danoTipo as DamageType) || "impacto",
    danoElemento: (activity.danoElemento as ElementType) || "mundano",
    isPerda: Boolean(activity.isPerda),
    curaFormula: activity.curaFormula || "",
    curaRecurso: activity.curaRecurso === "pd" ? "pd" : "pv",
    saveAtivo: Boolean(activity.testeResistencia?.ativo),
    saveAttrKey: (activity.atributoChave as AttributeKey) || "emocao",
    savePericia: (activity.testeResistencia?.pericia as SkillKey) || "disciplina",
    saveEfeito: activity.testeResistencia?.efeito || "metade",
    saveDtFixa: Number(activity.testeResistencia?.dtFixa ?? 0),
    saveNexImune: Number(activity.testeResistencia?.nexImune ?? 0),
    tabelaRolagem: activity.tabelaRolagem || "",
    aplicaCondicao: activity.aplicaCondicao || "",
    aplicaCondicoes: collectConditionIds(activity.aplicaCondicao, activity.aplicaCondicoes),
    aplicaPavor: Boolean(activity.aplicaPavor),
    isSustainedCandidate: true
  });
}

export async function rollAbilityOrItem(actor: Op2ActorLike, item: Op2ItemLike): Promise<void> {
  const sys = getItemSystem(item);
  const activities = sys.atividades ?? [];

  if (activities.length === 1) {
    await rollItemActivity(actor, item, activities[0]);
    return;
  }
  if (activities.length >= 2) {
    ActivityPickerDialog.open(actor, item);
    return;
  }

  const durTipo = normalizeDuracaoTipo(sys.duracaoTipo || sys.duracao);
  await executeSpecCard(actor, item, {
    title: item.name,
    subtitle: item.type.toUpperCase(),
    description: sys.description || "",
    alcance: normalizeAlcanceKey(sys.alcance),
    alvoTipo: sys.alvoTipo || "alvo",
    alvoTexto: sys.alvoTexto || sys.alvo || "",
    areaShape: sys.areaShape || "circle",
    areaSize: sys.areaSize || 6,
    areaWidth: sys.areaWidth || 1.5,
    areaAngle: sys.areaAngle || 53.13,
    criacaoActorUuid: sys.criacaoActorUuid || "",
    criacaoActorName: sys.criacaoActorName || "",
    criacaoActorImg: sys.criacaoActorImg || "",
    duracaoTipo: durTipo,
    duracaoValor: sys.duracaoValor || 1,
    sustentadoCustoValor: sys.sustentadoCustoValor || 1,
    sustentadoCustoTipo: sys.sustentadoCustoTipo === "PV" ? "PV" : "PD",
    costs: item.type === "habilidade" ? (sys.costs ?? []) : [],
    danoFormula: sys.danoFormula || "",
    danoTipo: (sys.danoTipo as DamageType) || "impacto",
    danoElemento: (sys.danoElemento as ElementType) || "mundano",
    isPerda: Boolean(sys.isPerda),
    curaFormula: sys.curaFormula || "",
    curaRecurso: sys.curaRecurso === "pd" ? "pd" : "pv",
    saveAtivo: item.type === "habilidade" && Boolean(sys.testeResistencia?.ativo),
    saveAttrKey: (sys.atributoChave as AttributeKey) || "emocao",
    savePericia: (sys.testeResistencia?.pericia as SkillKey) || "disciplina",
    saveEfeito: sys.testeResistencia?.efeito || "metade",
    saveDtFixa: Number(sys.testeResistencia?.dtFixa ?? 0),
    saveNexImune: Number(sys.testeResistencia?.nexImune ?? 0),
    tabelaRolagem: sys.tabelaRolagem || "",
    aplicaCondicao: sys.aplicaCondicao || "",
    aplicaCondicoes: collectConditionIds(sys.aplicaCondicao, sys.aplicaCondicoes),
    aplicaPavor: Boolean(sys.aplicaPavor),
    isSustainedCandidate: true
  });
}

export async function rollThreatAction(ameaca: Op2ActorLike, action: ThreatAction): Promise<void> {
  const amSys = getActorSystem(ameaca);
  const targets = getUserTargetActors();
  const targetUuids = targets.map((t) => t.uuid);
  const phaseBonusDie = ameaca.op2Derived?.activePhaseBonusDie ?? 0;

  if (action.tipo === "ataque") {
    const attrKey = action.atributo || "fisico";
    const skillKey = action.pericia || "luta";
    const attrDie =
      ameaca.op2Derived?.effectiveAttrs?.[attrKey] ?? amSys.atributos[attrKey] ?? 8;
    const skillDie = amSys.pericias[skillKey]?.value ?? 8;

    const { roll, testRolls, pavorRoll } = await executeRollFormula(
      attrDie,
      ATTRIBUTE_LABELS[attrKey].toUpperCase(),
      skillDie,
      SKILL_MAP[skillKey]?.label.toUpperCase() ?? skillKey.toUpperCase(),
      phaseBonusDie > 0 ? [phaseBonusDie] : [],
      0,
      "normal"
    );

    const evaluated = evaluateTest({ testRolls, pavorRoll, dt: 7, isAttack: true });
    let extraDmg = 0;
    const attackRolls: Roll[] = [roll];
    if (action.danoFormula) {
      try {
        const dr = await new Roll(action.danoFormula).evaluate();
        attackRolls.push(dr);
        extraDmg = dr.total ?? 0;
      } catch {
        extraDmg = 0;
      }
    }
    const hitSuccess = Boolean(evaluated.isSuccess);
    const totalDmg = hitSuccess
      ? Math.max(
          0,
          (evaluated.isCrit ? evaluated.ra + evaluated.ra2 : evaluated.ra) +
            (action.danoMod ?? 0) +
            extraDmg
        )
      : 0;

    const flags: Op2ChatFlags = {
      kind: "attack",
      ...(hitSuccess && totalDmg > 0
        ? {
            damage: {
              amount: totalDmg,
              damageType: action.danoTipo,
              element: action.danoElemento,
              targetUuids,
              label: action.nome,
              sourceActorUuid: ameaca.uuid
            }
          }
        : {}),
      conditionToApply: action.aplicaCondicao || undefined,
      attack: {
        attackerUuid: ameaca.uuid,
        attackTotal: evaluated.total,
        attackRa: evaluated.ra,
        attackType: action.fase === "distancia" ? "ranged" : "melee",
        targetUuids
      }
    };

    const dmgBtns: string[] = [];
    if (hitSuccess && totalDmg > 0) {
      dmgBtns.push(
        `<button type="button" class="op2-btn op2-btn-xs op2-btn-danger" data-op2-action="apply-damage">${totalDmg}</button>`,
        `<button type="button" class="op2-btn op2-btn-xs op2-btn-muted" data-op2-action="apply-damage-half">½</button>`,
        `<button type="button" class="op2-btn op2-btn-xs op2-btn-muted" data-op2-action="apply-damage-pa">PA</button>`
      );
    }

    const msg = await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: ameaca }),
      flavor: wrapChatCard(
        `
          ${renderCardHeader({
            img: getChatImage(ameaca),
            title: action.nome,
            subtitle: `${ameaca.name}${targets.length ? ` → ${targets.map((t) => t.name).join(", ")}` : ""}`,
            badge: action.fase === "distancia" ? "Distância" : "Corpo a Corpo"
          })}
          ${renderRollStrip(evaluated, ameaca.uuid)}
          ${renderDamageStrip({
            icon: DAMAGE_TYPE_FA[action.danoTipo] ?? "fa-burst",
            valueText: hitSuccess
              ? `${totalDmg} ${DAMAGE_TYPE_LABELS[action.danoTipo]} (${ELEMENT_LABELS[action.danoElemento]})`
              : "ERRO",
            tone: hitSuccess ? "hit" : "miss",
            buttonsHtml: dmgBtns.join("")
          })}
          ${renderCollapsibleDesc(action.descricao, "Descrição")}
          ${hitSuccess ? renderEffectTray(action.aplicaCondicao || undefined) : ""}
          <div class="op2-card-actions"><button type="button" class="op2-btn op2-btn-sm op2-btn-secondary" data-op2-action="roll-defense"><i class="fas fa-shield-alt"></i> Defender-se</button></div>
          ${renderCardFooter([{ icon: "fa-ruler", text: ALCANCE_INFO[normalizeAlcanceKey(action.alcance)].label }])}
        `,
        ameaca.system.themeColor || "#d4a017"
      ),
      rolls: attackRolls,
      content: String(evaluated.total),
      flags: { [SYSTEM_ID]: flags }
    } as never);
    await waitDice3d(msg);
    void playCombatAnimation({
      sourceActor: ameaca,
      targetActors: targets,
      element: action.danoElemento,
      isRanged: action.fase === "distancia",
      isCrit: evaluated.isCrit
    });
    return;
  }

  // Resistência or Especial
  let damageAmount = 0;
  const specRolls: Roll[] = [];
  if (action.danoFormula) {
    try {
      const dr = await new Roll(action.danoFormula).evaluate();
      specRolls.push(dr);
      damageAmount = dr.total ?? 0;
    } catch {
      damageAmount = 0;
    }
  }
  const flags: Op2ChatFlags = {
    kind: action.tipo === "resistencia" ? "save" : "ability",
    ...(damageAmount > 0
      ? {
          damage: {
            amount: damageAmount,
            damageType: action.danoTipo,
            element: action.danoElemento,
            targetUuids,
            label: action.nome,
            sourceActorUuid: ameaca.uuid
          }
        }
      : {}),
    ...(action.tipo === "resistencia"
      ? {
          save: {
            pericia: (action.resistenciaPericia as SkillKey) || "disciplina",
            dt: action.resistenciaDt || 10,
            efeito: action.resistenciaEfeito || "metade",
            damageAmount: damageAmount || undefined,
            damageType: action.danoTipo,
            damageElement: action.danoElemento,
            aplicaCondicao: action.aplicaCondicao || undefined,
            aplicaPavor: action.aplicaPavor,
            label: action.nome
          }
        }
      : {}),
    conditionToApply: action.aplicaCondicao || undefined
  };

  const specMsg = await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: ameaca }),
    ...(specRolls.length ? { rolls: specRolls } : {}),
    content: wrapChatCard(
      `
        ${renderCardHeader({
          img: getChatImage(ameaca),
          title: action.nome,
          subtitle: ameaca.name,
          badge: action.tipo
        })}
        ${
          damageAmount > 0
            ? renderDamageStrip({
                icon: DAMAGE_TYPE_FA[action.danoTipo] ?? "fa-burst",
                valueText: `${damageAmount} ${DAMAGE_TYPE_LABELS[action.danoTipo]} (${ELEMENT_LABELS[action.danoElemento]})`,
                tone: "hit",
                buttonsHtml: `<button type="button" class="op2-btn op2-btn-xs op2-btn-danger" data-op2-action="apply-damage">Aplicar</button><button type="button" class="op2-btn op2-btn-xs op2-btn-muted" data-op2-action="apply-damage-half">½</button>`
              })
            : ""
        }
        ${renderCollapsibleDesc(action.descricao, "Descrição")}
        ${renderEffectTray(action.aplicaCondicao || undefined)}
        ${action.tipo === "resistencia" ? `<div class="op2-card-actions"><button type="button" class="op2-btn op2-btn-sm op2-btn-secondary" data-op2-action="roll-save"><i class="fas fa-shield-alt"></i> Resistir (DT ${action.resistenciaDt || 10})</button></div>` : ""}
        ${renderCardFooter([{ icon: "fa-ruler", text: ALCANCE_INFO[normalizeAlcanceKey(action.alcance)].label }])}
      `,
      ameaca.system.themeColor || "#d4a017"
    ),
    flags: { [SYSTEM_ID]: flags }
  } as never);
  await waitDice3d(specMsg);
}

export async function triggerPresencaAterradora(ameaca: Op2ActorLike): Promise<void> {
  const amSys = getActorSystem(ameaca);
  const pa = amSys.presencaAterradora;
  if (!pa) return;
  const r = await new Roll(pa.danoFormula || "2d8").evaluate();
  const dmg = r.total ?? 0;
  const targets = getUserTargetActors();
  const flags: Op2ChatFlags = {
    kind: "save",
    damage: {
      amount: dmg,
      damageType: "emocional",
      element: amSys.elemento,
      targetUuids: targets.map((t) => t.uuid),
      label: "Presença Aterradora",
      sourceActorUuid: ameaca.uuid
    },
    save: {
      pericia: "disciplina",
      dt: pa.dt || 13,
      efeito: "metade",
      damageAmount: dmg,
      damageType: "emocional",
      damageElement: amSys.elemento,
      nexImune: pa.nexImune,
      aplicaPavor: pa.aplicaPavor,
      label: "Presença Aterradora"
    }
  };

  const paMsg = await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: ameaca }),
    rolls: [r],
    content: wrapChatCard(
      `
        ${renderCardHeader({
          img: getChatImage(ameaca),
          title: "Presença Aterradora",
          subtitle: `${ameaca.name} · NEX ${pa.nexImune}%+ evita`,
          badge: `DT ${pa.dt}`
        })}
        ${renderDamageStrip({
          icon: "fa-brain",
          valueText: `${dmg} Emocional (${ELEMENT_LABELS[amSys.elemento]})`,
          detail: `Disciplina DT ${pa.dt} reduz à metade${pa.aplicaPavor ? " e evita Pavor" : ""}`,
          tone: "hit",
          buttonsHtml: `<button type="button" class="op2-btn op2-btn-xs op2-btn-danger" data-op2-action="apply-damage">${dmg}</button><button type="button" class="op2-btn op2-btn-xs op2-btn-muted" data-op2-action="apply-damage-half">½</button>`
        })}
        <div class="op2-card-actions">
          <button type="button" class="op2-btn op2-btn-sm op2-btn-purple" data-op2-action="roll-save"><i class="fas fa-brain"></i> Testar Disciplina (DT ${pa.dt})</button>
        </div>
      `,
      amSys.themeColor || "#d4a017"
    ),
    flags: { [SYSTEM_ID]: flags }
  } as never);
  await waitDice3d(paMsg);
}

export async function rollCriticalFailureTable(actor?: Op2ActorLike | null): Promise<void> {
  const roll = await new Roll("1d8").evaluate();
  const entry = lookupTableEntry(CRITICAL_FAILURE_TABLE, roll.total ?? 1);
  if (actor && entry.effect) {
    if (entry.effect.kind === "condition" && entry.effect.conditionId) {
      await applyCondition(actor, entry.effect.conditionId);
    } else if (entry.effect.kind === "roll-pv-loss" && entry.effect.formula) {
      const dmg = (await new Roll(entry.effect.formula).evaluate()).total ?? 1;
      await applyDamageToActor(actor, {
        amount: dmg,
        damageType: "impacto",
        isLoss: true,
        label: `Falha Crítica: ${entry.name}`
      });
    } else if (entry.effect.kind === "roll-pd-loss" && entry.effect.formula) {
      const dmg = (await new Roll(entry.effect.formula).evaluate()).total ?? 1;
      await applyDamageToActor(actor, {
        amount: dmg,
        damageType: "emocional",
        isLoss: true,
        label: `Falha Crítica: ${entry.name}`
      });
    }
  }

  await ChatMessage.create({
    speaker: actor ? ChatMessage.getSpeaker({ actor }) : undefined,
    rolls: [roll],
    content: wrapChatCard(
      `
        ${renderCardHeader({
          img: actor ? getChatImage(actor) : "icons/magic/death/skull-trio-badge-purple.webp",
          title: `Falha Crítica: ${entry.name}`,
          subtitle: actor?.name || "Tabela 1d8",
          badge: `1d8: ${roll.total}`
        })}
        ${renderCollapsibleDesc(entry.description, "Efeito")}
      `,
      "#c62828"
    ),
    flags: { [SYSTEM_ID]: { kind: "fumble" } }
  } as never);
}

export async function rollLesaoTest(
  actor: Op2ActorLike,
  options: { dtOverride?: number; nonLethalBonus?: boolean } = {}
): Promise<void> {
  const actorSys = getActorSystem(actor);
  const count = actorSys.lesaoCount ?? 0;
  const dt = options.dtOverride ?? 7 + 3 * count;
  const nonLethalBonus = options.nonLethalBonus ?? ((actorSys.pv.nonLethal ?? 0) > 0);
  const nextCount = count + 1;
  const vigorData = actorSys.pericias.vigor;

  const res = await rollTest(actor, {
    skillName: `Teste de Lesão (#${nextCount})`,
    skillKey: "vigor",
    baseAttrKey: (vigorData.base as AttributeKey) ?? "fisico",
    skillValue: vigorData.value,
    dtOverride: dt,
    bonusDicePreset: nonLethalBonus ? [6] : [],
    skipDialog: (actorSys.pavor ?? 0) === 0
  });
  if (!res) return;

  await actor.update({ system: { lesaoCount: nextCount } } as never);

  if (res.isCrit) {
    await applyHealingToActor(actor, 1, "pv");
  } else if (res.isCritFail) {
    await applyCondition(actor, "inconsciente");
    await endSustainedEffect(actor, "Morte do conjurador");
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: wrapChatCard(
        `<div class="op2-alert op2-alert-danger"><span><i class="fas fa-skull"></i> <b>${escapeHtml(actor.name)}</b> morreu (Falha Crítica)!</span></div>`
      )
    } as never);
  } else if (res.isSuccess) {
    await applyCondition(actor, "inconsciente");
    await applyCondition(actor, "moribundo");
  } else {
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: wrapChatCard(
        `<div class="op2-alert op2-alert-danger"><span><i class="fas fa-heartbeat"></i> <b>${escapeHtml(actor.name)}</b> sofreu uma Lesão!</span><button type="button" class="op2-btn op2-btn-xs op2-btn-danger" data-op2-action="roll-lesao-table" data-target-uuid="${escapeHtml(actor.uuid)}" data-non-lethal="${nonLethalBonus ? "1" : "0"}"><i class="fas fa-dice-d20"></i> Tabela</button></div>`
      )
    } as never);
  }
}

export async function rollLesaoTable(actor: Op2ActorLike, nonLethalBonus = false): Promise<void> {
  const patamarBonus = actor.op2Derived?.patamarBonus ?? 0;
  const formula = nonLethalBonus ? `2d20kh + ${patamarBonus}` : `1d20 + ${patamarBonus}`;
  const roll = await new Roll(formula).evaluate();
  const entry = lookupTableEntry(INJURY_TABLE, roll.total ?? 1);
  const note = await applySequelaEffect(actor, entry, "lesao");

  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    rolls: [roll],
    content: wrapChatCard(
      `
        ${renderCardHeader({
          img: getChatImage(actor),
          title: `Lesão: ${entry.name}`,
          subtitle: `${actor.name}${patamarBonus ? ` · Patamar +${patamarBonus}` : ""}${nonLethalBonus ? " · Não-Letal" : ""}`,
          badge: `${roll.total}`
        })}
        ${renderCollapsibleDesc(entry.description, "Efeito")}
        ${note ? renderCardFooter([{ icon: "fa-info-circle", text: note }]) : ""}
      `,
      "#c62828"
    ),
    flags: { [SYSTEM_ID]: { kind: "lesao" } }
  } as never);
}

export async function rollTraumaTest(
  actor: Op2ActorLike,
  options: { dtOverride?: number } = {}
): Promise<void> {
  const actorSys = getActorSystem(actor);
  const count = actorSys.traumaCount ?? 0;
  const dt = options.dtOverride ?? 7 + 3 * count;
  const nextCount = count + 1;
  const discData = actorSys.pericias.disciplina;

  const res = await rollTest(actor, {
    skillName: `Teste de Trauma (#${nextCount})`,
    skillKey: "disciplina",
    baseAttrKey: (discData.base as AttributeKey) ?? "emocao",
    skillValue: discData.value,
    dtOverride: dt,
    skipDialog: (actorSys.pavor ?? 0) === 0
  });
  if (!res) return;

  await actor.update({ system: { traumaCount: nextCount } } as never);

  if (res.isCrit) {
    await applyHealingToActor(actor, 1, "pd");
  } else if (res.isCritFail) {
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: wrapChatCard(
        `<div class="op2-alert op2-alert-purple"><span><i class="fas fa-brain"></i> Colapso mental de <b>${escapeHtml(actor.name)}</b>!</span></div>`,
        "#7b1fa2"
      )
    } as never);
  } else if (!res.isSuccess) {
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: wrapChatCard(
        `<div class="op2-alert op2-alert-purple"><span><i class="fas fa-brain"></i> <b>${escapeHtml(actor.name)}</b> sofreu um Trauma!</span><button type="button" class="op2-btn op2-btn-xs op2-btn-purple" data-op2-action="roll-trauma-table" data-target-uuid="${escapeHtml(actor.uuid)}"><i class="fas fa-dice-d20"></i> Tabela</button></div>`,
        "#7b1fa2"
      )
    } as never);
  }
}

export async function rollTraumaTable(actor: Op2ActorLike): Promise<void> {
  const patamarBonus = actor.op2Derived?.patamarBonus ?? 0;
  const roll = await new Roll(`1d20 + ${patamarBonus}`).evaluate();
  const entry = lookupTableEntry(TRAUMA_TABLE, roll.total ?? 1);
  const note = await applySequelaEffect(actor, entry, "trauma");

  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    rolls: [roll],
    content: wrapChatCard(
      `
        ${renderCardHeader({
          img: getChatImage(actor),
          title: `Trauma: ${entry.name}`,
          subtitle: `${actor.name}${patamarBonus ? ` · Patamar +${patamarBonus}` : ""}`,
          badge: `${roll.total}`
        })}
        ${renderCollapsibleDesc(entry.description, "Efeito")}
        ${note ? renderCardFooter([{ icon: "fa-info-circle", text: note }]) : ""}
      `,
      "#7b1fa2"
    ),
    flags: { [SYSTEM_ID]: { kind: "trauma" } }
  } as never);
}

export async function rollConfusedTable(actor: Op2ActorLike): Promise<void> {
  const roll = await new Roll("1d6").evaluate();
  const entry = lookupTableEntry(CONFUSED_TABLE, roll.total ?? 1);
  if ((roll.total ?? 0) === 6) {
    await removeCondition(actor, "confuso");
  }
  const msg = await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    rolls: [roll],
    content: wrapChatCard(
      `
        ${renderCardHeader({
          img: getChatImage(actor),
          title: `Confuso: ${entry.name}`,
          subtitle: actor.name,
          badge: `1d6: ${roll.total}`
        })}
        ${renderCollapsibleDesc(entry.description, "Ação")}
      `,
      "#ff9800"
    )
  } as never);
  await waitDice3d(msg);
}

export async function rollPursuerAction(ameaca: Op2ActorLike): Promise<void> {
  const amSys = getActorSystem(ameaca);
  const roll = await new Roll("1d10").evaluate();
  const entry = lookupTableEntry(PURSUER_ACTIONS_TABLE, roll.total ?? 1);
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: ameaca }),
    rolls: [roll],
    content: wrapChatCard(
      `
        ${renderCardHeader({
          img: getChatImage(ameaca),
          title: `Algoz: ${entry.name}`,
          subtitle: `${ameaca.name} · Percepção d${amSys.pericias.percepcao?.value ?? 6}`,
          badge: `1d10: ${roll.total}`
        })}
        ${renderCollapsibleDesc(entry.description, "Ação")}
      `,
      amSys.themeColor || "#d4a017"
    ),
    flags: { [SYSTEM_ID]: { kind: "pursuer" } }
  } as never);
}

export async function rollHideTest(actor: Op2ActorLike): Promise<void> {
  const actorSys = getActorSystem(actor);
  const attrDie = actor.op2Derived?.effectiveAttrs?.fisico ?? actorSys.atributos.fisico;
  const skillDie = actorSys.pericias.furtividade.value;
  const roll = await new Roll(`1d${attrDie} + 1d${skillDie}`).evaluate();
  const diceList = roll.dice.map((d) => ({
    die: d.faces ?? 6,
    value: d.results?.[0]?.result ?? 1
  }));
  // Critical success on Hide Test adds 1 extra die equal to one rolled die (p. 70)
  const isCrit = diceList.length >= 2 && diceList[0].value === diceList[1].value && diceList[0].value >= 6;
  if (isCrit) {
    const extraDie = diceList[0].die;
    const extraRoll = await new Roll(`1d${extraDie}`).evaluate();
    diceList.push({ die: extraDie, value: extraRoll.total ?? 1 });
  }
  await actor.update({ system: { esconderijo: diceList } } as never);
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    rolls: [roll],
    content: wrapChatCard(
      `
        ${renderCardHeader({
          img: getChatImage(actor),
          title: "Esconderijo",
          subtitle: `${actor.name}${isCrit ? " · Crítico (+1 dado)" : ""}`
        })}
        <div class="op2-chips" style="justify-content:center;">${diceList.map((d) => `<span class="op2-chip">d${d.die}:<b>${d.value}</b></span>`).join("")}</div>
      `,
      actorSys.themeColor
    )
  } as never);
}
