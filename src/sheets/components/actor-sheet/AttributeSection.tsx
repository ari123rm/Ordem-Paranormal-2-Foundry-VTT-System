import React from "react";
import styles from "./AttributeSection.module.scss";
import { ATTRIBUTES, ATTRIBUTE_LABELS } from "../../../rules/constants";
import { DiceSelect, getDiceIcon, rollDice } from "./DiceHelpers";
import {
  getActorSourceSystem,
  type CharacterSystemData,
  type Op2ActorLike
} from "../../../types/models";

interface AttributeSectionProps {
  system: CharacterSystemData;
  updateField: (path: string, value: unknown) => Promise<unknown>;
  actor: Op2ActorLike;
  isEditMode: boolean;
}

export const AttributeSection: React.FC<AttributeSectionProps> = ({
  system,
  updateField,
  actor,
  isEditMode
}) => {
  return (
    <section className={styles.attributesBlock} aria-label="Atributos">
      <h3 className={styles.sectionHeading}>Atributos</h3>
      <div className={styles.attrList}>
        {ATTRIBUTES.map((attr) => {
          const baseVal = getActorSourceSystem(actor).atributos[attr];
          const effVal = actor.op2Derived?.effectiveAttrs?.[attr] ?? system.atributos[attr];
          const isBuff = effVal > baseVal;
          const isDebuff = effVal < baseVal;

          if (!isEditMode) {
            return (
              <button
                key={attr}
                type="button"
                className={`${styles.attrCardBtn} ${isBuff ? styles.buffed : ""} ${isDebuff ? styles.debuffed : ""}`}
                onClick={() => void rollDice(actor, ATTRIBUTE_LABELS[attr], attr, null, null)}
                title={`Rolar teste de ${ATTRIBUTE_LABELS[attr]} (d${effVal})`}
              >
                <div className={styles.attrInfo}>
                  <span className={styles.attrLabel}>{ATTRIBUTE_LABELS[attr]}</span>
                  {(isBuff || isDebuff) && (
                    <span
                      className={`${styles.modPill} ${isBuff ? styles.isBuff : styles.isDebuff}`}
                    >
                      base d{baseVal}
                    </span>
                  )}
                </div>
                <span className={styles.staticDie} aria-hidden="true">
                  <i className={`fas ${getDiceIcon(effVal)}`}></i>
                  <strong>{effVal}</strong>
                </span>
              </button>
            );
          }

          return (
            <div key={attr} className={styles.attrRow}>
              <button
                type="button"
                className={`${styles.rollableName} ${isBuff ? styles.buffed : ""} ${isDebuff ? styles.debuffed : ""}`}
                onClick={() => void rollDice(actor, ATTRIBUTE_LABELS[attr], attr, null, null)}
                title={`Rolar teste de ${ATTRIBUTE_LABELS[attr]}`}
              >
                <span className={styles.attrLabel}>{ATTRIBUTE_LABELS[attr]}</span>
                {(isBuff || isDebuff) && (
                  <span
                    className={`${styles.modPill} ${isBuff ? styles.isBuff : styles.isDebuff}`}
                    title={
                      isBuff
                        ? "Atributo aumentado por efeito"
                        : "Atributo reduzido por efeito (mín. d4)"
                    }
                  >
                    → d{effVal}
                  </span>
                )}
              </button>

              <DiceSelect
                size="md"
                value={baseVal}
                ariaLabel={`Dado de ${ATTRIBUTE_LABELS[attr]}`}
                onChange={(val) => void updateField(`atributos.${attr}`, val)}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
};
