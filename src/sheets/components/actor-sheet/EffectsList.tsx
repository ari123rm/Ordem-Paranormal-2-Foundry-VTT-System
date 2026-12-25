import React, { useState } from "react";
import styles from "./EffectsList.module.scss";
import { CONDITIONS_CATALOG } from "../../../rules/constants";
import { toggleCondition } from "../../../automation/condition-service";
import { getActorActiveStatuses } from "../../../integrations/foundry-helpers";
import type { Op2ActorLike } from "../../../types/models";

type CatalogFilter = "todas" | "condicoes" | "taticas" | "imunidades";

export const EffectsList: React.FC<{ actor: Op2ActorLike }> = ({ actor }) => {
  const effects = Array.from(actor.effects.values());
  const activeStatuses = getActorActiveStatuses(actor);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<CatalogFilter>("todas");

  const deleteEffect = (effectId: string | null) => {
    if (effectId) void actor.deleteEmbeddedDocuments("ActiveEffect", [effectId]);
  };

  const normalizedQuery = search.trim().toLocaleLowerCase("pt-BR");
  const filteredCatalog = CONDITIONS_CATALOG.filter((cond) => {
    if (filter === "condicoes" && (cond.isTactical || cond.isImmunity)) return false;
    if (filter === "taticas" && !cond.isTactical) return false;
    if (filter === "imunidades" && !cond.isImmunity) return false;
    if (!normalizedQuery) return true;
    return (
      cond.name.toLocaleLowerCase("pt-BR").includes(normalizedQuery) ||
      cond.description.toLocaleLowerCase("pt-BR").includes(normalizedQuery)
    );
  });

  return (
    <section className={styles.effectsContainer} aria-label="Condições e Efeitos">
      <div className={styles.sectionHeader}>
        <h3 className={styles.sectionTitle}>
          <i className="fas fa-shield-virus" aria-hidden="true"></i> Condições e Efeitos
          <span className={styles.countBadge}>{effects.length}</span>
        </h3>
      </div>

      {/* EFEITOS ATIVOS */}
      {effects.length === 0 ? (
        <p className={styles.emptyMsg}>Nenhuma condição ou efeito ativo.</p>
      ) : (
        <div className={styles.activeList}>
          {effects.map((effect) => (
            <div
              key={effect.id}
              className={`${styles.activeRow} ${effect.disabled ? styles.isDisabled : ""}`}
            >
              <div className={styles.activeInfo}>
                <img
                  src={effect.img || "icons/svg/aura.svg"}
                  alt=""
                  className={styles.effectIcon}
                />
                <span className={styles.effectName}>{effect.name}</span>
                {effect.disabled && <span className={styles.disabledTag}>Inativo</span>}
              </div>
              <div className={styles.rowActions}>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => void effect.update({ disabled: !effect.disabled })}
                  title={effect.disabled ? "Ativar" : "Desativar"}
                  aria-label={
                    effect.disabled ? `Ativar ${effect.name}` : `Desativar ${effect.name}`
                  }
                >
                  <i
                    className={`fas ${effect.disabled ? "fa-eye-slash" : "fa-eye"}`}
                    aria-hidden="true"
                  ></i>
                </button>
                <button
                  type="button"
                  className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                  onClick={() => deleteEffect(effect.id)}
                  title="Remover"
                  aria-label={`Remover ${effect.name}`}
                >
                  <i className="fas fa-times" aria-hidden="true"></i>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CATÁLOGO RECOLHÍVEL COM BUSCA */}
      <details className={styles.drawer}>
        <summary className={styles.drawerSummary}>
          <span>
            <i className="fas fa-plus-circle" aria-hidden="true"></i> Adicionar condição
          </span>
          <span className={styles.drawerCount}>{CONDITIONS_CATALOG.length}</span>
        </summary>

        <div className={styles.drawerBody}>
          <div className={styles.toolbar}>
            <input
              type="search"
              className={styles.searchInput}
              placeholder="Filtrar condição…"
              aria-label="Filtrar condição"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className={styles.filterPills} role="group" aria-label="Tipo de condição">
              {(
                [
                  ["todas", "Todas"],
                  ["condicoes", "Condições"],
                  ["taticas", "Táticas"],
                  ["imunidades", "Imunidades"]
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`${styles.filterPill} ${filter === id ? styles.isSelected : ""}`}
                  onClick={() => setFilter(id)}
                  aria-pressed={filter === id}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredCatalog.length === 0 ? (
            <p className={styles.noMatch}>Nenhuma condição encontrada para &ldquo;{search}&rdquo;.</p>
          ) : (
            <div className={styles.catalogGrid}>
              {filteredCatalog.map((cond) => {
                const isActive = activeStatuses.has(cond.id);
                return (
                  <button
                    key={cond.id}
                    type="button"
                    className={`${styles.condBtn} ${isActive ? styles.isActive : ""} ${cond.isTactical ? styles.isTactical : ""}`}
                    onClick={() => void toggleCondition(actor, cond.id)}
                    title={cond.description}
                    aria-pressed={isActive}
                  >
                    <img src={cond.img} alt="" className={styles.condIcon} />
                    <span className={styles.condLabel}>{cond.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </details>
    </section>
  );
};
