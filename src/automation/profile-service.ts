import { getActorSystem, getItemSystem, type Op2ActorLike, type Op2ItemLike } from "../types/models";

const profileQueues = new Map<string, Promise<void>>();
const prevLevelByActor = new Map<string, number>();

function enqueueProfileOp(actorUuid: string, fn: () => Promise<void>): Promise<void> {
  const prev = profileQueues.get(actorUuid) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  profileQueues.set(actorUuid, next);
  return next.finally(() => {
    if (profileQueues.get(actorUuid) === next) profileQueues.delete(actorUuid);
  });
}

export function normalizeAbilityName(name?: string | null): string {
  return String(name ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\([^)]*\)/g, "")
    .trim()
    .toLowerCase();
}

export async function syncProfileGrantsOnce(
  actor: Op2ActorLike,
  sourceItem: Op2ItemLike,
  targetLevel: number,
  minLevelExclusive = 0
): Promise<number> {
  if (!actor.isOwner) return 0;
  const grants = getItemSystem(sourceItem).grants ?? [];
  const eligible = grants.filter((g) => g.level > minLevelExclusive && g.level <= targetLevel);
  if (eligible.length === 0) return 0;

  const existingSourceIds = new Set<string>();
  const existingNames = new Set<string>();
  for (const item of actor.items.values()) {
    const coreFlag = (item.flags?.core as { sourceId?: string } | undefined)?.sourceId;
    if (coreFlag) existingSourceIds.add(coreFlag);
    const norm = normalizeAbilityName(item.name);
    if (norm) existingNames.add(norm);
  }

  const itemsToCreate: Record<string, unknown>[] = [];
  for (const grant of eligible) {
    if (!grant.uuid && !grant.name) continue;
    const normGrant = normalizeAbilityName(grant.name);
    if (grant.uuid && existingSourceIds.has(grant.uuid)) continue;
    if (normGrant && existingNames.has(normGrant)) continue;

    if (!grant.uuid) continue;
    const sourceDoc = (await fromUuid(grant.uuid)) as {
      toObject?: () => Record<string, unknown>;
      name?: string;
    } | null;
    if (!sourceDoc?.toObject) continue;

    const itemData = sourceDoc.toObject();
    delete itemData._id;
    const prevFlags = (itemData.flags as Record<string, unknown> | undefined) ?? {};
    const prevCore = (prevFlags.core as Record<string, unknown> | undefined) ?? {};
    itemData.flags = { ...prevFlags, core: { ...prevCore, sourceId: grant.uuid } };

    // Prevent duplicates inside the same batch as well
    existingSourceIds.add(grant.uuid);
    const docNorm = normalizeAbilityName(String(itemData.name ?? grant.name));
    if (docNorm) existingNames.add(docNorm);

    itemsToCreate.push(itemData);
  }

  if (itemsToCreate.length > 0) {
    await actor.createEmbeddedDocuments("Item", itemsToCreate as never);
    ui.notifications?.info(
      `${actor.name}: ${itemsToCreate.length} habilidade(s) concedida(s) por ${sourceItem.name}.`
    );
  }
  return itemsToCreate.length;
}

export async function removeAllPerfilItems(actor: Op2ActorLike): Promise<void> {
  if (!actor.isOwner) return;
  const perfilIds = Array.from(actor.items.values())
    .filter((i) => i.type === "perfil" && i.id)
    .map((i) => i.id as string);
  if (perfilIds.length > 0) {
    await actor.deleteEmbeddedDocuments("Item", perfilIds);
  }
  await actor.update({ system: { perfil: "" } } as never);
  ui.notifications?.info(`Perfil removido de ${actor.name}.`);
}

export function registerProfileHooks(): void {
  Hooks.on(
    "createItem",
    (item: Op2ItemLike, _opts: unknown, userId: string) => {
      if (userId !== game.user?.id) return;
      if (item.type !== "perfil" && item.type !== "vocacao") return;
      const parent = item.parent as Op2ActorLike | null;
      if (!parent || parent.documentName !== "Actor" || parent.type !== "character") return;
      if (!parent.isOwner) return;

      void enqueueProfileOp(parent.uuid, async () => {
        // Deduplicate: delete any older items of the same type (perfil / vocacao)
        const olderIds = Array.from(parent.items.values())
          .filter((i) => i.type === item.type && i.id && i.id !== item.id)
          .map((i) => i.id as string);
        if (olderIds.length > 0) {
          await parent.deleteEmbeddedDocuments("Item", olderIds);
        }

        const actorSys = getActorSystem(parent);
        if (item.type === "perfil") {
          const perfilSys = getItemSystem(item);
          await parent.update({
            system: {
              perfil: item.name,
              ...(perfilSys.themeColor ? { themeColor: perfilSys.themeColor } : {})
            }
          } as never);
        } else {
          await parent.update({
            system: { vocacao: item.name }
          } as never);
        }

        await syncProfileGrantsOnce(parent, item, actorSys.nivel ?? 1, 0);
      });
    }
  );

  Hooks.on("preUpdateActor", (actor: Op2ActorLike, changed: Record<string, unknown>) => {
    if (actor.type !== "character") return;
    const sysChanged = changed.system as { nivel?: number } | undefined;
    if (typeof sysChanged?.nivel === "number") {
      prevLevelByActor.set(actor.uuid, getActorSystem(actor).nivel ?? 1);
    }
  });

  Hooks.on(
    "updateActor",
    (actor: Op2ActorLike, changed: Record<string, unknown>, _opts: unknown, userId: string) => {
      if (actor.type !== "character" || userId !== game.user?.id || !actor.isOwner) return;
      const sysChanged = changed.system as { nivel?: number } | undefined;
      if (typeof sysChanged?.nivel !== "number") return;

      const oldLevel = prevLevelByActor.get(actor.uuid) ?? sysChanged.nivel;
      prevLevelByActor.delete(actor.uuid);
      if (sysChanged.nivel <= oldLevel) return;

      void enqueueProfileOp(actor.uuid, async () => {
        const sources = Array.from(actor.items.values()).filter(
          (i) => i.type === "perfil" || i.type === "vocacao"
        );
        for (const src of sources) {
          await syncProfileGrantsOnce(actor, src, sysChanged.nivel!, oldLevel);
        }
      });
    }
  );
}
