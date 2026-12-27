import {
  DAMAGE_TYPES,
  DAMAGE_TYPE_LABELS,
  ELEMENTS,
  ELEMENT_LABELS,
  SYSTEM_ID,
  shiftPavorDie,
  type DamageType,
  type ElementType,
  type RuleTableEntry
} from "../rules/constants";
import { calculateDamageApplication } from "../rules/damage-engine";
import {
  escapeHtml,
  getActorActiveStatuses,
  resolveActorFromUuid
} from "../integrations/foundry-helpers";
import { executeAsGMOrLocal, registerSocketHandler } from "../integrations/socket";
import { playHitFlash, showScrollingText } from "../integrations/animations";
import { applyCondition, endSustainedEffect, removeCondition } from "./condition-service";
import {
  renderCardHeader,
  renderCollapsibleDesc,
  wrapChatCard
} from "./chat-cards";
import { getChatImage } from "../sheets/components/actor-sheet/ChatHelpers";
import { callOp2Hook, getActorSystem, type DamageUndoSnapshot, type Op2ActorLike, type Op2ChatFlags } from "../types/models";

export interface ApplyDamageOptions {
  amount: number;
  damageType: DamageType;
  element?: ElementType;
  isLoss?: boolean;
  isFirearm?: boolean;
  isPungente?: boolean;
  isNonLethal?: boolean;
  useArmorPoint?: boolean;
  label?: string;
  sourceMessageId?: string;
  silentCard?: boolean;
}

const msgFlagQueues = new Map<string, Promise<void>>();

function enqueueMsgFlagUpdate(msgId: string, fn: () => Promise<void>): Promise<void> {
  const prev = msgFlagQueues.get(msgId) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  msgFlagQueues.set(msgId, next);
  return next.finally(() => {
    if (msgFlagQueues.get(msgId) === next) msgFlagQueues.delete(msgId);
  });
}

export async function applyDamageToActor(
  actor: Op2ActorLike,
  options: ApplyDamageOptions
): Promise<DamageUndoSnapshot | null> {
  if (!actor.isOwner) {
    await executeAsGMOrLocal("applyDamage", {
      actorUuid: actor.uuid,
      options
    });
    return null;
  }

  const sys = getActorSystem(actor);
  const isAmeaca = actor.type === "ameaca";
  const isEmotional = options.damageType === "emocional";
  const resourceKey = isEmotional ? "pd" : "pv";
  const resource = sys[resourceKey];
  const statuses = getActorActiveStatuses(actor);
  const derived = actor.op2Derived;

  const oldSnapshot: DamageUndoSnapshot = {
    targetUuid: actor.uuid,
    resourceKey,
    oldValue: resource.value,
    oldTemp: resource.temp ?? 0,
    oldNonLethal: (resource as { nonLethal?: number }).nonLethal ?? 0,
    oldPa: isAmeaca ? 0 : (sys.pa?.value ?? 0),
    applied: true
  };

  const baseRd = sys.rd ?? {};
  const armorRdBonus = !isAmeaca ? (derived?.rdBonusFromArmor ?? 0) : 0;
  const effectiveRd = {
    ...baseRd,
    ...(armorRdBonus > 0 ? { geral: (baseRd.geral ?? 0) + armorRdBonus } : {}),
    imuneArmasDeFogo: Boolean(baseRd.imuneArmasDeFogo || statuses.has("imune-armas-de-fogo"))
  };

  // Merge actor-level D&D-style defenses with harmless legacy status fallback for unmigrated actors
  const immuneDamageTypes = Array.from(
    new Set<DamageType>([
      ...(baseRd.imunidadesTipos ?? []),
      ...DAMAGE_TYPES.filter((dt) => statuses.has(`imune-dano-${dt}`))
    ])
  );
  const immuneElements = Array.from(
    new Set<ElementType>([
      ...(baseRd.imunidadesElementos ?? []),
      ...ELEMENTS.filter((el) => el !== "mundano" && statuses.has(`imune-elem-${el}`))
    ])
  );
  const resistantDamageTypes = Array.from(new Set<DamageType>(baseRd.resistenciasTipos ?? []));
  const resistantElements = Array.from(
    new Set<ElementType>((baseRd.resistenciasElementos ?? []).filter((el) => el !== "mundano"))
  );

  const result = calculateDamageApplication({
    amount: options.amount,
    damageType: options.damageType,
    element: options.element ?? "mundano",
    isLoss: options.isLoss,
    isFirearm: options.isFirearm,
    isPungente: options.isPungente,
    isNonLethal: options.isNonLethal,
    useArmorPoint: options.useArmorPoint,
    availablePA: isAmeaca ? 0 : (sys.pa?.value ?? 0),
    rd: effectiveRd,
    immuneDamageTypes,
    immuneElements,
    resistantDamageTypes,
    resistantElements,
    targetResource: {
      value: resource.value,
      max: resource.max,
      temp: resource.temp ?? 0,
      nonLethal: (resource as { nonLethal?: number }).nonLethal ?? 0
    },
    isAlquebrado: statuses.has("alquebrado"),
    hasTept: derived?.hasTept ?? false,
    isAmeaca,
    lesaoCount: isAmeaca ? 0 : (sys.lesaoCount ?? 0),
    traumaCount: isAmeaca ? 0 : (sys.traumaCount ?? 0)
  });

  const updatePayload: Record<string, unknown> = {};
  if (isEmotional) {
    updatePayload.system = {
      pd: { value: result.newValue, temp: result.newTemp }
    };
  } else {
    updatePayload.system = {
      pv: {
        value: result.newValue,
        temp: result.newTemp,
        ...(isAmeaca ? {} : { nonLethal: result.newNonLethal })
      },
      ...(result.paSpent > 0 ? { pa: { value: Math.max(0, oldSnapshot.oldPa - result.paSpent) } } : {})
    };
  }

  await actor.update(updatePayload as never);

  // Floating combat text & VFX
  if (result.immune) {
    showScrollingText(actor, "IMUNE", "#90caf9");
  } else if (result.finalDamage === 0) {
    showScrollingText(actor, result.paSpent > 0 ? "PA -10 (0)" : "BLOQUEADO", "#b0bec5");
  } else {
    const color = isEmotional ? "#ce93d8" : "#ff5252";
    const paTag = result.paSpent > 0 ? " (PA)" : "";
    const resTag = result.resistant ? " (½)" : "";
    showScrollingText(
      actor,
      `-${result.finalDamage} ${resourceKey.toUpperCase()}${resTag}${paTag}`,
      color
    );
    void playHitFlash(actor, options.element ?? "mundano", false);
  }

  oldSnapshot.paSpent = result.paSpent;

  // Save undo snapshot on source chat message if GM or message author (serialized to avoid race)
  if (options.sourceMessageId) {
    const msgId = options.sourceMessageId;
    await enqueueMsgFlagUpdate(msgId, async () => {
      const msg = game.messages?.get(msgId);
      if (msg && (game.user?.isGM || msg.isAuthor)) {
        const existingFlags = (msg.flags?.[SYSTEM_ID] as Op2ChatFlags | undefined) ?? {};
        const list = [...(existingFlags.undoSnapshots ?? [])];
        list.push(oldSnapshot);
        await msg.update({
          flags: { [SYSTEM_ID]: { ...existingFlags, undoSnapshots: list } }
        } as never);
      }
    });
  }

  // Notify hooks for module interoperability
  callOp2Hook("op2.applyDamage", { actor, options, result });

  // Build feedback card
  if (!options.silentCard) {
    const dmgLabel = DAMAGE_TYPE_LABELS[options.damageType] ?? options.damageType;
    const elemTag =
      options.element && options.element !== "mundano"
        ? ` (${ELEMENT_LABELS[options.element] ?? options.element})`
        : "";
    const themeColor = sys.themeColor || "#c52222";
    const flags: Op2ChatFlags = {
      kind: "damage",
      undoSnapshots: [oldSnapshot]
    };

    const alertParts: string[] = [];
    if (result.phaseDepleted) {
      const nextIdx = (sys.faseAtual ?? 0) + 1;
      const hasNext = Boolean(sys.fases?.[nextIdx]);
      alertParts.push(
        hasNext
          ? `<div class="op2-alert op2-alert-warn"><span><i class="fas fa-skull"></i> <b>Fase esgotada</b> (exc. ${result.excessDamage})</span><button type="button" class="op2-btn op2-btn-xs op2-btn-primary" data-op2-action="advance-phase" data-target-uuid="${escapeHtml(actor.uuid)}">Fase ${nextIdx + 1}</button></div>`
          : `<div class="op2-alert op2-alert-danger"><span><i class="fas fa-skull-crossbones"></i> <b>Ameaça derrotada</b></span></div>`
      );
    }
    if (result.needsLesaoTest) {
      flags.lesao = {
        actorUuid: actor.uuid,
        dt: result.lesaoDT,
        nonLethalBonus: result.nonLethalLesaoBonus
      };
      alertParts.push(
        `<div class="op2-alert op2-alert-danger"><span><i class="fas fa-heartbeat"></i> <b>0 PV</b> · Lesão DT ${result.lesaoDT}${result.nonLethalLesaoBonus ? " (+d6)" : ""}</span><button type="button" class="op2-btn op2-btn-xs op2-btn-danger" data-op2-action="roll-lesao" data-target-uuid="${escapeHtml(actor.uuid)}" data-dt="${result.lesaoDT}" data-non-lethal="${result.nonLethalLesaoBonus ? "1" : "0"}"><i class="fas fa-dice-d20"></i> Lesão</button></div>`
      );
    }
    if (result.needsTraumaTest) {
      flags.trauma = { actorUuid: actor.uuid, dt: result.traumaDT };
      alertParts.push(
        `<div class="op2-alert op2-alert-purple"><span><i class="fas fa-brain"></i> <b>0 PD</b> · Trauma DT ${result.traumaDT}</span><button type="button" class="op2-btn op2-btn-xs op2-btn-purple" data-op2-action="roll-trauma" data-target-uuid="${escapeHtml(actor.uuid)}" data-dt="${result.traumaDT}"><i class="fas fa-dice-d20"></i> Trauma</button></div>`
      );
    }

    const breakdownHtml = result.breakdown.length
      ? renderCollapsibleDesc(
          `<div class="op2-chips">${result.breakdown.map((b) => `<span class="op2-chip">${escapeHtml(b)}</span>`).join("")}</div>`,
          "Detalhes do cálculo"
        )
      : "";

    const content = wrapChatCard(
      `
        ${renderCardHeader({
          img: getChatImage(actor),
          title: actor.name,
          subtitle: `${options.label || "Dano Aplicado"} · ${dmgLabel}${elemTag}`,
          badge: `-${result.finalDamage} ${resourceKey.toUpperCase()}`
        })}
        <div class="op2-value-strip ${result.finalDamage > 0 ? "is-hit" : "is-miss"}">
          <div class="op2-value-left">
            <i class="fas ${isEmotional ? "fa-brain" : "fa-heart-broken"} op2-value-icon" aria-hidden="true"></i>
            <div class="op2-value-text">
              <strong>${oldSnapshot.oldValue} → ${result.newValue} / ${resource.max} ${resourceKey.toUpperCase()}</strong>
              <span>${escapeHtml(dmgLabel)}${escapeHtml(elemTag)}</span>
            </div>
          </div>
          <div class="op2-value-btns">
            <button type="button" class="op2-btn op2-btn-xs op2-btn-muted" data-op2-action="undo-damage" data-target-uuid="${escapeHtml(actor.uuid)}" title="Desfazer dano"><i class="fas fa-undo"></i></button>
          </div>
        </div>
        ${alertParts.join("")}
        ${breakdownHtml}
      `,
      themeColor
    );

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content,
      flags: { [SYSTEM_ID]: flags }
    } as never);
  }

  return oldSnapshot;
}

export async function undoDamageSnapshot(snapshot: DamageUndoSnapshot): Promise<void> {
  const actor = await resolveActorFromUuid(snapshot.targetUuid);
  if (!actor) return;

  if (!actor.isOwner) {
    await executeAsGMOrLocal("undoDamage", { snapshot });
    return;
  }

  const isAmeaca = actor.type === "ameaca";
  const updateData: Record<string, unknown> = {
    system: {
      [snapshot.resourceKey]: {
        value: snapshot.oldValue,
        temp: snapshot.oldTemp,
        ...(snapshot.resourceKey === "pv" && !isAmeaca ? { nonLethal: snapshot.oldNonLethal } : {})
      },
      ...(!isAmeaca && (snapshot.paSpent ?? 0) > 0 ? { pa: { value: snapshot.oldPa } } : {})
    }
  };
  await actor.update(updateData as never);
  showScrollingText(actor, `DESFEITO (${snapshot.oldValue})`, "#90caf9");
}

export async function applyHealingToActor(
  actor: Op2ActorLike,
  amount: number,
  resource: "pv" | "pd" = "pv"
): Promise<void> {
  const safeAmount = Math.max(0, Math.floor(amount));
  if (safeAmount === 0) return;

  if (!actor.isOwner) {
    await executeAsGMOrLocal("applyHealing", {
      actorUuid: actor.uuid,
      amount: safeAmount,
      resource
    });
    return;
  }

  const current = getActorSystem(actor)[resource];
  // Never lower overhealed values
  const newValue = Math.max(current.value, Math.min(current.max, current.value + safeAmount));
  const delta = newValue - current.value;
  const resetNonLethal = resource === "pv" && actor.type === "character" && current.value === 0 && newValue > 0;

  await actor.update({
    system: {
      [resource]: {
        value: newValue,
        ...(resetNonLethal ? { nonLethal: 0 } : {})
      }
    }
  } as never);

  showScrollingText(actor, `+${delta} ${resource.toUpperCase()}`, "#66bb6a");
  void playHitFlash(actor, "mundano", true);
}

export async function advanceThreatPhase(actor: Op2ActorLike): Promise<void> {
  if (actor.type !== "ameaca") return;
  if (!actor.isOwner) {
    await executeAsGMOrLocal("advanceThreatPhase", { actorUuid: actor.uuid });
    return;
  }
  const sys = getActorSystem(actor);
  const fases = sys.fases ?? [];
  const nextIdx = (sys.faseAtual ?? 0) + 1;
  if (nextIdx >= fases.length) {
    ui.notifications?.info(`${actor.name} já está na última fase.`);
    return;
  }
  const nextPhase = fases[nextIdx];
  await actor.update({
    system: {
      faseAtual: nextIdx,
      pv: { value: nextPhase.pvMax, max: nextPhase.pvMax, temp: 0 }
    }
  } as never);

  showScrollingText(actor, nextPhase.nome.toUpperCase(), "#ffc107");
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: wrapChatCard(
      `${renderCardHeader({
        img: getChatImage(actor),
        title: actor.name,
        subtitle: "Transição de Fase",
        badge: nextPhase.nome
      })}<div class="op2-alert op2-alert-warn"><span><i class="fas fa-forward"></i> <b>${escapeHtml(nextPhase.nome)}</b> · ${nextPhase.pvMax} PV${nextPhase.bonusDie ? ` · +d${nextPhase.bonusDie}` : ""}</span></div>`,
      sys.themeColor || "#d4a017"
    )
  } as never);
}

export async function applySequelaEffect(
  actor: Op2ActorLike,
  entry: RuleTableEntry,
  kind: "lesao" | "trauma"
): Promise<string> {
  const eff = entry.effect;
  if (!eff) return "";
  const notes: string[] = [];

  const sys = getActorSystem(actor);
  if (eff.kind === "pv-delta" && eff.amount) {
    await applyHealingToActor(actor, eff.amount, "pv");
    notes.push(`+${eff.amount} PV`);
  } else if (eff.kind === "pd-delta" && eff.amount) {
    await applyHealingToActor(actor, eff.amount, "pd");
    notes.push(`+${eff.amount} PD`);
  } else if (eff.kind === "max-pv-delta" && eff.amount) {
    const newMax = Math.max(1, sys.pv.max + eff.amount);
    const newVal = Math.min(sys.pv.value, newMax);
    await actor.update({ system: { pv: { max: newMax, value: newVal } } } as never);
    notes.push(`PV Máx ${eff.amount}`);
  } else if (eff.kind === "max-pd-delta" && eff.amount) {
    const newMax = Math.max(1, sys.pd.max + eff.amount);
    const newVal = Math.min(sys.pd.value, newMax);
    await actor.update({ system: { pd: { max: newMax, value: newVal } } } as never);
    notes.push(`PD Máx ${eff.amount}`);
  } else if (eff.kind === "condition" && eff.conditionId) {
    await applyCondition(actor, eff.conditionId);
    notes.push(`Condição: ${eff.conditionId}`);
  } else if (eff.kind === "pavor-step") {
    const cur = sys.pavor ?? 0;
    const next = cur === 0 ? 6 : shiftPavorDie(cur, 1);
    await actor.update({ system: { pavor: next } } as never);
    notes.push(`Dado de Pavor: d${next}`);
  } else if (eff.kind === "slow-death") {
    await applyHealingToActor(actor, 1, "pv");
    notes.push("1 PV (Morte Lenta: age próxima rodada e morre ao final)");
  } else if (eff.kind === "death") {
    await applyCondition(actor, "inconsciente");
    await endSustainedEffect(actor, "Morte do conjurador");
    notes.push(kind === "lesao" ? "Personagem morto!" : "Colapso mental total!");
  }

  if (eff.persistent) {
    const listKey = kind === "lesao" ? "lesoes" : "traumas";
    const currentList = [...(sys[listKey] ?? [])];
    currentList.push({
      id: entry.id,
      nome: entry.name,
      efeito: entry.description,
      active: true,
      kind: eff.kind,
      attr: eff.attr ?? "",
      skills: eff.skills ? [...eff.skills] : [],
      amount: eff.amount ?? 0
    });
    await actor.update({ system: { [listKey]: currentList } } as never);
    notes.push("Registrado na ficha");
  }

  if (kind === "lesao" && !eff.persistent && entry.id !== "morte-subita") {
    await removeCondition(actor, "moribundo");
  }

  return notes.join(" • ");
}

export function registerDamageSocketHandlers(): void {
  registerSocketHandler("applyDamage", async (payload) => {
    const actor = await resolveActorFromUuid(String(payload.actorUuid ?? ""));
    if (!actor) return;
    await applyDamageToActor(actor, payload.options as ApplyDamageOptions);
  });

  registerSocketHandler("undoDamage", async (payload) => {
    await undoDamageSnapshot(payload.snapshot as DamageUndoSnapshot);
  });

  registerSocketHandler("applyHealing", async (payload) => {
    const actor = await resolveActorFromUuid(String(payload.actorUuid ?? ""));
    if (!actor) return;
    await applyHealingToActor(
      actor,
      Number(payload.amount ?? 0),
      (payload.resource as "pv" | "pd") ?? "pv"
    );
  });

  registerSocketHandler("advanceThreatPhase", async (payload) => {
    const actor = await resolveActorFromUuid(String(payload.actorUuid ?? ""));
    if (!actor) return;
    await advanceThreatPhase(actor);
  });
}
