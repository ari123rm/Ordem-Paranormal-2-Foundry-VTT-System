import React, { useState } from "react";
import styles from "./EffectsList.module.scss";
import {
  CONDITIONS_CATALOG,
  CONDITION_CATEGORY_LABELS,
  CONDITION_MAP,
  type ConditionDefinition
} from "../../../rules/constants";
import { toggleCondition } from "../../../automation/condition-service";
import { getActorActiveStatuses } from "../../../integrations/foundry-helpers";
import type { Op2ActorLike } from "../../../types/models";

type CatalogFilter = "todas" | "condicoes" | "taticas";

export const EffectsList: React.FC<{ actor: Op2ActorLike }> = ({ actor }) => {
  const effects = Array.from(actor.effects.values());
  const activeStatuses = getActorActiveStatuses(actor);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<CatalogFilter>("todas");

  const deleteEffect = (effectId: string | null) => {
    if (effectId) void actor.deleteEmbeddedDocuments("ActiveEffect", [effectId]);
  };

  const normalizedQuery = search.trim().toLocaleLowerCase("pt-BR");
  const matchesQuery = (cond: ConditionDefinition) => {
    if (!normalizedQuery) return true;
    return (
      cond.name.toLocaleLowerCase("pt-BR").includes(normalizedQuery) ||
      cond.description.toLocaleLowerCase("pt-BR").includes(normalizedQuery)
    );
  };

  const regularConds = CONDITIONS_CATALOG.filter((c) => c.category === "condicao" && matchesQuery(c));
  const tacticalConds = CONDITIONS_CATALOG.filter((c) => c.category === "tatica" && matchesQuery(c));
  const showRegular = filter === "todas" || filter === "condicoes";
  const showTactical = filter === "todas" || filter === "taticas";
  const totalMatches = (showRegular ? regularConds.length : 0) + (showTactical ? tacticalConds.length : 0);

  const getEffectCategory = (effect: { statuses?: Set<string> }): "condicao" | "tatica" | null => {
    for (const s of effect.statuses ?? []) {
      const def = CONDITION_MAP[String(s)];
      if (def) return def.category;
    }
    return null;
  };

  const renderCatalogSection = (
    cat: "condicao" | "tatica",
    icon: string,
    items: ConditionDefinition[]
  ) => {
    if (items.length === 0) return null;
    const meta = CONDITION_CATEGORY_LABELS[cat];
    return (
      <div className={`${styles.catalogSection} ${cat === "tatica" ? styles.secTatica : styles.secCondicao}`}>
        <div className={styles.catalogSectionHeader}>
          <span className={styles.catalogSectionTitle}>
            <i className={`fas ${icon}`} aria-hidden="true"></i> {meta.label}
          </span>
          <span className={styles.catalogSectionCount}>{items.length}</span>
        </div>
        <div className={styles.catalogGrid}>
          {items.map((cond) => {
            const isActive = activeStatuses.has(cond.id);
            return (
              <button
                key={cond.id}
                type="button"
                className={`${styles.condBtn} ${isActive ? styles.isActive : ""} ${cond.category === "tatica" ? styles.isTactical : ""}`}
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
      </div>
    );
  };

  return (
    <section className={styles.effectsContainer} aria-label="Condições e Efeitos">
      <div className={styles.sectionHeader}>
        <h3 className={styles.sectionTitle}>
          <i className="fas fa-shield-virus" aria-hidden="true"></i> Condições &amp; Efeitos
          <span className={styles.countBadge}>{effects.length}</span>
        </h3>
      </div>

      {/* EFEITOS ATIVOS */}
      {effects.length === 0 ? (
        <p className={styles.emptyMsg}>Nenhuma condição ou efeito ativo.</p>
      ) : (
        <div className={styles.activeList}>
          {effects.map((effect) => {
            const cat = getEffectCategory(effect);
            const catLabel = cat ? CONDITION_CATEGORY_LABELS[cat].shortLabel : "Efeito";
            return (
              <div
                key={effect.id}
                className={`${styles.activeRow} ${cat === "tatica" ? styles.isTacticalRow : ""} ${effect.disabled ? styles.isDisabled : ""}`}
              >
                <div className={styles.activeInfo}>
                  <img
                    src={effect.img || "icons/svg/aura.svg"}
                    alt=""
                    className={styles.effectIcon}
                  />
                  <span className={styles.effectName}>{effect.name}</span>
                  <span
                    className={`${styles.catBadge} ${
                      cat === "tatica"
                        ? styles.catTatica
                        : cat === "condicao"
                          ? styles.catCondicao
                          : styles.catOutro
                    }`}
                  >
                    {catLabel}
                  </span>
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
            );
          })}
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
                  ["taticas", "Condições Táticas"]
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

          {totalMatches === 0 ? (
            <p className={styles.noMatch}>Nenhuma condição encontrada para &ldquo;{search}&rdquo;.</p>
          ) : (
            <div className={styles.catalogSections}>
              {showRegular && renderCatalogSection("condicao", "fa-exclamation-circle", regularConds)}
              {showTactical && renderCatalogSection("tatica", "fa-chess-knight", tacticalConds)}
            </div>
          )}
        </div>
      </details>
    </section>
  );
};
