import { getItemSystem, type Op2ActorLike, type Op2ItemLike } from "../../../types/models";
import { rollAbilityOrItem } from "../../../automation/roll-service";

export const createUpdateData = (path: string, value: unknown): Record<string, unknown> => {
  const keys = path.split(".");
  const updateData: Record<string, unknown> = {};
  let current: Record<string, unknown> = updateData;
  for (let i = 0; i < keys.length - 1; i++) {
    const next: Record<string, unknown> = {};
    current[keys[i]] = next;
    current = next;
  }
  current[keys[keys.length - 1]] = value;
  return { system: updateData };
};

export const formatCosts = (costs?: { amount: number; type: string }[]): string => {
  if (!costs || costs.length === 0) return "";
  return costs.map((c) => `${c.amount} ${c.type}`).join(" + ");
};

export const useItem = async (item: Op2ItemLike): Promise<void> => {
  const actor = item.actor as Op2ActorLike | null;
  if (!actor) return;
  await rollAbilityOrItem(actor, item);
};

export const syncProfileGrants = async (
  actor: Op2ActorLike,
  newLevel: number
): Promise<void> => {
  if (!actor.isOwner) return;

  const grantSources = Array.from(actor.items.values()).filter(
    (i) => i.type === "perfil" || i.type === "vocacao"
  );
  if (grantSources.length === 0) return;

  const itemsToCreate: Record<string, unknown>[] = [];
  for (const src of grantSources) {
    const grants = getItemSystem(src).grants ?? [];
    const grantsToHave = grants.filter((g) => g.level <= newLevel);

    for (const grant of grantsToHave) {
      if (!grant.uuid && !grant.name) continue;
      const alreadyHas = actor.items.some((i) => {
        const coreFlag = (i.flags?.core as { sourceId?: string } | undefined)?.sourceId;
        return (grant.uuid && coreFlag === grant.uuid) || i.name === grant.name;
      });
      if (!alreadyHas && grant.uuid) {
        const sourceItem = await fromUuid(grant.uuid);
        if (sourceItem && (sourceItem as { toObject?: () => Record<string, unknown> }).toObject) {
          const itemData = (sourceItem as { toObject: () => Record<string, unknown> }).toObject();
          const prevFlags = (itemData.flags as Record<string, unknown> | undefined) ?? {};
          const prevCore = (prevFlags.core as Record<string, unknown> | undefined) ?? {};
          itemData.flags = { ...prevFlags, core: { ...prevCore, sourceId: grant.uuid } };
          itemsToCreate.push(itemData);
        }
      }
    }
  }

  if (itemsToCreate.length > 0) {
    await actor.createEmbeddedDocuments("Item", itemsToCreate as never);
    ui.notifications?.info(`Novas Habilidades liberadas para o Nível ${newLevel}!`);
  }
};
