import type { AreaShape } from "../rules/constants";
import { executeAsGMOrLocal, registerSocketHandler } from "../integrations/socket";

export interface PlaceTemplateOptions {
  shape: AreaShape;
  size: number;
  width?: number;
  angle?: number;
  label?: string;
  color?: string;
  casterUuid?: string;
}

export interface SummonTokenOptions {
  actorUuid: string;
  casterUuid?: string;
  label?: string;
}

function getFallbackSpawnPoint(casterUuid?: string): { x: number; y: number } {
  const scene = canvas?.scene as unknown as {
    dimensions?: { sceneX?: number; sceneY?: number; sceneWidth?: number; sceneHeight?: number };
    grid?: { size?: number };
    tokens?: { contents?: Array<{ actor?: { uuid?: string }; x: number; y: number; width?: number }> };
  } | null;

  const gridSize = scene?.grid?.size ?? 100;
  const tokens = scene?.tokens?.contents ?? [];

  if (casterUuid) {
    const casterTok = tokens.find((t) => t.actor?.uuid === casterUuid);
    if (casterTok) {
      return {
        x: casterTok.x + gridSize * Math.max(1, casterTok.width ?? 1),
        y: casterTok.y
      };
    }
  }

  const controlled = (canvas?.tokens?.controlled ?? [])[0] as unknown as { x?: number; y?: number } | undefined;
  if (controlled && typeof controlled.x === "number" && typeof controlled.y === "number") {
    return { x: controlled.x + gridSize, y: controlled.y };
  }

  const d = scene?.dimensions;
  return {
    x: (d?.sceneX ?? 0) + (d?.sceneWidth ?? 1000) / 2,
    y: (d?.sceneY ?? 0) + (d?.sceneHeight ?? 1000) / 2
  };
}

export async function placeMeasuredTemplate(opts: PlaceTemplateOptions): Promise<void> {
  const scene = canvas?.scene;
  if (!scene) {
    ui.notifications?.warn("Nenhuma cena ativa para posicionar a área.");
    return;
  }

  const userColor = (game.user as unknown as { color?: { css?: string } | string })?.color;
  const fillColor =
    opts.color ||
    (typeof userColor === "string" ? userColor : userColor?.css) ||
    "#c52222";

  const baseData: Record<string, unknown> = {
    t: opts.shape,
    distance: Math.max(1, Number(opts.size) || 6),
    direction: 0,
    ...(opts.shape === "cone" ? { angle: opts.angle ?? 53.13 } : {}),
    ...(opts.shape === "ray" ? { width: opts.width ?? 1.5 } : {}),
    fillColor,
    user: game.user?.id
  };

  const stage = (canvas as unknown as {
    stage?: {
      on?: (ev: string, fn: (e: unknown) => void) => void;
      off?: (ev: string, fn: (e: unknown) => void) => void;
    };
    templates?: { activate?: () => void };
  })?.stage;

  const templatesLayer = (canvas as unknown as {
    templates?: { activate?: () => void };
  })?.templates;

  if (stage?.on && stage?.off) {
    try {
      templatesLayer?.activate?.();
    } catch {
      // Non-fatal
    }

    ui.notifications?.info(
      `Clique no mapa para posicionar ${opts.label || "a área"}. (Botão direito cancela)`
    );

    const cleanup = () => {
      stage.off?.("pointerdown", onPointerDown);
    };

    const onPointerDown = (ev: unknown) => {
      const event = ev as {
        button?: number;
        data?: { button?: number; getLocalPosition?: (parent: unknown) => { x: number; y: number } };
        getLocalPosition?: (parent: unknown) => { x: number; y: number };
      };
      const btn = event.button ?? event.data?.button ?? 0;
      cleanup();
      if (btn === 2) {
        ui.notifications?.info("Posicionamento de área cancelado.");
        return;
      }
      const getPos = event.getLocalPosition ?? event.data?.getLocalPosition;
      const pos = getPos ? getPos.call(event.getLocalPosition ? event : event.data, stage) : getFallbackSpawnPoint(opts.casterUuid);
      void scene.createEmbeddedDocuments("MeasuredTemplate", [
        { ...baseData, x: Math.round(pos.x), y: Math.round(pos.y) }
      ] as never);
    };

    stage.on("pointerdown", onPointerDown);
    return;
  }

  // Fallback: create directly at caster token or scene center
  const pos = getFallbackSpawnPoint(opts.casterUuid);
  await scene.createEmbeddedDocuments("MeasuredTemplate", [
    { ...baseData, x: Math.round(pos.x), y: Math.round(pos.y) }
  ] as never);
}

async function resolveOrImportWorldActor(actorUuid: string): Promise<Actor.Implementation | null> {
  if (!actorUuid) return null;

  // Check if already in world Actors by direct UUID or sourceId
  const existing = (game.actors?.contents ?? []).find((a) => {
    const srcId = (a.flags?.core as { sourceId?: string } | undefined)?.sourceId;
    return a.uuid === actorUuid || srcId === actorUuid;
  }) as Actor.Implementation | undefined;
  if (existing) return existing;

  const doc = (await fromUuid(actorUuid)) as Actor.Implementation | null;
  if (!doc) return null;

  // If it's a Compendium Actor, import into world Actors so its token links cleanly
  const isCompendium = Boolean((doc as unknown as { pack?: string | null }).pack);
  if (isCompendium) {
    const obj = (doc as unknown as { toObject: () => Record<string, unknown> }).toObject();
    const prevFlags = (obj.flags as Record<string, unknown> | undefined) ?? {};
    const prevCore = (prevFlags.core as Record<string, unknown> | undefined) ?? {};
    obj.flags = { ...prevFlags, core: { ...prevCore, sourceId: actorUuid } };
    const created = (await Actor.create(obj as never)) as Actor.Implementation | undefined;
    return created ?? null;
  }

  return doc;
}

export async function summonActorToken(opts: SummonTokenOptions): Promise<void> {
  const scene = canvas?.scene;
  if (!scene) {
    ui.notifications?.warn("Nenhuma cena ativa para invocar a criatura/objeto.");
    return;
  }

  const canCreate = Boolean(
    game.user?.isGM ||
      (scene as unknown as { canUserModify?: (u: unknown, action: string) => boolean }).canUserModify?.(
        game.user,
        "create"
      )
  );
  if (!canCreate) {
    await executeAsGMOrLocal("summonToken", {
      actorUuid: opts.actorUuid,
      casterUuid: opts.casterUuid,
      label: opts.label
    });
    ui.notifications?.info("Solicitação de invocação enviada ao Mestre.");
    return;
  }

  const targetActor = await resolveOrImportWorldActor(opts.actorUuid);
  if (!targetActor) {
    ui.notifications?.warn("Ficha de criação/invocação não encontrada.");
    return;
  }

  const pos = getFallbackSpawnPoint(opts.casterUuid);
  const tokenDoc = await (
    targetActor as unknown as {
      getTokenDocument: (data?: Record<string, unknown>) => Promise<{ toObject: () => Record<string, unknown> }>;
    }
  ).getTokenDocument({ x: Math.round(pos.x), y: Math.round(pos.y) });

  await scene.createEmbeddedDocuments("Token", [tokenDoc.toObject()] as never);
  ui.notifications?.info(`${targetActor.name} invocado(a) na cena!`);
}

export function registerCanvasSocketHandlers(): void {
  registerSocketHandler("summonToken", async (payload) => {
    await summonActorToken({
      actorUuid: String(payload.actorUuid ?? ""),
      casterUuid: payload.casterUuid ? String(payload.casterUuid) : undefined,
      label: payload.label ? String(payload.label) : undefined
    });
  });
}
