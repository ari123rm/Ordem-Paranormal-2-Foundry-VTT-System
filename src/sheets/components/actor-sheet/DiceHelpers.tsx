import React from "react";
import styles from "./DiceHelpers.module.scss";
import { ALL_DICE, type AttributeKey, type SkillKey } from "../../../rules/constants";
import { rollTest } from "../../../automation/roll-service";
import type { Op2ActorLike } from "../../../types/models";

export const getDiceIcon = (val: number): string => {
  switch (val) {
    case 4:
      return "fa-dice-d4";
    case 6:
      return "fa-dice-d6";
    case 8:
      return "fa-dice-d8";
    case 10:
      return "fa-dice-d10";
    case 12:
      return "fa-dice-d12";
    default:
      return "fa-dice-d20";
  }
};

export const DiceSelect: React.FC<{
  value: number;
  onChange: (v: number) => void;
  includeD20?: boolean;
  size?: "md" | "sm";
  ariaLabel?: string;
}> = ({ value, onChange, includeD20 = false, size = "md", ariaLabel }) => {
  const options = includeD20 ? ALL_DICE : ALL_DICE.slice(0, 5);
  return (
    <div className={`${styles.diceSelectWrapper} ${size === "sm" ? styles.sm : styles.md}`}>
      <i className={`fas ${getDiceIcon(value)} ${styles.diceBgIcon}`} aria-hidden="true"></i>
      <select
        className={styles.cleanSelect}
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {options.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
    </div>
  );
};

export const rollDice = async (
  actor: Op2ActorLike,
  skillName: string,
  baseAttrKey: AttributeKey,
  skillValue: number | null,
  skillKey?: SkillKey | null
): Promise<void> => {
  await rollTest(actor, {
    skillName,
    skillKey: skillKey ?? null,
    baseAttrKey,
    skillValue
  });
};
