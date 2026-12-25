import React from "react";
import styles from "./AbilitiesList.module.scss";
import { formatCosts, useItem } from "./utils";
import { EnrichedHtml } from "./EnrichedHtml";
import {
  ALCANCE_INFO,
  CONDITION_MAP,
  collectConditionIds,
  formatDuracaoLabel,
  normalizeAlcanceKey,
  normalizeDuracaoTipo
} from "../../../rules/constants";
import { getItemSystem, type Op2ActorLike, type Op2ItemLike } from "../../../types/models";

export const AbilitiesList: React.FC<{ actor: Op2ActorLike; isEditMode?: boolean }> = ({
  actor,
  isEditMode = true
}) => {
  const items = Array.from(actor.items.values()).filter((i) => i.type === "habilidade");

  const handleUseToggle = (item: Op2ItemLike, index: number) => {
    const iSys = getItemSystem(item);
    if (!iSys.uses) return;
    const currentValue = iSys.uses.value;
    const newValue = index + 1 === currentValue ? index : index + 1;
    void item.update({ system: { uses: { value: newValue } } } as never);
  };

  const toggleFavorite = (item: Op2ItemLike) => {
    void item.update({ system: { isFavorite: !getItemSystem(item).isFavorite } } as never);
  };

  const deleteItem = (itemId: string | null) => {
    if (itemId) void actor.deleteEmbeddedDocuments("Item", [itemId]);
  };

  const handleCreate = () => {
    void actor.createEmbeddedDocuments("Item", [
      { name: "Nova Habilidade", type: "habilidade" }
    ] as never);
  };

  const handleDragStart = (e: React.DragEvent, item: Op2ItemLike) => {
    const dragData = { type: "Item", uuid: item.uuid };
    e.dataTransfer.setData("text/plain", JSON.stringify(dragData));
  };

  return (
    <section className={styles.abilitiesContainer} aria-label="Habilidades">
      <div className={styles.sectionHeader}>
        <h3 className={styles.sectionTitle}>
          <i className="fas fa-bolt" aria-hidden="true"></i> Habilidades
          <span className={styles.countBadge}>{items.length}</span>
        </h3>
        {isEditMode && (
          <button type="button" className={styles.addBtn} onClick={handleCreate}>
            <i className="fas fa-plus" aria-hidden="true"></i> Nova Habilidade
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className={styles.emptyMsg}>Arraste Perfis, Vocações ou Habilidades para cá.</p>
      ) : (
        <div className={styles.list}>
          {items.map((item) => {
            const iSys = getItemSystem(item);
            const costStr = formatCosts(iSys.costs);
            return (
              <article
                key={item.id}
                className={styles.abilityCard}
                draggable={true}
                onDragStart={(e) => handleDragStart(e, item)}
              >
                <div className={styles.cardHeader}>
                  <div className={styles.badgeAndName}>
                    <button
                      type="button"
                      className={styles.abilityNameBtn}
                      onClick={() => void useItem(item)}
                      title="Usar Habilidade (Enviar para o Chat)"
                    >
                      {item.name}
                    </button>
                    {iSys.tipo && <span className={styles.typePill}>{iSys.tipo}</span>}
                    {costStr && <span className={styles.costPill}>{costStr}</span>}
                    {iSys.alcance && (
                      <span className={styles.typePill}>
                        {ALCANCE_INFO[normalizeAlcanceKey(iSys.alcance)].shortLabel}
                      </span>
                    )}
                    {normalizeDuracaoTipo(iSys.duracaoTipo || iSys.duracao) !== "instantaneo" && (
                      <span className={styles.typePill}>
                        {formatDuracaoLabel(
                          normalizeDuracaoTipo(iSys.duracaoTipo || iSys.duracao),
                          iSys.duracaoValor,
                          iSys.sustentadoCustoValor,
                          iSys.sustentadoCustoTipo
                        )}
                      </span>
                    )}
                    {(iSys.atividades?.length ?? 0) > 0 && (
                      <span className={styles.costPill} title="Possui ativações configuradas">
                        <i className="fas fa-bolt" aria-hidden="true"></i> {iSys.atividades.length}
                      </span>
                    )}
                    {collectConditionIds(iSys.aplicaCondicao, iSys.aplicaCondicoes).map((cid) => (
                      <span key={cid} className={styles.typePill} title="Aplica condição via chat">
                        {CONDITION_MAP[cid]?.name ?? cid}
                      </span>
                    ))}
                    {Array.from(item.effects?.values?.() ?? []).filter((e) => !e.disabled).length > 0 && (
                      <span className={styles.typePill} title="Possui efeito ativo aplicável via chat">
                        <i className="fas fa-sparkles" aria-hidden="true"></i>{" "}
                        {Array.from(item.effects.values()).filter((e) => !e.disabled).length} efeito(s)
                      </span>
                    )}
                  </div>

                  <div className={styles.controls}>
                    {iSys.uses?.max > 0 && (
                      <div
                        className={styles.usesTrack}
                        aria-label={`Usos: ${iSys.uses.value} de ${iSys.uses.max}`}
                      >
                        {Array.from({ length: Math.min(20, iSys.uses.max) }).map((_, i) => (
                          <button
                            key={i}
                            type="button"
                            className={`${styles.useBox} ${i < iSys.uses.value ? styles.filled : ""}`}
                            onClick={() => handleUseToggle(item, i)}
                            aria-label={`Uso ${i + 1}`}
                          ></button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      className={`${styles.iconBtn} ${iSys.isFavorite ? styles.favActive : ""}`}
                      onClick={() => toggleFavorite(item)}
                      title={iSys.isFavorite ? "Remover dos favoritos" : "Favoritar habilidade"}
                      aria-label={
                        iSys.isFavorite
                          ? `Remover ${item.name} dos favoritos`
                          : `Favoritar ${item.name}`
                      }
                    >
                      <i
                        className={`${iSys.isFavorite ? "fas" : "far"} fa-star`}
                        aria-hidden="true"
                      ></i>
                    </button>

                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => void item.sheet?.render(true)}
                      title="Editar"
                      aria-label={`Editar ${item.name}`}
                    >
                      <i className="fas fa-edit" aria-hidden="true"></i>
                    </button>

                    {isEditMode && (
                      <button
                        type="button"
                        className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                        onClick={() => deleteItem(item.id)}
                        title="Remover"
                        aria-label={`Remover ${item.name}`}
                      >
                        <i className="fas fa-trash" aria-hidden="true"></i>
                      </button>
                    )}
                  </div>
                </div>

                {iSys.description && (
                  <div className={styles.cardBody}>
                    <EnrichedHtml content={iSys.description} />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
