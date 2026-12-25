import React from "react";
import styles from "./ActivityPickerApp.module.scss";
import {
  ACTIVITY_TIPO_INFO,
  ALCANCE_INFO,
  AREA_SHAPE_INFO,
  DAMAGE_TYPE_LABELS,
  formatDuracaoLabel,
  normalizeAlcanceKey,
  normalizeDuracaoTipo,
  type DamageType
} from "../../../rules/constants";
import { getSystemSetting } from "../../../settings";
import { formatCosts } from "./utils";
import {
  getActorSystem,
  getItemSystem,
  type ItemActivity,
  type Op2ActorLike,
  type Op2ItemLike
} from "../../../types/models";

interface ActivityPickerAppProps {
  actor: Op2ActorLike;
  item: Op2ItemLike;
  onSelectDefaultAttack?: () => void;
  onSelectActivity: (activity: ItemActivity) => void;
  onClose: () => void;
}

export const ActivityPickerApp: React.FC<ActivityPickerAppProps> = ({
  actor,
  item,
  onSelectDefaultAttack,
  onSelectActivity,
  onClose
}) => {
  const themeMode = getSystemSetting<"dark" | "light">("themeMode", "dark");
  const actorSys = getActorSystem(actor);
  const iSys = getItemSystem(item);
  const activities = iSys.atividades ?? [];
  const isArma = item.type === "arma";

  const buildActivitySummary = (act: ItemActivity): string[] => {
    const parts: string[] = [];
    const costStr = formatCosts(act.costs);
    if (costStr) parts.push(costStr);
    if (act.danoFormula) parts.push(`${act.danoFormula} dano`);
    if (act.curaFormula) parts.push(`+${act.curaFormula} ${act.curaRecurso.toUpperCase()}`);
    if (act.alvoTipo === "area") {
      parts.push(`${AREA_SHAPE_INFO[act.areaShape]?.label ?? act.areaShape} ${act.areaSize}m`);
    } else if (act.alvoTipo === "criacao" && act.criacaoActorName) {
      parts.push(`Invoca ${act.criacaoActorName}`);
    } else {
      parts.push(ALCANCE_INFO[normalizeAlcanceKey(act.alcance)].shortLabel);
    }
    const durTipo = normalizeDuracaoTipo(act.duracaoTipo);
    if (durTipo !== "instantaneo") {
      parts.push(
        formatDuracaoLabel(durTipo, act.duracaoValor, act.sustentadoCustoValor, act.sustentadoCustoTipo)
      );
    }
    return parts;
  };

  return (
    <div
      className={`${styles.picker} op2-theme-${themeMode}`}
      style={{ "--theme-color": actorSys.themeColor || "#c52222" } as React.CSSProperties}
    >
      <header className={styles.header}>
        <img
          src={item.img || "icons/svg/item-bag.svg"}
          alt=""
          className={styles.itemIcon}
        />
        <div className={styles.headerMeta}>
          <strong className={styles.title}>{item.name}</strong>
          <span className={styles.subtitle}>Escolha a ativação para executar</span>
        </div>
      </header>

      <div className={styles.list}>
        {isArma && onSelectDefaultAttack && (
          <button
            type="button"
            className={styles.activityRow}
            onClick={onSelectDefaultAttack}
          >
            <div className={styles.iconBox}>
              <i className="fas fa-crosshairs" aria-hidden="true"></i>
            </div>
            <div className={styles.rowBody}>
              <div className={styles.rowTop}>
                <strong>Ataque Padrão</strong>
                <span className={styles.typePill}>Ataque</span>
              </div>
              <div className={styles.rowPills}>
                <span className={styles.metaPill}>
                  RA{iSys.danoMod >= 0 ? `+${iSys.danoMod}` : iSys.danoMod}{" "}
                  {DAMAGE_TYPE_LABELS[iSys.danoTipo as DamageType] ?? iSys.danoTipo}
                </span>
                <span className={styles.metaPill}>
                  {ALCANCE_INFO[normalizeAlcanceKey(iSys.alcance)].shortLabel}
                </span>
              </div>
            </div>
            <i className={`fas fa-chevron-right ${styles.chevron}`} aria-hidden="true"></i>
          </button>
        )}

        {activities.map((act) => {
          const info = ACTIVITY_TIPO_INFO[act.tipo] ?? { label: act.tipo, icon: "fa-bolt" };
          const pills = buildActivitySummary(act);
          return (
            <button
              key={act.id || act.name}
              type="button"
              className={styles.activityRow}
              onClick={() => onSelectActivity(act)}
            >
              <div className={styles.iconBox}>
                <i className={`fas ${info.icon}`} aria-hidden="true"></i>
              </div>
              <div className={styles.rowBody}>
                <div className={styles.rowTop}>
                  <strong>{act.name}</strong>
                  <span className={styles.typePill}>{info.label}</span>
                </div>
                {pills.length > 0 && (
                  <div className={styles.rowPills}>
                    {pills.map((p, i) => (
                      <span key={i} className={styles.metaPill}>
                        {p}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <i className={`fas fa-chevron-right ${styles.chevron}`} aria-hidden="true"></i>
            </button>
          );
        })}
      </div>

      <footer className={styles.footer}>
        <button type="button" className={styles.cancelBtn} onClick={onClose}>
          Cancelar
        </button>
      </footer>
    </div>
  );
};
