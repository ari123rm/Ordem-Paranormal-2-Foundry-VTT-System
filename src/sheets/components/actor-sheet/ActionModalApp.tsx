import React from "react";
import styles from "./ActionModalApp.module.scss";
import { CONDITION_MAP } from "../../../rules/constants";
import { getUserTargetActors } from "../../../integrations/foundry-helpers";
import { getSystemSetting } from "../../../settings";
import { getActorSystem, type Op2ActorLike } from "../../../types/models";
import type { CombatActionDef } from "./combat-actions";

interface ActionModalAppProps {
  actor: Op2ActorLike;
  action: CombatActionDef;
  onExecute: () => void;
  onClose: () => void;
}

export const ActionModalApp: React.FC<ActionModalAppProps> = ({
  actor,
  action,
  onExecute,
  onClose
}) => {
  const sys = getActorSystem(actor);
  const themeMode = getSystemSetting<"dark" | "light">("themeMode", "dark");
  const condDef = action.conditionId ? CONDITION_MAP[action.conditionId] : undefined;
  const targets = getUserTargetActors();
  const hideDice = sys.esconderijo ?? [];

  const removeHideDie = (idx: number) => {
    const next = hideDice.filter((_, i) => i !== idx);
    void actor.update({ system: { esconderijo: next } } as never);
  };

  return (
    <div
      className={`${styles.modal} op2-theme-${themeMode}`}
      style={{ "--theme-color": sys.themeColor || "#c52222" } as React.CSSProperties}
    >
      <header className={styles.header}>
        <div className={styles.iconBox} aria-hidden="true">
          <i className={`fas ${action.icon}`}></i>
        </div>
        <div className={styles.titleBlock}>
          <h2>{action.label}</h2>
          <div className={styles.pills}>
            <span className={styles.categoryPill}>
              {action.category === "manobra" ? "Manobra de Combate" : "Ação Geral"}
            </span>
            <span className={styles.summaryPill}>{action.shortSummary}</span>
          </div>
        </div>
      </header>

      <p className={styles.description}>{action.description}</p>

      {targets.length > 0 && (
        <div className={styles.targetBox}>
          <i className="fas fa-crosshairs" aria-hidden="true"></i>
          <span>
            Alvo(s): <strong>{targets.map((t) => t.name).join(", ")}</strong>
          </span>
        </div>
      )}

      {condDef && (
        <div className={styles.effectPreview}>
          <div className={styles.effectLabel}>Efeito / Condição associada</div>
          <div className={styles.effectRow}>
            <img src={condDef.img} alt="" className={styles.condIcon} />
            <div className={styles.condText}>
              <strong>{condDef.name}</strong>
              <span>{condDef.description}</span>
            </div>
          </div>
        </div>
      )}

      {action.id === "esconderijo" && (
        <div className={styles.hideSection}>
          <div className={styles.effectLabel}>Dados de Esconderijo atuais</div>
          {hideDice.length === 0 ? (
            <span className={styles.muted}>Nenhum dado guardado no momento.</span>
          ) : (
            <div className={styles.hideDiceRow}>
              {hideDice.map((d, i) => (
                <button
                  key={i}
                  type="button"
                  className={styles.hidePill}
                  onClick={() => removeHideDie(i)}
                  title="Clique para descartar este dado"
                >
                  d{d.die}: <strong>{d.value}</strong> ×
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <footer className={styles.footer}>
        <button type="button" className={styles.cancelBtn} onClick={onClose}>
          Fechar
        </button>
        <button type="button" className={styles.execBtn} onClick={onExecute}>
          <i className={`fas ${action.icon}`} aria-hidden="true"></i> {action.executeLabel}
        </button>
      </footer>
    </div>
  );
};
