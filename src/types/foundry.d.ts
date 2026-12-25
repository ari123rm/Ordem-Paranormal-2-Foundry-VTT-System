interface Op2Api {
  rollTest: (actor: Actor.Implementation, options: Record<string, unknown>) => Promise<void>;
  rollWeaponAttack: (
    actor: Actor.Implementation,
    weapon: Item.Implementation,
    options?: Record<string, unknown>
  ) => Promise<void>;
  rollManeuver: (actor: Actor.Implementation, maneuverKey: string) => Promise<void>;
  applyDamage: (actor: Actor.Implementation, payload: Record<string, unknown>) => Promise<void>;
  applyHealing: (
    actor: Actor.Implementation,
    amount: number,
    resource?: "pv" | "pd"
  ) => Promise<void>;
  applyCondition: (
    actor: Actor.Implementation,
    statusId: string,
    options?: { rounds?: number }
  ) => Promise<void>;
  removeCondition: (actor: Actor.Implementation, statusId: string) => Promise<void>;
  rollLesao: (
    actor: Actor.Implementation,
    options?: { dtOverride?: number; nonLethalBonus?: boolean }
  ) => Promise<void>;
  rollTrauma: (
    actor: Actor.Implementation,
    options?: { dtOverride?: number }
  ) => Promise<void>;
  rollFumble: (actor?: Actor.Implementation) => Promise<void>;
  openExtendedTest: (actor?: Actor.Implementation) => void;
  advanceCombatPhase: () => Promise<void>;
  version: string;
}

declare global {
  interface Game {
    op2?: Op2Api;
    dice3d?: {
      waitFor3DAnimationByMessageID?: (messageId: string) => Promise<void>;
    };
    socketlib?: {
      registerSystem: (systemId: string) => {
        register: (name: string, fn: (...args: unknown[]) => unknown) => void;
        executeAsGM: <T = unknown>(name: string, ...args: unknown[]) => Promise<T>;
      };
    };
  }
}

export {};
