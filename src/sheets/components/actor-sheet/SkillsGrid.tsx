import React from "react";
import styles from "./SkillsGrid.module.scss";
import { APTIDAO_VARIANTES, SKILLS, type AttributeKey } from "../../../rules/constants";
import { DiceSelect, getDiceIcon, rollDice } from "./DiceHelpers";
import type { CharacterSystemData, Op2ActorLike } from "../../../types/models";

interface SkillsGridProps {
  system: CharacterSystemData;
  updateField: (path: string, value: unknown) => Promise<unknown>;
  actor: Op2ActorLike;
  isEditMode: boolean;
}

const ATTR_SHORT: Record<AttributeKey, string> = {
  fisico: "FÍS",
  mente: "MEN",
  emocao: "EMO"
};

export const SkillsGrid: React.FC<SkillsGridProps> = ({
  system,
  updateField,
  actor,
  isEditMode
}) => {
  const getAttrDie = (key: AttributeKey) =>
    actor.op2Derived?.effectiveAttrs?.[key] ?? system.atributos[key] ?? 6;

  return (
    <section className={styles.skillsSection} aria-label="Perícias">
      <h3 className={styles.sectionHeading}>Perícias</h3>
      <div className={styles.skillsGrid}>
        {SKILLS.map((p) => {
          const skillData = system.pericias[p.key];
          const baseKey = (skillData?.base as AttributeKey) ?? p.defaultBase;
          const subName = p.hasSub ? skillData?.sub || "-" : "";
          const matchedSub = p.hasSub
            ? APTIDAO_VARIANTES.find(
                (v) => v.toLocaleLowerCase("pt-BR") === subName.toLocaleLowerCase("pt-BR")
              ) ?? (subName && subName !== "-" ? subName : "-")
            : "-";
          const rollLabel = p.hasSub ? `Aptidão (${subName})` : p.label;
          const skillVal = skillData?.value ?? 4;

          if (!isEditMode) {
            return (
              <button
                key={p.key}
                type="button"
                className={styles.skillCardBtn}
                onClick={() => void rollDice(actor, rollLabel, baseKey, skillVal, p.key)}
                title={`Rolar ${rollLabel} (d${skillVal} + ${ATTR_SHORT[baseKey]} d${getAttrDie(baseKey)})`}
              >
                <div className={styles.skillInfo}>
                  <span className={styles.skillLabelText}>{p.label}</span>
                  {p.hasSub && subName && subName !== "-" && (
                    <span className={styles.subRead}>{subName}</span>
                  )}
                </div>
                <div className={styles.skillControls}>
                  <span className={styles.staticDieSm} aria-hidden="true">
                    <i className={`fas ${getDiceIcon(skillVal)}`}></i>
                    <strong>{skillVal}</strong>
                  </span>
                  <span className={styles.basePillRead}>
                    {ATTR_SHORT[baseKey]} d{getAttrDie(baseKey)}
                  </span>
                </div>
              </button>
            );
          }

          return (
            <div key={p.key} className={styles.skillRow}>
              <div className={styles.skillInfo}>
                <button
                  type="button"
                  className={styles.rollableName}
                  onClick={() => void rollDice(actor, rollLabel, baseKey, skillVal, p.key)}
                  title={`Rolar ${rollLabel} (d${skillVal} + ${ATTR_SHORT[baseKey]} d${getAttrDie(baseKey)})`}
                >
                  {p.label}
                </button>
                {p.hasSub && (
                  <select
                    className={styles.subSelect}
                    aria-label="Especialidade de Aptidão"
                    value={matchedSub}
                    onChange={(e) => void updateField(`pericias.${p.key}.sub`, e.target.value)}
                  >
                    {p.hasSub &&
                      !(APTIDAO_VARIANTES as readonly string[]).includes(matchedSub) && (
                        <option value={matchedSub}>{matchedSub}</option>
                      )}
                    {APTIDAO_VARIANTES.map((v) => (
                      <option key={v} value={v}>
                        {v === "-" ? "Tipo…" : v}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className={styles.skillControls}>
                <DiceSelect
                  size="sm"
                  value={skillVal}
                  ariaLabel={`Dado de ${p.label}`}
                  onChange={(val) => void updateField(`pericias.${p.key}.value`, val)}
                />

                <select
                  className={styles.baseSelect}
                  aria-label={`Atributo base de ${p.label}`}
                  value={baseKey}
                  onChange={(e) => void updateField(`pericias.${p.key}.base`, e.target.value)}
                  title="Alterar atributo base"
                >
                  <option value="fisico">FÍS d{getAttrDie("fisico")}</option>
                  <option value="mente">MEN d{getAttrDie("mente")}</option>
                  <option value="emocao">EMO d{getAttrDie("emocao")}</option>
                </select>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
