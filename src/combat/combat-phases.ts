import {
  COMBAT_PHASES,
  COMBAT_PHASE_LABELS,
  SYSTEM_ID,
  type CombatPhase
} from "../rules/constants";
import { getSystemSetting } from "../settings";
import { getActorActiveStatuses, escapeHtml } from "../integrations/foundry-helpers";
import { applyDamageToActor } from "../automation/damage-service";
import { endSustainedEffect, type SustainedEffectFlags } from "../automation/condition-service";
import { rollConfusedTable } from "../automation/roll-service";
import { renderCardHeader, wrapChatCard } from "../automation/chat-cards";
import { getChatImage } from "../sheets/components/actor-sheet/ChatHelpers";
import { getActorSystem, type Op2ActorLike } from "../types/models";

export function getCurrentCombatPhase(combat: Combat.Implementation | null | undefined): CombatPhase {
  if (!combat) return "geral";
  const flag = (combat.flags?.[SYSTEM_ID] as { phase?: CombatPhase } | undefined)?.phase;
  return flag && COMBAT_PHASES.includes(flag) ? flag : "geral";
}

export async function setCombatPhase(
  combat: Combat.Implementation,
  phase: CombatPhase
): Promise<void> {
  if (!game.user?.isGM) return;
  if (getCurrentCombatPhase(combat) === phase) return;
  await combat.update({
    flags: { [SYSTEM_ID]: { phase } }
  } as never);
  await ChatMessage.create({
    content: wrapChatCard(
      `<div class="op2-card-footer" style="border-top:none;padding-top:0;justify-content:center;"><strong><i class="fas fa-swords"></i> ${escapeHtml(COMBAT_PHASE_LABELS[phase].toUpperCase())}</strong></div>`
    )
  } as never);
}

export async function advanceCombatPhase(): Promise<void> {
  const combat = game.combat;
  if (!combat || !game.user?.isGM) return;
  const current = getCurrentCombatPhase(combat);
  const idx = COMBAT_PHASES.indexOf(current);
  if (idx < COMBAT_PHASES.length - 1) {
    await setCombatPhase(combat, COMBAT_PHASES[idx + 1]);
  } else {
    await combat.nextRound();
    await setCombatPhase(combat, "geral");
  }
}

async function processRoundTransition(combat: Combat.Implementation): Promise<void> {
  const activeGM = (game.users as unknown as { activeGM?: { isSelf?: boolean } } | undefined)?.activeGM;
  if (activeGM ? !activeGM.isSelf : !game.user?.isGM) return;

  const prevRound = (combat.previous as { round?: number } | undefined)?.round ?? 0;
  if (typeof combat.round !== "number" || combat.round <= prevRound) return;
  const isEndOfRound = prevRound >= 1;

  for (const combatant of combat.combatants.values()) {
    const actor = combatant.actor as Op2ActorLike | null;
    if (!actor) continue;
    const statuses = getActorActiveStatuses(actor);

    // Reset per-round action flags on characters
    const actorSys = getActorSystem(actor);
    if (
      actor.type === "character" &&
      (actorSys.combatState?.actionUsed || actorSys.combatState?.extraActionUsed)
    ) {
      await actor.update({
        system: { combatState: { actionUsed: false, extraActionUsed: false } }
      } as never);
    }

    if (isEndOfRound) {
      // Fustigado: 1d6 recurring damage at end of round (p. 62)
      if (statuses.has("fustigado")) {
        const r = await new Roll("1d6").evaluate();
        await applyDamageToActor(actor, {
          amount: r.total ?? 1,
          damageType: "impacto",
          label: "Fustigado (Fim da Rodada)"
        });
      }

      // Moribundo: Lesão test at end of round, SKIPPING the round it was entered (p. 58)
      if (statuses.has("moribundo") && actor.type === "character") {
        const moribundoEffect = Array.from(actor.effects.values()).find(
          (e) => !e.disabled && e.statuses?.has("moribundo")
        );
        const enteredRound =
          (moribundoEffect?.flags?.["ordemparanormal-v2"] as { enteredRound?: number } | undefined)
            ?.enteredRound ?? 0;
        if (prevRound > enteredRound) {
          const dt = 7 + 3 * (actorSys.lesaoCount ?? 0);
          await ChatMessage.create({
            speaker: ChatMessage.getSpeaker({ actor }),
            content: wrapChatCard(
              `<div class="op2-alert op2-alert-danger"><span><i class="fas fa-heartbeat"></i> <b>${escapeHtml(actor.name)}</b> Moribundo (DT ${dt})</span><button type="button" class="op2-btn op2-btn-xs op2-btn-danger" data-op2-action="roll-lesao" data-target-uuid="${escapeHtml(actor.uuid)}" data-dt="${dt}"><i class="fas fa-dice-d20"></i> Lesão</button></div>`,
              actorSys.themeColor
            )
          } as never);
        }
      }
    }

    // Expire timed ActiveEffects whose duration in rounds has elapsed
    const expiredIds: string[] = [];
    const expiredNames: string[] = [];
    for (const effect of actor.effects.values()) {
      if (effect.disabled || !effect.id) continue;
      const dur = (effect as unknown as { duration?: { rounds?: number; startRound?: number } }).duration;
      const rounds = dur?.rounds ?? 0;
      if (rounds > 0) {
        const effFlags = effect.flags?.[SYSTEM_ID] as { enteredRound?: number } | undefined;
        const startRound = dur?.startRound ?? effFlags?.enteredRound ?? 0;
        if (combat.round >= startRound + rounds) {
          expiredIds.push(effect.id);
          expiredNames.push(effect.name);
        }
      }
    }
    if (expiredIds.length > 0) {
      await actor.deleteEmbeddedDocuments("ActiveEffect", expiredIds);
      ui.notifications?.info(`${actor.name}: efeito(s) expirado(s) (${expiredNames.join(", ")}).`);
    }

    // Sustentando: upkeep at start of round (Playtest Gamma p. 56)
    if (statuses.has("sustentando")) {
      if (
        statuses.has("inconsciente") ||
        statuses.has("moribundo") ||
        statuses.has("atordoado")
      ) {
        await endSustainedEffect(actor, "Incapacitado no início da rodada");
      } else {
        const sustEff = Array.from(actor.effects.values()).find(
          (e) => !e.disabled && e.statuses?.has("sustentando")
        );
        const sustMeta = (
          sustEff?.flags?.[SYSTEM_ID] as { sustained?: SustainedEffectFlags } | undefined
        )?.sustained;
        const abilityName = sustMeta?.abilityName ?? sustEff?.name ?? "Efeito Sustentado";
        const costAmount = Math.max(1, sustMeta?.costAmount ?? 1);
        const costType: "PD" | "PV" = sustMeta?.costType === "PV" ? "PV" : "PD";
        await ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor }),
          content: wrapChatCard(
            `
              ${renderCardHeader({
                img: getChatImage(actor),
                title: `Sustentando: ${abilityName}`,
                subtitle: `${actor.name} · Rodada ${combat.round}`,
                badge: `${costAmount} ${costType}`
              })}
              <div class="op2-card-actions">
                <button type="button" class="op2-btn op2-btn-xs op2-btn-primary" data-op2-action="pay-sustained" data-target-uuid="${escapeHtml(actor.uuid)}"><i class="fas fa-bolt"></i> Manter (-${costAmount} ${costType})</button>
                <button type="button" class="op2-btn op2-btn-xs op2-btn-muted" data-op2-action="end-sustained" data-target-uuid="${escapeHtml(actor.uuid)}"><i class="fas fa-times"></i> Encerrar</button>
              </div>
            `,
            actorSys.themeColor
          ),
          flags: {
            [SYSTEM_ID]: {
              kind: "info",
              sustainedUpkeep: {
                actorUuid: actor.uuid,
                abilityName,
                costAmount,
                costType
              }
            }
          }
        } as never);
      }
    }

    // Confuso: auto-roll 1d6 at start of round (p. 62)
    if (statuses.has("confuso")) {
      await rollConfusedTable(actor);
    }
  }
}

export function registerCombatPhaseHooks(): void {
  Hooks.on("updateCombat", (combat: Combat.Implementation, changed: Record<string, unknown>) => {
    if (!getSystemSetting("autoCombatPhases", true)) return;
    if (typeof changed.round === "number") {
      void processRoundTransition(combat);
    }
  });

  Hooks.on("renderCombatTracker" as never, ((_app: unknown, htmlOrEl: HTMLElement | ArrayLike<HTMLElement>) => {
    if (!getSystemSetting("autoCombatPhases", true)) return;
    const combat = game.combat;
    if (!combat) return;

    const root: HTMLElement | null =
      htmlOrEl instanceof HTMLElement ? htmlOrEl : (htmlOrEl?.[0] ?? null);
    if (!root) return;

    // Remove existing banners to avoid duplicates on re-render
    root.querySelectorAll(".op2-phase-banner").forEach((el) => el.remove());

    const themeMode = getSystemSetting<"dark" | "light">("themeMode", "dark");
    const current = getCurrentCombatPhase(combat);
    const banner = document.createElement("div");
    banner.className = `op2-phase-banner op2-theme-${themeMode}`;
    banner.innerHTML = `
      <div class="op2-phase-pills">
        ${COMBAT_PHASES.map(
          (p) =>
            `<button type="button" class="op2-phase-pill ${p === current ? "is-active" : ""}" data-op2-phase="${p}" ${game.user?.isGM ? "" : "disabled"}>${p === "geral" ? "Geral" : p === "distancia" ? "Distância" : "Corpo a Corpo"}</button>`
        ).join("")}
      </div>
      ${game.user?.isGM ? `<button type="button" class="op2-phase-next" title="Avançar Fase"><i class="fas fa-forward"></i></button>` : ""}
    `;

    const header = root.querySelector(".combat-tracker-header") ?? root.firstElementChild;
    if (header && header.parentElement) {
      header.insertAdjacentElement("afterend", banner);
    } else {
      root.prepend(banner);
    }

    if (game.user?.isGM) {
      banner.querySelectorAll<HTMLButtonElement>("[data-op2-phase]").forEach((btn) => {
        btn.addEventListener("click", (ev) => {
          ev.preventDefault();
          const phase = btn.dataset.op2Phase as CombatPhase;
          void setCombatPhase(combat, phase);
        });
      });
      banner.querySelector(".op2-phase-next")?.addEventListener("click", (ev) => {
        ev.preventDefault();
        void advanceCombatPhase();
      });
    }
  }) as never);
}
