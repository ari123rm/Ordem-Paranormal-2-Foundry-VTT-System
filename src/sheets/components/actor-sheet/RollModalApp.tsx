import React, { useEffect, useState } from "react";
import styles from "./RollModalApp.module.scss";
import {
  ALL_DICE,
  ATTRIBUTE_LABELS,
  shiftPavorDie,
  type AttributeKey,
  type PavorDie,
  type WeaponTraitKey
} from "../../../rules/constants";
import { applyStepDeltaToDice } from "../../../rules/roll-engine";
import type { ModifierReason } from "../../../rules/condition-engine";
import { getSystemSetting } from "../../../settings";
import { getActorSystem, type Op2ActorLike, type RollDialogResult } from "../../../types/models";

export interface RollModalProps {
  actor: Op2ActorLike;
  skillName: string;
  initialAttrKey: AttributeKey;
  initialSkillValue: number | null;
  initialDt?: number | null;
  initialBonusDice?: number[];
  initialStepMod?: number;
  initialNumericMod?: number;
  modifierReasons?: ModifierReason[];
  pavorDie?: PavorDie;
  isAttack?: boolean;
  isRanged?: boolean;
  weaponTraits?: WeaponTraitKey[];
  initialRange?: "short" | "long";
  initialUseRajada?: boolean;
  onConfirm: (data: RollDialogResult) => void;
  onCancel: () => void;
}

const getDiceIcon = (val: number) => {
  if (val === 4) return "fa-dice-d4";
  if (val === 6) return "fa-dice-d6";
  if (val === 8) return "fa-dice-d8";
  if (val === 10) return "fa-dice-d10";
  if (val === 12) return "fa-dice-d12";
  return "fa-dice-d20";
};

export const RollModalApp: React.FC<RollModalProps> = ({
  actor,
  skillName,
  initialAttrKey,
  initialSkillValue,
  initialDt = null,
  initialBonusDice = [],
  initialStepMod = 0,
  initialNumericMod = 0,
  modifierReasons = [],
  pavorDie = 0,
  isAttack = false,
  isRanged = false,
  weaponTraits = [],
  initialRange = "short",
  initialUseRajada = false,
  onConfirm,
  onCancel
}) => {
  const isAttributeOnly = initialSkillValue === null;
  const actorSys = getActorSystem(actor);
  const themeColor = actorSys?.themeColor || "#c52222";
  const themeMode = getSystemSetting<"dark" | "light">("themeMode", "dark");

  const [selectedAttrKey, setSelectedAttrKey] = useState<AttributeKey>(initialAttrKey);
  const [attrDie, setAttrDie] = useState<number>(
    actor.op2Derived?.effectiveAttrs?.[initialAttrKey] ?? actorSys.atributos[initialAttrKey] ?? 6
  );
  const [skillDie, setSkillDie] = useState<number>(initialSkillValue ?? 4);
  const [stepMod, setStepMod] = useState<number>(initialStepMod);
  const [numericMod, setNumericMod] = useState<number>(initialNumericMod);
  const [bonusDice, setBonusDice] = useState<number[]>(initialBonusDice.slice(0, 2));
  const [dt, setDt] = useState<string>(initialDt !== null ? String(initialDt) : "");
  const [pavorMode, setPavorMode] = useState<"normal" | "controlar" | "abracar">("normal");
  const [range, setRange] = useState<"short" | "long">(initialRange);
  const [adaptableTwoHanded, setAdaptableTwoHanded] = useState(false);
  const [invertLethality, setInvertLethality] = useState(false);
  const [useRajada, setUseRajada] = useState(initialUseRajada);
  const [useAlongada, setUseAlongada] = useState(false);

  useEffect(() => {
    const nextDie =
      actor.op2Derived?.effectiveAttrs?.[selectedAttrKey] ??
      getActorSystem(actor).atributos[selectedAttrKey] ??
      6;
    setAttrDie(nextDie);
  }, [selectedAttrKey, actor]);

  const effectivePreview = applyStepDeltaToDice(
    attrDie,
    isAttributeOnly ? null : skillDie,
    stepMod,
    "attr"
  );

  const traits = new Set(weaponTraits);
  const maxBonus = 2;

  const handleAddBonus = (die: number) => {
    if (bonusDice.length < maxBonus) setBonusDice([...bonusDice, die]);
  };

  const handleRemoveBonus = (idx: number) => {
    setBonusDice(bonusDice.filter((_, i) => i !== idx));
  };

  const handleConfirm = () => {
    onConfirm({
      selectedAttrKey,
      finalAttrValue: effectivePreview.attrDie,
      finalSkillValue: isAttributeOnly ? null : effectivePreview.skillDie,
      bonusDice,
      stepMod,
      numericMod,
      pavorMode,
      dt: dt.trim() === "" ? null : Number(dt),
      range,
      adaptableTwoHanded,
      invertLethality,
      useRajada,
      useAlongada
    });
  };

  const rolledCount = (isAttributeOnly ? 1 : 2) + bonusDice.length;

  return (
    <div
      className={`${styles.modalContainer} op2-theme-${themeMode}`}
      style={{ "--theme-color": themeColor } as React.CSSProperties}
    >
      <header className={styles.header}>
        <h2>{skillName}</h2>
        <div className={styles.dtBox}>
          <span>DT</span>
          <input
            type="number"
            value={dt}
            onChange={(e) => setDt(e.target.value)}
            placeholder="-"
          />
        </div>
      </header>

      {modifierReasons.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
          {modifierReasons.map((r, i) => (
            <span
              key={i}
              style={{
                fontSize: "0.75rem",
                padding: "2px 6px",
                borderRadius: "4px",
                background:
                  r.kind === "bonus"
                    ? "rgba(76, 175, 80, 0.2)"
                    : r.kind === "block"
                      ? "rgba(244, 67, 54, 0.35)"
                      : "rgba(255, 152, 0, 0.2)",
                border:
                  r.kind === "bonus"
                    ? "1px solid #4caf50"
                    : r.kind === "block"
                      ? "1px solid #f44336"
                      : "1px solid #ff9800"
              }}
            >
              {r.label}: <strong>{r.effect}</strong>
            </span>
          ))}
        </div>
      )}

      <section className={styles.baseDiceSection}>
        <div className={styles.diceRow}>
          <select
            className={styles.labelSelect}
            value={selectedAttrKey}
            onChange={(e) => setSelectedAttrKey(e.target.value as AttributeKey)}
          >
            {(Object.keys(ATTRIBUTE_LABELS) as AttributeKey[]).map((k) => (
              <option key={k} value={k}>
                {ATTRIBUTE_LABELS[k]}
              </option>
            ))}
          </select>
          <div className={styles.dieSelectWrapper}>
            <i className={`fas ${getDiceIcon(effectivePreview.attrDie)}`}></i>
            <select value={attrDie} onChange={(e) => setAttrDie(Number(e.target.value))}>
              {ALL_DICE.map((v) => (
                <option key={v} value={v}>
                  d{v}
                </option>
              ))}
            </select>
            {effectivePreview.attrDie !== attrDie && (
              <span style={{ fontSize: "0.85rem", color: "var(--theme-color)" }}>
                → d{effectivePreview.attrDie}
              </span>
            )}
          </div>
        </div>

        {!isAttributeOnly && (
          <div className={styles.diceRow}>
            <span className={styles.staticLabel}>{skillName}</span>
            <div className={styles.dieSelectWrapper}>
              <i className={`fas ${getDiceIcon(effectivePreview.skillDie ?? skillDie)}`}></i>
              <select value={skillDie} onChange={(e) => setSkillDie(Number(e.target.value))}>
                {ALL_DICE.map((v) => (
                  <option key={v} value={v}>
                    d{v}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className={styles.diceRow}>
          <span className={styles.staticLabel}>Mod. Passos (máx +2)</span>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <button type="button" onClick={() => setStepMod((s) => s - 1)}>
              -1
            </button>
            <strong style={{ minWidth: "28px", textAlign: "center" }}>
              {stepMod > 0 ? `+${stepMod}` : stepMod}
            </strong>
            <button type="button" onClick={() => setStepMod((s) => Math.min(2, s + 1))}>
              +1
            </button>
          </div>
        </div>

        <div className={styles.diceRow}>
          <span className={styles.staticLabel}>Mod. Numérico (máx +2)</span>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <button type="button" onClick={() => setNumericMod((n) => n - 1)}>
              -1
            </button>
            <strong style={{ minWidth: "28px", textAlign: "center" }}>
              {numericMod > 0 ? `+${numericMod}` : numericMod}
            </strong>
            <button type="button" onClick={() => setNumericMod((n) => Math.min(2, n + 1))}>
              +1
            </button>
          </div>
        </div>
      </section>

      {isAttack && (
        <section className={styles.baseDiceSection}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", fontSize: "0.85rem" }}>
            {isRanged && (
              <label style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                Alcance:
                <select
                  value={range}
                  onChange={(e) => setRange(e.target.value as "short" | "long")}
                >
                  <option value="short">Curto</option>
                  <option value="long">Longo (+3 DT)</option>
                </select>
              </label>
            )}
            {traits.has("adaptavel") && (
              <label style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <input
                  type="checkbox"
                  checked={adaptableTwoHanded}
                  onChange={(e) => setAdaptableTwoHanded(e.target.checked)}
                />
                2 Mãos (+1 dano)
              </label>
            )}
            {traits.has("alongada") && (
              <label style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <input
                  type="checkbox"
                  checked={useAlongada}
                  onChange={(e) => setUseAlongada(e.target.checked)}
                />
                Alongada (+1 passo)
              </label>
            )}
            {traits.has("rajada") && (
              <label style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <input
                  type="checkbox"
                  checked={useRajada}
                  onChange={(e) => setUseRajada(e.target.checked)}
                />
                Rajada (10 mun.)
              </label>
            )}
            <label style={{ display: "flex", alignItems: "center", gap: "4px" }}>
              <input
                type="checkbox"
                checked={invertLethality}
                onChange={(e) => setInvertLethality(e.target.checked)}
              />
              Inverter Letalidade (-2 passos)
            </label>
          </div>
        </section>
      )}

      {pavorDie > 0 && (
        <section
          style={{
            padding: "8px 10px",
            borderRadius: "6px",
            border: "1px solid #9c27b0",
            background: "rgba(156, 39, 176, 0.12)",
            fontSize: "0.85rem"
          }}
        >
          <div style={{ fontWeight: "bold", marginBottom: "6px", color: "var(--op2-purple)" }}>
            <i className="fas fa-ghost"></i> DADO DE PAVOR ATIVO (d{pavorDie})
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <label>
              <input
                type="radio"
                name="pavorMode"
                checked={pavorMode === "normal"}
                onChange={() => setPavorMode("normal")}
              />{" "}
              Normal (d{pavorDie} anula dados menores; 1 supera)
            </label>
            <label>
              <input
                type="radio"
                name="pavorMode"
                checked={pavorMode === "controlar"}
                onChange={() => setPavorMode("controlar")}
              />{" "}
              Controlar (-1 PD → d{shiftPavorDie(pavorDie, -1)})
            </label>
            <label>
              <input
                type="radio"
                name="pavorMode"
                checked={pavorMode === "abracar"}
                onChange={() => setPavorMode("abracar")}
              />{" "}
              Abraçar (-5 PD → vira dado bônus)
            </label>
          </div>
        </section>
      )}

      <section className={styles.bonusSection}>
        <div className={styles.bonusHeader}>
          <span className={styles.title}>DADOS BÔNUS (máx 2 • soma até 3)</span>
          <span
            className={styles.counter}
            style={{ color: rolledCount >= 4 ? "var(--theme-color)" : undefined }}
          >
            {bonusDice.length} / {maxBonus} (Total {rolledCount})
          </span>
        </div>

        <div className={styles.diceButtons}>
          {ALL_DICE.slice(0, 5).map((die) => (
            <button
              key={die}
              type="button"
              onClick={() => handleAddBonus(die)}
              disabled={bonusDice.length >= maxBonus}
            >
              <i className={`fas ${getDiceIcon(die)}`}></i> d{die}
            </button>
          ))}
        </div>

        <div className={styles.selectedBonus}>
          {bonusDice.length === 0 ? (
            <span className={styles.emptyMsg}>Nenhum dado bônus selecionado.</span>
          ) : (
            bonusDice.map((die, index) => (
              <div
                key={index}
                className={styles.bonusBadge}
                onClick={() => handleRemoveBonus(index)}
                title="Clique para remover"
              >
                <i className={`fas ${getDiceIcon(die)}`}></i> d{die}
                <i className="fas fa-times" style={{ fontSize: "0.7rem", marginLeft: "4px" }}></i>
              </div>
            ))
          )}
        </div>
      </section>

      <footer className={styles.footer}>
        <button type="button" className={styles.btnCancel} onClick={onCancel}>
          Cancelar
        </button>
        <button type="button" className={styles.btnRoll} onClick={handleConfirm}>
          <i className="fas fa-dice-d20"></i> Rolar
        </button>
      </footer>
    </div>
  );
};
