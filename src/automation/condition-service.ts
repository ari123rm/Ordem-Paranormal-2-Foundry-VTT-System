import { CONDITION_MAP, CONDITIONS_CATALOG, SYSTEM_ID } from "../rules/constants";
import { getConditionStackUpgrade } from "../rules/condition-engine";
import {
  escapeHtml,
  getActorActiveStatuses,
  resolveActorFromUuid
} from "../integrations/foundry-helpers";
import { executeAsGMOrLocal, registerSocketHandler } from "../integrations/socket";
import { showScrollingText } from "../integrations/animations";
import { wrapChatCard } from "./chat-cards";
import { getActorSystem, type EffectDurationMeta } from "../types/models";

interface LinkedEffectRef {
  actorUuid: string;
  effectId: string;
}

export interface SustainedEffectFlags {
  abilityName: string;
  itemUuid?: string;
  costAmount: number;
  costType: "PD" | "PV";
  linkedEffects: LinkedEffectRef[];
}

export function registerStatusEffects(): void {
  const statusEffects = CONDITIONS_CATALOG.map((c) => ({
    id: c.id,
    name: c.name,
    img: c.img,
    description: c.description
  }));
  (CONFIG as unknown as { statusEffects: typeof statusEffects }).statusEffects = statusEffects;
}

const conditionQueues = new Map<string, Promise<void>>();

function enqueueConditionOp<T>(actorUuid: string, fn: () => Promise<T>): Promise<T> {
  const prev = conditionQueues.get(actorUuid) ?? Promise.resolve();
  let result!: T;
  const next = prev
    .then(async () => {
      result = await fn();
    })
    .catch(async () => {
      result = await fn();
    });
  conditionQueues.set(actorUuid, next);
  return next.finally(() => {
    if (conditionQueues.get(actorUuid) === next) conditionQueues.delete(actorUuid);
  }).then(() => result);
}

function buildDurationPayload(
  rounds?: number,
  durationMeta?: EffectDurationMeta
): {
  duration?: Record<string, unknown>;
  flagsExtra: Record<string, unknown>;
} {
  const combat = game.combat;
  const enteredRound = combat?.round ?? 0;
  const flagsExtra: Record<string, unknown> = { enteredRound };

  const effectiveRounds =
    rounds && rounds > 0
      ? rounds
      : durationMeta?.duracaoTipo === "rodadas" && (durationMeta.duracaoValor ?? 0) > 0
        ? durationMeta.duracaoValor
        : undefined;

  if (durationMeta?.duracaoTipo) {
    flagsExtra.durationType = durationMeta.duracaoTipo;
  }
  if (durationMeta?.duracaoTipo === "sustentado") {
    flagsExtra.sustainedByActorUuid = durationMeta.sourceActorUuid;
    flagsExtra.sustainedAbilityName = durationMeta.abilityName;
  }

  const duration = effectiveRounds
    ? {
        rounds: effectiveRounds,
        startRound: enteredRound,
        turns: 0,
        startTurn: combat?.turn ?? 0,
        combat: combat?.id ?? undefined
      }
    : undefined;

  return { duration, flagsExtra };
}

async function linkEffectToCaster(
  casterUuid: string,
  targetActorUuid: string,
  effectId: string
): Promise<void> {
  const caster = await resolveActorFromUuid(casterUuid);
  if (!caster) return;
  if (!caster.isOwner) {
    await executeAsGMOrLocal("linkSustainedEffect", {
      casterUuid,
      targetActorUuid,
      effectId
    });
    return;
  }

  const sustEffect = Array.from(caster.effects.values()).find(
    (e) => !e.disabled && e.statuses?.has("sustentando")
  );
  if (!sustEffect) return;

  const currentFlags =
    ((sustEffect.flags?.[SYSTEM_ID] as Record<string, unknown> | undefined) ?? {});
  const sustained = (currentFlags.sustained as SustainedEffectFlags | undefined) ?? {
    abilityName: sustEffect.name,
    costAmount: 1,
    costType: "PD",
    linkedEffects: []
  };
  const already = sustained.linkedEffects.some(
    (ref) => ref.actorUuid === targetActorUuid && ref.effectId === effectId
  );
  if (already) return;

  await sustEffect.update({
    flags: {
      [SYSTEM_ID]: {
        ...currentFlags,
        sustained: {
          ...sustained,
          linkedEffects: [
            ...sustained.linkedEffects,
            { actorUuid: targetActorUuid, effectId }
          ]
        }
      }
    }
  } as never);
}

async function removeEffectById(actorUuid: string, effectId: string): Promise<void> {
  const actor = await resolveActorFromUuid(actorUuid);
  if (!actor) return;
  if (!actor.isOwner) {
    await executeAsGMOrLocal("removeEffectById", { actorUuid, effectId });
    return;
  }
  if (actor.effects.get(effectId)) {
    await actor.deleteEmbeddedDocuments("ActiveEffect", [effectId]);
  }
}

export async function applyCondition(
  actor: Actor.Implementation,
  statusId: string,
  options: { rounds?: number; origin?: string; durationMeta?: EffectDurationMeta } = {}
): Promise<string[]> {
  const def = CONDITION_MAP[statusId];
  if (!def) {
    ui.notifications?.warn(`Condição desconhecida: ${statusId}`);
    return [];
  }

  if (!actor.isOwner) {
    await executeAsGMOrLocal("applyCondition", {
      actorUuid: actor.uuid,
      statusId,
      options
    });
    return [];
  }

  return enqueueConditionOp(actor.uuid, async () => {
    const existing = getActorActiveStatuses(actor);
    const { add, remove } = getConditionStackUpgrade(existing, statusId);

    if (remove.length > 0) {
      const idsToDelete: string[] = [];
      for (const effect of actor.effects.values()) {
        const hasAny = Array.from(effect.statuses ?? []).some((s) => remove.includes(String(s)));
        if (hasAny && effect.id) idsToDelete.push(effect.id);
      }
      if (idsToDelete.length > 0) {
        await actor.deleteEmbeddedDocuments("ActiveEffect", idsToDelete);
      }
    }

    if (add.length === 0) return [];

    const { duration, flagsExtra } = buildDurationPayload(options.rounds, options.durationMeta);

    const docs = add
      .map((id) => {
        const cDef = CONDITION_MAP[id];
        if (!cDef) return null;
        const impliedBy =
          id !== statusId && add.includes("inconsciente") && (id === "caido" || id === "indefeso")
            ? "inconsciente"
            : id !== statusId && add.includes("paralisado") && id === "indefeso"
              ? "paralisado"
              : undefined;
        return {
          name: cDef.name,
          img: cDef.img,
          statuses: [cDef.id],
          description: cDef.description,
          origin: options.origin ?? undefined,
          flags: {
            [SYSTEM_ID]: {
              ...flagsExtra,
              ...(impliedBy ? { impliedBy } : {})
            }
          },
          ...(duration ? { duration } : {})
        };
      })
      .filter((d): d is NonNullable<typeof d> => d !== null);

    if (docs.length === 0) return [];

    const created = (await actor.createEmbeddedDocuments("ActiveEffect", docs as never)) as unknown as Array<{
      id?: string;
    }>;
    const createdIds = created.map((c) => c.id).filter((id): id is string => Boolean(id));
    const names = docs.map((d) => d.name).join(", ");
    ui.notifications?.info(`${actor.name}: ${names}`);

    if (
      options.durationMeta?.duracaoTipo === "sustentado" &&
      options.durationMeta.sourceActorUuid
    ) {
      for (const effId of createdIds) {
        await linkEffectToCaster(options.durationMeta.sourceActorUuid, actor.uuid, effId);
      }
    }

    return createdIds;
  });
}

export async function removeCondition(
  actor: Actor.Implementation,
  statusId: string
): Promise<void> {
  if (!actor.isOwner) {
    await executeAsGMOrLocal("removeCondition", {
      actorUuid: actor.uuid,
      statusId
    });
    return;
  }

  const idsToDelete: string[] = [];
  for (const effect of actor.effects.values()) {
    if (effect.statuses?.has(statusId) && effect.id) {
      idsToDelete.push(effect.id);
    }
  }
  if (idsToDelete.length > 0) {
    await actor.deleteEmbeddedDocuments("ActiveEffect", idsToDelete);
  }
}

export async function toggleCondition(
  actor: Actor.Implementation,
  statusId: string
): Promise<void> {
  const existing = getActorActiveStatuses(actor);
  if (existing.has(statusId)) {
    if (statusId === "sustentando") {
      await endSustainedEffect(actor, "Encerrado manualmente");
    } else {
      await removeCondition(actor, statusId);
    }
  } else {
    await applyCondition(actor, statusId);
  }
}

export async function applyCustomEffect(
  actor: Actor.Implementation,
  effectData: Record<string, unknown>,
  durationMeta?: EffectDurationMeta
): Promise<string[]> {
  if (!actor.isOwner) {
    await executeAsGMOrLocal("applyCustomEffect", {
      actorUuid: actor.uuid,
      effectData,
      durationMeta
    });
    return [];
  }

  const name = String(effectData.name ?? "Efeito");
  const cleanData: Record<string, unknown> = { ...effectData };
  delete cleanData._id;

  const { duration, flagsExtra } = buildDurationPayload(undefined, durationMeta);
  const existingFlags = (cleanData.flags as Record<string, unknown> | undefined) ?? {};
  const existingSysFlags = (existingFlags[SYSTEM_ID] as Record<string, unknown> | undefined) ?? {};
  cleanData.flags = {
    ...existingFlags,
    [SYSTEM_ID]: {
      ...existingSysFlags,
      ...flagsExtra
    }
  };
  if (duration) {
    cleanData.duration = duration;
  }

  const created = (await actor.createEmbeddedDocuments("ActiveEffect", [cleanData] as never)) as unknown as Array<{
    id?: string;
  }>;
  const createdIds = created.map((c) => c.id).filter((id): id is string => Boolean(id));
  ui.notifications?.info(`${actor.name}: ${name}`);

  if (durationMeta?.duracaoTipo === "sustentado" && durationMeta.sourceActorUuid) {
    for (const effId of createdIds) {
      await linkEffectToCaster(durationMeta.sourceActorUuid, actor.uuid, effId);
    }
  }

  return createdIds;
}

const endingSustainedActors = new Set<string>();

export async function endSustainedEffect(
  actor: Actor.Implementation,
  reason?: string
): Promise<void> {
  if (!actor.isOwner) {
    await executeAsGMOrLocal("endSustained", {
      actorUuid: actor.uuid,
      reason
    });
    return;
  }

  if (endingSustainedActors.has(actor.uuid)) return;
  endingSustainedActors.add(actor.uuid);

  try {
    const sustEffects = Array.from(actor.effects.values()).filter((e) =>
      e.statuses?.has("sustentando")
    );
    if (sustEffects.length === 0) return;

    const abilityNames: string[] = [];
    for (const eff of sustEffects) {
      const sysFlags = eff.flags?.[SYSTEM_ID] as { sustained?: SustainedEffectFlags } | undefined;
      const meta = sysFlags?.sustained;
      if (meta?.abilityName) abilityNames.push(meta.abilityName);
      for (const ref of meta?.linkedEffects ?? []) {
        await removeEffectById(ref.actorUuid, ref.effectId);
      }
    }

    const idsToDelete = sustEffects
      .map((e) => e.id)
      .filter((id): id is string => Boolean(id));
    if (idsToDelete.length > 0) {
      await actor.deleteEmbeddedDocuments("ActiveEffect", idsToDelete);
    }

    const label = abilityNames.join(", ") || "Efeito sustentado";
    showScrollingText(actor, "SUSTENTAÇÃO ENCERRADA", "#ffb74d");
    ui.notifications?.info(
      `${actor.name}: sustentação de "${label}" encerrada${reason ? ` (${reason})` : ""}.`
    );

    if (reason) {
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: wrapChatCard(
          `<div class="op2-alert op2-alert-warn"><span><i class="fas fa-bolt"></i> <b>${escapeHtml(actor.name)}</b> encerrou <b>${escapeHtml(label)}</b> (${escapeHtml(reason)})</span></div>`
        )
      } as never);
    }
  } finally {
    endingSustainedActors.delete(actor.uuid);
  }
}

export async function applySustainedEffect(
  actor: Actor.Implementation,
  opts: {
    abilityName: string;
    itemUuid?: string;
    costAmount?: number;
    costType?: "PD" | "PV";
  }
): Promise<string | null> {
  if (!actor.isOwner) return null;

  // Playtest Gamma p. 56: max 1 sustained effect at a time
  const existing = Array.from(actor.effects.values()).filter((e) =>
    e.statuses?.has("sustentando")
  );
  if (existing.length > 0) {
    await endSustainedEffect(actor, `Substituído por ${opts.abilityName}`);
  }

  const combat = game.combat;
  const enteredRound = combat?.round ?? 0;
  const costAmount = Math.max(1, Math.floor(opts.costAmount ?? 1));
  const costType: "PD" | "PV" = opts.costType === "PV" ? "PV" : "PD";
  const sustainedMeta: SustainedEffectFlags = {
    abilityName: opts.abilityName,
    itemUuid: opts.itemUuid,
    costAmount,
    costType,
    linkedEffects: []
  };

  const created = (await actor.createEmbeddedDocuments("ActiveEffect", [
    {
      name: `Sustentando: ${opts.abilityName}`,
      img: CONDITION_MAP.sustentando.img,
      statuses: ["sustentando"],
      description: `Mantendo "${opts.abilityName}" (${costAmount} ${costType}/rodada como ação livre no início de cada rodada). ${CONDITION_MAP.sustentando.description}`,
      origin: opts.itemUuid ?? undefined,
      flags: {
        [SYSTEM_ID]: {
          enteredRound,
          durationType: "sustentado",
          sustained: sustainedMeta
        }
      }
    }
  ] as never)) as unknown as Array<{ id?: string }>;

  ui.notifications?.info(
    `${actor.name} está sustentando "${opts.abilityName}" (${costAmount} ${costType}/rodada).`
  );
  return created?.[0]?.id ?? null;
}

export async function paySustainedUpkeep(actor: Actor.Implementation): Promise<boolean> {
  if (!actor.isOwner) {
    ui.notifications?.warn("Sem permissão para pagar a sustentação deste personagem.");
    return false;
  }

  const sustEffect = Array.from(actor.effects.values()).find(
    (e) => !e.disabled && e.statuses?.has("sustentando")
  );
  if (!sustEffect) {
    ui.notifications?.info(`${actor.name} não está sustentando nenhum efeito.`);
    return false;
  }

  const sysFlags = sustEffect.flags?.[SYSTEM_ID] as { sustained?: SustainedEffectFlags } | undefined;
  const meta = sysFlags?.sustained;
  const abilityName = meta?.abilityName ?? sustEffect.name;
  const costType: "PD" | "PV" = meta?.costType === "PV" ? "PV" : "PD";
  const baseCost = Math.max(1, meta?.costAmount ?? 1);
  const statuses = getActorActiveStatuses(actor);
  const extra = costType === "PD" && statuses.has("alquebrado") ? 1 : 0;
  const totalCost = baseCost + extra;

  const actorSys = getActorSystem(actor);
  const resKey = costType === "PV" ? "pv" : "pd";
  const curVal = actorSys[resKey].value;
  if (curVal < totalCost) {
    ui.notifications?.warn(
      `${actor.name} não possui ${totalCost} ${costType} para sustentar "${abilityName}". Encerrando.`
    );
    await endSustainedEffect(actor, `Sem ${costType} suficiente`);
    return false;
  }

  await actor.update({ system: { [resKey]: { value: curVal - totalCost } } } as never);
  showScrollingText(actor, `-${totalCost} ${costType} (Sustentando)`, costType === "PV" ? "#ff5252" : "#ce93d8");
  ui.notifications?.info(`${actor.name} manteve "${abilityName}" (-${totalCost} ${costType}).`);
  return true;
}

export function registerConditionHooks(): void {
  registerSocketHandler("applyCondition", async (payload) => {
    const actor = await resolveActorFromUuid(String(payload.actorUuid ?? ""));
    if (!actor) return;
    await applyCondition(
      actor,
      String(payload.statusId ?? ""),
      (payload.options as { rounds?: number; origin?: string; durationMeta?: EffectDurationMeta }) ?? {}
    );
  });

  registerSocketHandler("applyCustomEffect", async (payload) => {
    const actor = await resolveActorFromUuid(String(payload.actorUuid ?? ""));
    if (!actor) return;
    await applyCustomEffect(
      actor,
      (payload.effectData as Record<string, unknown>) ?? {},
      payload.durationMeta as EffectDurationMeta | undefined
    );
  });

  registerSocketHandler("removeCondition", async (payload) => {
    const actor = await resolveActorFromUuid(String(payload.actorUuid ?? ""));
    if (!actor) return;
    await removeCondition(actor, String(payload.statusId ?? ""));
  });

  registerSocketHandler("removeEffectById", async (payload) => {
    await removeEffectById(String(payload.actorUuid ?? ""), String(payload.effectId ?? ""));
  });

  registerSocketHandler("endSustained", async (payload) => {
    const actor = await resolveActorFromUuid(String(payload.actorUuid ?? ""));
    if (!actor) return;
    await endSustainedEffect(actor, payload.reason ? String(payload.reason) : undefined);
  });

  registerSocketHandler("linkSustainedEffect", async (payload) => {
    await linkEffectToCaster(
      String(payload.casterUuid ?? ""),
      String(payload.targetActorUuid ?? ""),
      String(payload.effectId ?? "")
    );
  });

  // If user deletes a Sustentando effect manually from Efeitos tab, clean up linked effects too
  Hooks.on("deleteActiveEffect", (effect: ActiveEffect.Implementation, _opts: unknown, userId: string) => {
    if (userId !== game.user?.id) return;
    if (!effect.statuses?.has("sustentando")) return;
    const parent = effect.parent as Actor.Implementation | null;
    if (parent && endingSustainedActors.has(parent.uuid)) return;
    const sysFlags = effect.flags?.[SYSTEM_ID] as { sustained?: SustainedEffectFlags } | undefined;
    for (const ref of sysFlags?.sustained?.linkedEffects ?? []) {
      void removeEffectById(ref.actorUuid, ref.effectId);
    }
  });

  // When PV rises to >= 1, clear Inconsciente, Moribundo, and implied Indefeso (single-client guard)
  Hooks.on("updateActor", (actor: Actor.Implementation, changed: Record<string, unknown>, _opts: unknown, userId: string) => {
    if (actor.type !== "character" || userId !== game.user?.id) return;
    const sysChanged = changed.system as { pv?: { value?: number } } | undefined;
    if (sysChanged?.pv?.value !== undefined && sysChanged.pv.value >= 1) {
      const statuses = getActorActiveStatuses(actor);
      if (statuses.has("inconsciente")) void removeCondition(actor, "inconsciente");
      if (statuses.has("moribundo")) void removeCondition(actor, "moribundo");
      if (!statuses.has("paralisado")) {
        const impliedIndefesoIds = Array.from(actor.effects.values())
          .filter(
            (e) =>
              e.statuses?.has("indefeso") &&
              e.id &&
              ((e.flags?.[SYSTEM_ID] as { impliedBy?: string } | undefined)?.impliedBy === "inconsciente")
          )
          .map((e) => e.id as string);
        if (impliedIndefesoIds.length > 0) {
          void actor.deleteEmbeddedDocuments("ActiveEffect", impliedIndefesoIds);
        }
      }
    }
  });
}
