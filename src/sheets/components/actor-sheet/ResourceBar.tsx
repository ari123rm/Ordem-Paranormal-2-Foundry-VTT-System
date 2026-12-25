import React from "react";
import styles from "./ResourceBar.module.scss";

interface ResourceBarProps {
  label: string;
  resource: { value: number; max: number; temp: number; nonLethal?: number };
  updateField: (path: string, value: unknown) => Promise<unknown>;
  path: "pv" | "pd";
  isEditMode?: boolean;
}

export const ResourceBar: React.FC<ResourceBarProps> = ({
  label,
  resource,
  updateField,
  path,
  isEditMode = true
}) => {
  const { value, max, temp, nonLethal = 0 } = resource;
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;

  return (
    <div className={styles.resourceWrapper}>
      <div className={styles.mainBar}>
        <div
          className={`${styles.barFill} ${styles[path]}`}
          style={{ width: `${percent}%` }}
          aria-hidden="true"
        ></div>
        <div className={styles.barContent}>
          <span className={styles.label}>
            {label}
            {path === "pv" && nonLethal > 0 && (
              <small
                className={styles.nonLethal}
                title="Dano Não-Letal acumulado (+d6 no Teste de Lesão e 2d20kh na Tabela)"
              >
                NL {nonLethal}
              </small>
            )}
          </span>
          <div className={styles.inputs}>
            <input
              type="number"
              aria-label={`${label} atual`}
              value={value}
              onChange={(e) => void updateField(`${path}.value`, Number(e.target.value))}
            />
            <span className={styles.divider} aria-hidden="true">
              /
            </span>
            {isEditMode ? (
              <input
                type="number"
                aria-label={`${label} máximo`}
                value={max}
                onChange={(e) => void updateField(`${path}.max`, Number(e.target.value))}
              />
            ) : (
              <span className={styles.maxRead}>{max}</span>
            )}
          </div>
        </div>
      </div>

      <label className={styles.tmpBox} title={`${label} temporário`}>
        <input
          type="number"
          aria-label={`${label} temporário`}
          value={temp}
          onChange={(e) => void updateField(`${path}.temp`, Number(e.target.value))}
        />
        <span className={styles.tmpLabel}>TMP</span>
      </label>
    </div>
  );
};
