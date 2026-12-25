import React from "react";
import styles from "./InventoryTab.module.scss";
import { WEALTH_CATEGORIES } from "../../../rules/constants";
import { useItem } from "./utils";
import {
  getActorSystem,
  getItemSystem,
  type Op2ActorLike,
  type Op2ItemLike
} from "../../../types/models";

interface InventoryTabProps {
  actor: Op2ActorLike;
  updateField: (path: string, value: unknown) => Promise<unknown>;
  isEditMode?: boolean;
}

const SLOT_KEYS = ["I", "II", "III", "IV", "V", "VI"] as const;

const TRAINING_ITEMS = [
  ["historicas", "Armas Históricas"],
  ["taticas", "Armas Táticas"],
  ["pesadas", "Armas Pesadas"],
  ["vestuarioHistorico", "Vest. Histórico"],
  ["vestuarioTatico", "Vest. Tático"],
  ["vestuarioPesado", "Vest. Pesado"]
] as const;

export const InventoryTab: React.FC<InventoryTabProps> = ({
  actor,
  updateField,
  isEditMode = true
}) => {
  const sys = getActorSystem(actor);
  const enc = actor.op2Derived?.encumbrance;
  const wealth =
    WEALTH_CATEGORIES.find((w) => w.level === sys.riqueza) ?? WEALTH_CATEGORIES[1];

  const items = Array.from(actor.items.values()).filter((i) =>
    ["arma", "protecao", "equipamento"].includes(i.type)
  );

  const trainedCount = TRAINING_ITEMS.filter(([k]) => Boolean(sys.treinamentos?.[k])).length;

  const createItem = (type: "arma" | "protecao" | "equipamento", name: string) => {
    void actor.createEmbeddedDocuments("Item", [{ name, type }] as never);
  };

  const toggleEquip = (item: Op2ItemLike) => {
    const iSys = getItemSystem(item);
    if (item.type === "arma") {
      void item.update({ system: { equipado: !iSys.equipado } } as never);
    } else if (item.type === "protecao") {
      void item.update({ system: { vestido: !iSys.vestido } } as never);
    } else {
      void item.update({ system: { empunhado: !iSys.empunhado } } as never);
    }
  };

  const toggleFavorite = (item: Op2ItemLike) => {
    const iSys = getItemSystem(item);
    void item.update({ system: { isFavorite: !iSys.isFavorite } } as never);
  };

  const cargaClass = enc?.isOverMax
    ? styles.isDanger
    : enc?.isOverloaded
      ? styles.isWarn
      : styles.isOk;

  return (
    <div className={styles.inventoryLayout}>
      {/* RESUMO DE CARGA E RIQUEZA */}
      <section className={styles.summaryBar} aria-label="Resumo de Carga e Riqueza">
        <div className={styles.summaryStats}>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Carga</span>
            <span className={`${styles.summaryValue} ${cargaClass}`}>
              {enc?.usedSpaces ?? 0} / {enc?.normalLimit ?? 6}
            </span>
            <span className={styles.summaryMuted}>(Máx {enc?.maxLimit ?? 12})</span>
            {enc?.isOverloaded && <span className={styles.warnBadge}>Lento</span>}
          </div>

          <span className={styles.sep} aria-hidden="true">
            ·
          </span>

          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Mãos</span>
            <span className={styles.summaryValue}>{enc?.handsUsed ?? 0} / 2</span>
          </div>

          <span className={styles.sep} aria-hidden="true">
            ·
          </span>

          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Vestidos</span>
            <span className={styles.summaryValue}>{enc?.wornUsed ?? 0} / 2</span>
          </div>
        </div>

        <label className={styles.wealthInline}>
          <span className={styles.summaryLabel}>Riqueza</span>
          {isEditMode ? (
            <select
              className={styles.wealthSelect}
              value={sys.riqueza}
              onChange={(e) => void updateField("riqueza", Number(e.target.value))}
            >
              {WEALTH_CATEGORIES.map((w) => (
                <option key={w.level} value={w.level}>
                  {w.level}. {w.name}
                </option>
              ))}
            </select>
          ) : (
            <strong className={styles.summaryValue}>
              {wealth.level}. {wealth.name}
            </strong>
          )}
        </label>
      </section>

      {/* INVENTÁRIO */}
      <section className={styles.card} aria-label="Inventário">
        <div className={styles.cardHeader}>
          <h3 className={styles.cardTitle}>
            <i className="fas fa-backpack" aria-hidden="true"></i> Inventário
            <span className={styles.countBadge}>{items.length}</span>
          </h3>
          {isEditMode && (
            <div className={styles.btnGroup}>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary}`}
                onClick={() => createItem("arma", "Nova Arma")}
              >
                + Arma
              </button>
              <button
                type="button"
                className={styles.btn}
                onClick={() => createItem("protecao", "Nova Proteção")}
              >
                + Proteção
              </button>
              <button
                type="button"
                className={styles.btn}
                onClick={() => createItem("equipamento", "Novo Item")}
              >
                + Item
              </button>
            </div>
          )}
        </div>

        {items.length === 0 ? (
          <p className={styles.emptyState}>Inventário vazio.</p>
        ) : (
          <div className={styles.itemList}>
            {items.map((item) => {
              const iSys = getItemSystem(item);
              const isEquipped =
                item.type === "arma"
                  ? iSys.equipado
                  : item.type === "protecao"
                    ? iSys.vestido
                    : iSys.empunhado;
              const canFavorite = item.type === "arma" || item.type === "equipamento";
              const actCount = iSys.atividades?.length ?? 0;
              return (
                <div key={item.id} className={styles.itemRow}>
                  <div className={styles.itemInfo}>
                    <div className={styles.itemMain}>
                      <strong className={styles.itemName}>{item.name}</strong>
                      <span className={styles.typePill}>{item.type}</span>
                      {actCount > 0 && (
                        <span className={styles.activityBadge} title={`${actCount} ativação(ões)`}>
                          <i className="fas fa-bolt" aria-hidden="true"></i> {actCount}
                        </span>
                      )}
                    </div>
                    <span className={styles.itemMeta}>
                      {iSys.espacos} esp. · Preço {iSys.preco} · Qtd {iSys.quantidade}
                    </span>
                  </div>
                  <div className={styles.itemActions}>
                    {canFavorite && (
                      <button
                        type="button"
                        className={`${styles.starBtn} ${iSys.isFavorite ? styles.isStarred : ""}`}
                        onClick={() => toggleFavorite(item)}
                        title={
                          iSys.isFavorite ? "Remover dos Atalhos" : "Fixar nos Atalhos (Principal)"
                        }
                        aria-label={
                          iSys.isFavorite
                            ? `Desfavoritar ${item.name}`
                            : `Favoritar ${item.name}`
                        }
                        aria-pressed={Boolean(iSys.isFavorite)}
                      >
                        <i
                          className={`${iSys.isFavorite ? "fas" : "far"} fa-star`}
                          aria-hidden="true"
                        ></i>
                      </button>
                    )}
                    <button
                      type="button"
                      className={`${styles.btn} ${isEquipped ? styles.btnEquipped : ""}`}
                      onClick={() => toggleEquip(item)}
                      title="Equipar / Vestir"
                    >
                      {isEquipped ? "Equipado" : "Equipar"}
                    </button>
                    {item.type === "equipamento" && (
                      <button
                        type="button"
                        className={styles.btn}
                        onClick={() => void useItem(item)}
                      >
                        Usar
                      </button>
                    )}
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => void item.sheet?.render(true)}
                      aria-label={`Editar ${item.name}`}
                      title="Editar"
                    >
                      <i className="fas fa-edit" aria-hidden="true"></i>
                    </button>
                    {isEditMode && (
                      <button
                        type="button"
                        className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                        onClick={() =>
                          item.id && void actor.deleteEmbeddedDocuments("Item", [item.id])
                        }
                        aria-label={`Remover ${item.name}`}
                        title="Remover"
                      >
                        <i className="fas fa-trash" aria-hidden="true"></i>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ESPAÇOS DE COMPRA (RECOLHÍVEL) */}
      <details className={styles.drawer}>
        <summary className={styles.drawerSummary}>
          <span>
            <i className="fas fa-coins" aria-hidden="true"></i> Espaços de Compra ·{" "}
            <strong>{wealth.name}</strong>
          </span>
          <span className={styles.drawerHint}>{wealth.description}</span>
        </summary>
        <div className={styles.drawerBody}>
          <div className={styles.slotsGrid}>
            {SLOT_KEYS.map((k) => {
              const max = wealth.slots[k];
              const used = sys.espacosCompraGastos?.[k] ?? 0;
              return (
                <div
                  key={k}
                  className={`${styles.slotCell} ${max === 0 ? styles.isZero : ""}`}
                >
                  <span className={styles.slotLabel}>Preço {k}</span>
                  <div className={styles.slotControls}>
                    {isEditMode ? (
                      <input
                        type="number"
                        min={0}
                        aria-label={`Espaços de compra Preço ${k} gastos`}
                        value={used}
                        onChange={(e) =>
                          void updateField(`espacosCompraGastos.${k}`, Number(e.target.value))
                        }
                      />
                    ) : (
                      <strong>{used}</strong>
                    )}
                    <span>/ {max === -1 ? "∞" : max}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </details>

      {/* TREINAMENTOS (RECOLHÍVEL) */}
      <details className={styles.drawer}>
        <summary className={styles.drawerSummary}>
          <span>
            <i className="fas fa-graduation-cap" aria-hidden="true"></i> Treinamentos
            <span className={styles.countBadge}>{trainedCount}/6</span>
          </span>
          <span className={styles.drawerHint}>Armas e vestuário</span>
        </summary>
        <div className={styles.drawerBody}>
          <div className={styles.trainingGrid}>
            {TRAINING_ITEMS.map(([key, label]) => {
              const checked = Boolean(sys.treinamentos?.[key]);
              return (
                <label
                  key={key}
                  className={`${styles.trainingChip} ${checked ? styles.isChecked : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!isEditMode}
                    onChange={(e) => void updateField(`treinamentos.${key}`, e.target.checked)}
                  />
                  <span>{label}</span>
                </label>
              );
            })}
          </div>
        </div>
      </details>
    </div>
  );
};
