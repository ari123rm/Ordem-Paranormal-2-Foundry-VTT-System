import { type ManeuverKey } from "../rules/constants";
import { applyCondition, removeCondition } from "../automation/condition-service";
import { applyDamageToActor, applyHealingToActor, type ApplyDamageOptions } from "../automation/damage-service";
import {
  rollCriticalFailureTable,
  rollLesaoTest,
  rollManeuver,
  rollTest,
  rollTraumaTest,
  rollWeaponAttack,
  type RollTestOptions
} from "../automation/roll-service";
import { advanceCombatPhase } from "../combat/combat-phases";
import { ExtendedTestDialog } from "../sheets/components/actor-sheet/ExtendedTestDialog";
import type { Op2ActorLike, Op2ItemLike } from "../types/models";

export function registerTrackableAttributes(): void {
  const cfg = CONFIG.Actor as unknown as {
    trackableAttributes?: Record<string, { bar: string[]; value: string[] }>;
  };
  cfg.trackableAttributes = {
    ...(cfg.trackableAttributes ?? {}),
    character: {
      bar: ["pv", "pd", "pa"],
      value: ["nivel", "nex", "pavor"]
    },
    ameaca: {
      bar: ["pv", "pd"],
      value: ["faseAtual"]
    }
  };

  Hooks.on("preCreateActor", (actor: Actor.Implementation) => {
    const srcProto = (actor as unknown as { _source?: { prototypeToken?: { bar1?: { attribute?: string }; bar2?: { attribute?: string } } } })._source?.prototypeToken;
    const updates: Record<string, unknown> = {};
    if (!srcProto?.bar1?.attribute) updates.bar1 = { attribute: "pv" };
    if (!srcProto?.bar2?.attribute) updates.bar2 = { attribute: "pd" };
    if (Object.keys(updates).length > 0) {
      updates.displayBars = CONST.TOKEN_DISPLAY_MODES?.OWNER_HOVER ?? 20;
      actor.updateSource({ prototypeToken: updates } as never);
    }
  });
}

export function registerModuleCompat(): void {
  // Expose public API at `game.op2` and `game.system.api`
  const sys = (game as unknown as { system?: { version?: string; api?: Record<string, unknown> } }).system;
  const api = {
    version: sys?.version ?? "0.1.0",
    rollTest: async (actor: Actor.Implementation, options: Record<string, unknown>) => {
      await rollTest(actor as Op2ActorLike, options as unknown as RollTestOptions);
    },
    rollWeaponAttack: async (
      actor: Actor.Implementation,
      weapon: Item.Implementation,
      options?: Record<string, unknown>
    ) => {
      await rollWeaponAttack(actor as Op2ActorLike, weapon as Op2ItemLike, options);
    },
    rollManeuver: async (actor: Actor.Implementation, maneuverKey: string) => {
      await rollManeuver(actor as Op2ActorLike, maneuverKey as ManeuverKey);
    },
    applyDamage: async (actor: Actor.Implementation, payload: Record<string, unknown>) => {
      await applyDamageToActor(actor as Op2ActorLike, payload as unknown as ApplyDamageOptions);
    },
    applyHealing: async (
      actor: Actor.Implementation,
      amount: number,
      resource: "pv" | "pd" = "pv"
    ) => {
      await applyHealingToActor(actor as Op2ActorLike, amount, resource);
    },
    applyCondition: async (
      actor: Actor.Implementation,
      statusId: string,
      options?: { rounds?: number }
    ) => {
      await applyCondition(actor, statusId, options);
    },
    removeCondition: async (actor: Actor.Implementation, statusId: string) => {
      await removeCondition(actor, statusId);
    },
    rollLesao: async (
      actor: Actor.Implementation,
      options?: { dtOverride?: number; nonLethalBonus?: boolean }
    ) => {
      await rollLesaoTest(actor as Op2ActorLike, options);
    },
    rollTrauma: async (actor: Actor.Implementation, options?: { dtOverride?: number }) => {
      await rollTraumaTest(actor as Op2ActorLike, options);
    },
    rollFumble: async (actor?: Actor.Implementation) => {
      await rollCriticalFailureTable((actor as Op2ActorLike) ?? null);
    },
    openExtendedTest: (actor?: Actor.Implementation) => {
      ExtendedTestDialog.open((actor as Op2ActorLike) ?? null);
    },
    advanceCombatPhase: async () => {
      await advanceCombatPhase();
    }
  };

  (game as unknown as { op2?: typeof api }).op2 = api;
  if (sys) sys.api = api;
}
