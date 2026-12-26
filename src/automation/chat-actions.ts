import { SYSTEM_ID, collectConditionIds, shiftPavorDie } from "../rules/constants";
import { getSystemSetting } from "../settings";
import { resolveActorFromUuid } from "../integrations/foundry-helpers";
import {
  advanceThreatPhase,
  applyDamageToActor,
  applyHealingToActor,
  undoDamageSnapshot
} from "./damage-service";
import {
  applyCondition,
  applyCustomEffect,
  endSustainedEffect,
  paySustainedUpkeep
} from "./condition-service";
import { placeMeasuredTemplate, summonActorToken } from "./canvas-service";
import {
  rollCriticalFailureTable,
  rollLesaoTable,
  rollLesaoTest,
  rollTest,
  rollTraumaTable,
  rollTraumaTest
} from "./roll-service";
import { getActorSystem, type Op2ActorLike, type Op2ChatFlags } from "../types/models";

function getTargetActorsForAction(btn: HTMLElement): Op2ActorLike[] {
  const explicitUuid = btn.dataset.targetUuid;
  if (explicitUuid) {
    // Handled async by caller
    return [];
  }
  const controlled = canvas?.tokens?.controlled ?? [];
  if (controlled.length > 0) {
    return controlled
      .map((t) => t.actor as Op2ActorLike | null)
      .filter((a): a is Op2ActorLike => Boolean(a));
  }
  const targets = game.user?.targets;
  if (targets && targets.size > 0) {
    return Array.from(targets)
      .map((t) => t.actor as Op2ActorLike | null)
      .filter((a): a is Op2ActorLike => Boolean(a));
  }
  const userChar = (game.user as unknown as { character?: Op2ActorLike | null })?.character;
  if (userChar) return [userChar];
  return [];
}

async function resolveButtonTargets(btn: HTMLElement): Promise<Op2ActorLike[]> {
  if (btn.dataset.targetUuid) {
    const single = await resolveActorFromUuid(btn.dataset.targetUuid);
    return single ? [single] : [];
  }
  const selected = getTargetActorsForAction(btn);
  if (selected.length > 0) return selected;
  ui.notifications?.warn(
    "Selecione um token no mapa (ou vincule um personagem ao usuário) para aplicar este efeito."
  );
  return [];
}

async function handleChatActionClick(
  action: string,
  btn: HTMLElement,
  message: ChatMessage.Implementation
): Promise<void> {
  const flags = (message.flags?.[SYSTEM_ID] as Op2ChatFlags | undefined) ?? {};

  switch (action) {
    case "apply-damage":
    case "apply-damage-half":
    case "apply-damage-pa": {
      if (!flags.damage) return;
      const targets = await resolveButtonTargets(btn);
      const amount =
        action === "apply-damage-half"
          ? Math.floor(flags.damage.amount / 2)
          : flags.damage.amount;
      for (const t of targets) {
        await applyDamageToActor(t, {
          amount,
          damageType: flags.damage.damageType,
          element: flags.damage.element,
          isLoss: flags.damage.isLoss,
          isFirearm: flags.damage.isFirearm,
          isPungente: flags.damage.isPungente,
          isNonLethal: flags.damage.isNonLethal,
          useArmorPoint: action === "apply-damage-pa",
          label: flags.damage.label,
          sourceMessageId: message.id ?? undefined
        });
      }
      return;
    }

    case "apply-maneuver-rb": {
      const rb = Number(btn.dataset.rb ?? 0);
      if (rb <= 0) return;
      const targets = await resolveButtonTargets(btn);
      for (const t of targets) {
        await applyDamageToActor(t, {
          amount: rb,
          damageType: "impacto",
          label: "Derrubar (Margem 5+)",
          sourceMessageId: message.id ?? undefined
        });
      }
      return;
    }

    case "undo-damage": {
      const snaps = flags.undoSnapshots ?? [];
      const targetUuid = btn.dataset.targetUuid;
      const matched = targetUuid
        ? snaps.filter((s) => s.targetUuid === targetUuid)
        : snaps;
      if (matched.length === 0) {
        ui.notifications?.info("Nenhum snapshot de dano para desfazer.");
        return;
      }
      for (const snap of matched) {
        await undoDamageSnapshot(snap);
      }
      return;
    }

    case "apply-heal": {
      if (!flags.heal) return;
      const targets = await resolveButtonTargets(btn);
      for (const t of targets) {
        await applyHealingToActor(t, flags.heal.amount, flags.heal.resource);
      }
      return;
    }

    case "apply-condition": {
      const condId = btn.dataset.condition || flags.conditionToApply;
      if (!condId) return;
      const targets = await resolveButtonTargets(btn);
      for (const t of targets) {
        await applyCondition(t, condId, {
          durationMeta: flags.effectDuration
        });
      }
      return;
    }

    case "apply-all-conditions": {
      const condIds = collectConditionIds(flags.conditionToApply, flags.conditionsToApply);
      if (condIds.length === 0) return;
      const targets = await resolveButtonTargets(btn);
      for (const t of targets) {
        for (const condId of condIds) {
          await applyCondition(t, condId, {
            durationMeta: flags.effectDuration
          });
        }
      }
      return;
    }

    case "apply-item-effect": {
      const idx = Number(btn.dataset.effectIndex ?? 0);
      const entry = flags.itemEffects?.[idx];
      if (!entry?.effectData) return;
      const targets = await resolveButtonTargets(btn);
      for (const t of targets) {
        await applyCustomEffect(t, entry.effectData, flags.effectDuration);
      }
      return;
    }

    case "place-template": {
      if (!flags.template) return;
      await placeMeasuredTemplate(flags.template);
      return;
    }

    case "summon-actor": {
      if (!flags.summon) return;
      await summonActorToken({
        actorUuid: flags.summon.actorUuid,
        casterUuid: flags.summon.casterUuid,
        label: flags.summon.label
      });
      return;
    }

    case "pay-sustained": {
      const targets = await resolveButtonTargets(btn);
      if (targets[0]) {
        await paySustainedUpkeep(targets[0]);
      }
      return;
    }

    case "end-sustained": {
      const targets = await resolveButtonTargets(btn);
      if (targets[0]) {
        await endSustainedEffect(targets[0], "Encerrado pelo personagem");
      }
      return;
    }

    case "roll-poi-check": {
      const skillKey = (btn.dataset.skillKey || "") as import("../rules/constants").SkillKey;
      const skillLabel = btn.dataset.skillLabel || skillKey;
      const dt = Number(btn.dataset.dt ?? 0);
      const poiName = btn.dataset.poiName || "";
      if (!skillKey) return;
      const actors = getTargetActorsForAction(btn);
      const roller = actors[0];
      if (!roller) {
        ui.notifications?.warn(
          "Selecione um token no mapa (ou vincule um personagem ao usuário) para rolar o teste."
        );
        return;
      }
      const rollerSys = getActorSystem(roller);
      const skillData = rollerSys.pericias[skillKey];
      if (!skillData) {
        ui.notifications?.warn(`Perícia '${skillLabel}' não encontrada na ficha de ${roller.name}.`);
        return;
      }
      await rollTest(roller, {
        skillName: poiName ? `${skillLabel} — ${poiName}` : skillLabel,
        skillKey,
        baseAttrKey: (skillData.base as "fisico" | "mente" | "emocao") ?? "mente",
        skillValue: skillData.value,
        dtOverride: Number.isFinite(dt) && dt > 0 ? dt : null
      });
      return;
    }

    case "roll-defense": {
      const targets = getTargetActorsForAction(btn);
      const defender = targets[0];
      if (!defender) {
        ui.notifications?.warn("Selecione o token que vai se defender.");
        return;
      }
      const isMelee = flags.attack?.attackType === "melee";
      const skillKey = isMelee ? "luta" : "acrobacia";
      const skillData = getActorSystem(defender).pericias[skillKey];
      await rollTest(defender, {
        skillName: `Defender-se (${skillKey.toUpperCase()})`,
        skillKey,
        baseAttrKey: (skillData.base as "fisico" | "mente" | "emocao") ?? "fisico",
        skillValue: skillData.value,
        dtOverride: flags.attack?.attackTotal ?? 10,
        bonusDicePreset: [6]
      });
      return;
    }

    case "roll-save": {
      if (!flags.save) return;
      const targets = getTargetActorsForAction(btn);
      if (targets.length === 0) {
        ui.notifications?.warn("Selecione um ou mais tokens para rolar o teste de resistência.");
        return;
      }
      for (const t of targets) {
        const tSys = getActorSystem(t);
        if (flags.save.nexImune !== undefined && t.type === "character" && (tSys.nex ?? 0) >= flags.save.nexImune) {
          ui.notifications?.info(`${t.name} é imune (NEX ${tSys.nex}% ≥ ${flags.save.nexImune}%).`);
          continue;
        }
        const sk = flags.save.pericia;
        const skillData = tSys.pericias[sk];
        const res = await rollTest(t, {
          skillName: `Resistir: ${flags.save.label}`,
          skillKey: sk,
          baseAttrKey: (skillData.base as "fisico" | "mente" | "emocao") ?? "emocao",
          skillValue: skillData.value,
          dtOverride: flags.save.dt
        });
        if (!res) continue;
        if (flags.save.damageAmount && flags.save.damageAmount > 0) {
          let dmg = flags.save.damageAmount;
          if (res.isSuccess) {
            dmg = flags.save.efeito === "evita" ? 0 : Math.floor(dmg / 2);
          }
          if (dmg > 0) {
            await applyDamageToActor(t, {
              amount: dmg,
              damageType: flags.save.damageType ?? "emocional",
              element: flags.save.damageElement ?? "mundano",
              isLoss: flags.save.isLoss,
              label: flags.save.label
            });
          }
        }
        const saveCondIds = collectConditionIds(
          flags.save.aplicaCondicao,
          flags.save.aplicaCondicoes
        );
        if (!res.isSuccess && saveCondIds.length > 0) {
          for (const condId of saveCondIds) {
            await applyCondition(t, condId, { durationMeta: flags.effectDuration });
          }
        }
        if (!res.isSuccess && flags.save.aplicaPavor && t.type === "character" && t.isOwner) {
          const next = tSys.pavor === 0 ? 6 : shiftPavorDie(tSys.pavor, 1);
          await t.update({ system: { pavor: next } } as never);
        }
      }
      return;
    }

    case "roll-fumble": {
      const actor = btn.dataset.targetUuid
        ? await resolveActorFromUuid(btn.dataset.targetUuid)
        : null;
      await rollCriticalFailureTable(actor);
      return;
    }

    case "roll-lesao": {
      const targets = await resolveButtonTargets(btn);
      if (targets[0]) {
        await rollLesaoTest(targets[0], {
          dtOverride: btn.dataset.dt ? Number(btn.dataset.dt) : undefined,
          nonLethalBonus: btn.dataset.nonLethal === "1"
        });
      }
      return;
    }

    case "roll-lesao-table": {
      const targets = await resolveButtonTargets(btn);
      if (targets[0]) {
        await rollLesaoTable(targets[0], btn.dataset.nonLethal === "1");
      }
      return;
    }

    case "roll-trauma": {
      const targets = await resolveButtonTargets(btn);
      if (targets[0]) {
        await rollTraumaTest(targets[0], {
          dtOverride: btn.dataset.dt ? Number(btn.dataset.dt) : undefined
        });
      }
      return;
    }

    case "roll-trauma-table": {
      const targets = await resolveButtonTargets(btn);
      if (targets[0]) {
        await rollTraumaTable(targets[0]);
      }
      return;
    }

    case "advance-phase": {
      const targets = await resolveButtonTargets(btn);
      if (targets[0]) {
        await advanceThreatPhase(targets[0]);
      }
      return;
    }
  }
}

export function registerChatHooks(): void {
  // Foundry v14 native DOM hook (no jQuery!)
  Hooks.on(
    "renderChatMessageHTML" as never,
    ((message: ChatMessage.Implementation, html: HTMLElement) => {
      if (!(html instanceof HTMLElement)) return;
      const themeMode = getSystemSetting<"dark" | "light">("themeMode", "dark");
      html.classList.add(`op2-theme-${themeMode}`);

      const speakerActor = (
        (ChatMessage as unknown as { getSpeakerActor?: (s: unknown) => Op2ActorLike | null }).getSpeakerActor?.(message.speaker) ??
        (message.speaker?.actor ? (game.actors?.get(message.speaker.actor) as Op2ActorLike | undefined) : null)
      ) as Op2ActorLike | null;
      const actorColor = speakerActor ? getActorSystem(speakerActor).themeColor : undefined;
      const authorColor = (message.author as unknown as { color?: { css?: string } | string })?.color;
      const cssAuthorColor = typeof authorColor === "string" ? authorColor : authorColor?.css;
      const themeColor = actorColor || cssAuthorColor || "#c52222";
      html.style.setProperty("--op2-theme", themeColor);

      const isCustomCard = Boolean(html.querySelector(".op2-card, .op2-chat-card, .op2-item-card"));
      if (isCustomCard) {
        html.style.borderLeftColor = themeColor;

        const formulaEl = html.querySelector(".dice-formula");
        if (formulaEl?.textContent) {
          formulaEl.textContent = formulaEl.textContent.replace(/\[.*?\]/g, "");
        }
      } else {
        html.classList.add("op2-default-message");
      }

      // Bind interactive action buttons
      html.querySelectorAll<HTMLElement>("[data-op2-action]").forEach((btn) => {
        if (btn.dataset.op2Bound === "1") return;
        btn.dataset.op2Bound = "1";
        btn.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          const action = btn.dataset.op2Action;
          if (action) {
            void handleChatActionClick(action, btn, message).catch((err) => {
              console.error(`[OP2] Chat action '${action}' failed:`, err);
              ui.notifications?.error(`Erro na ação '${action}'.`);
            });
          }
        });
      });
    }) as never
  );
}
