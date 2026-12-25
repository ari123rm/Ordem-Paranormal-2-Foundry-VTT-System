import { SYSTEM_ID } from "../rules/constants";

export type SocketAction =
  | "applyDamage"
  | "undoDamage"
  | "applyHealing"
  | "applyCondition"
  | "applyCustomEffect"
  | "removeCondition"
  | "removeEffectById"
  | "endSustained"
  | "linkSustainedEffect"
  | "summonToken"
  | "advanceThreatPhase";

export interface SocketMessage {
  action: SocketAction;
  payload: Record<string, unknown>;
}

type SocketHandler = (payload: Record<string, unknown>) => Promise<void>;

const handlers = new Map<SocketAction, SocketHandler>();
const SOCKET_CHANNEL = `system.${SYSTEM_ID}`;

export function registerSocketHandler(action: SocketAction, handler: SocketHandler): void {
  handlers.set(action, handler);
}

export function initSockets(): void {
  const socket = game.socket as unknown as {
    on?: (channel: string, cb: (msg: SocketMessage) => void) => void;
  };
  socket?.on?.(SOCKET_CHANNEL, async (msg: SocketMessage) => {
    // Only the single active GM executes socketed actions to prevent multi-GM duplication
    const activeGM = (game.users as unknown as { activeGM?: { isSelf?: boolean } } | undefined)?.activeGM;
    if (activeGM ? !activeGM.isSelf : !game.user?.isGM) return;
    if (!msg?.action) return;
    const handler = handlers.get(msg.action);
    if (handler) {
      try {
        await handler(msg.payload);
      } catch (err) {
        console.error(`[OP2] Socket handler failed for ${msg.action}:`, err);
      }
    }
  });
}

export async function executeAsGMOrLocal(
  action: SocketAction,
  payload: Record<string, unknown>
): Promise<boolean> {
  if (game.user?.isGM) {
    const handler = handlers.get(action);
    if (handler) {
      await handler(payload);
      return true;
    }
    return false;
  }

  const hasActiveGM = game.users?.some((u) => u.active && u.isGM) ?? false;
  if (!hasActiveGM) {
    ui.notifications?.warn("Sem Mestre conectado para executar esta ação em outro token.");
    return false;
  }

  const socket = game.socket as unknown as {
    emit?: (channel: string, msg: SocketMessage) => void;
  };
  socket?.emit?.(SOCKET_CHANNEL, { action, payload });
  return true;
}
