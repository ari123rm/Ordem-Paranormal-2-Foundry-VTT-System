import React, { useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SKILLS, SYSTEM_ID, type AttributeKey, type SkillKey } from "../../../rules/constants";
import { getSystemSetting } from "../../../settings";
import { rollTest } from "../../../automation/roll-service";
import { getActorSystem, type Op2ActorLike } from "../../../types/models";

const ExtendedTestApp: React.FC<{ initialActor: Op2ActorLike | null }> = ({ initialActor }) => {
  const themeMode = getSystemSetting<"dark" | "light">("themeMode", "dark");
  const [title, setTitle] = useState("Teste Estendido");
  const [dt, setDt] = useState(10);
  const [mp, setMp] = useState(20);
  const [points, setPoints] = useState(0);
  const [failures, setFailures] = useState(0);
  const [openMode, setOpenMode] = useState(true);
  const [usedSkills, setUsedSkills] = useState<string[]>([]);
  const [selectedSkill, setSelectedSkill] = useState<SkillKey>("inspecionar");

  const finished = points >= mp || failures >= 3;
  const succeeded = points >= mp;
  const percent = Math.min(100, Math.round((points / Math.max(1, mp)) * 100));

  const getActor = (): Op2ActorLike | null => {
    const controlled = canvas?.tokens?.controlled?.[0]?.actor as Op2ActorLike | undefined;
    return controlled ?? initialActor ?? null;
  };

  const handleRoll = async () => {
    const actor = getActor();
    if (!actor) {
      ui.notifications?.warn("Selecione um token no mapa ou abra a partir de uma ficha.");
      return;
    }
    if (openMode && usedSkills.includes(selectedSkill)) {
      ui.notifications?.warn("Esta perícia já foi usada neste teste estendido aberto!");
      return;
    }
    const skillDef = SKILLS.find((s) => s.key === selectedSkill)!;
    const skillData = getActorSystem(actor).pericias[selectedSkill];
    const baseAttrKey = (skillData?.base as AttributeKey) ?? skillDef.defaultBase;

    const res = await rollTest(actor, {
      skillName: `${title}: ${skillDef.label}`,
      skillKey: selectedSkill,
      baseAttrKey,
      skillValue: skillData?.value ?? 4,
      dtOverride: dt,
      isExtended: true
    });
    if (!res) return;

    if (openMode) setUsedSkills((prev) => [...prev, selectedSkill]);
    if (res.isSuccess) {
      setPoints((p) => p + res.extendedPoints);
    } else {
      setFailures((f) => f + 1);
    }
  };

  const reset = () => {
    setPoints(0);
    setFailures(0);
    setUsedSkills([]);
  };

  return (
    <div
      className={`op2-theme-${themeMode}`}
      style={{
        padding: "16px",
        background: "var(--op2-bg-main)",
        color: "var(--op2-text-main)",
        fontFamily: "'Courier New', monospace",
        display: "flex",
        flexDirection: "column",
        gap: "12px"
      }}
    >
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        style={{ fontWeight: "bold", fontSize: "1.1rem" }}
      />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
        <label>
          DT: <input type="number" value={dt} onChange={(e) => setDt(Number(e.target.value))} />
        </label>
        <label>
          MP:
          <select value={mp} onChange={(e) => setMp(Number(e.target.value))}>
            <option value={20}>20 (Curta)</option>
            <option value={35}>35 (Média)</option>
            <option value={50}>50 (Longa)</option>
          </select>
        </label>
      </div>
      <label style={{ display: "flex", gap: "6px", alignItems: "center", fontSize: "0.85rem" }}>
        <input
          type="checkbox"
          checked={openMode}
          onChange={(e) => setOpenMode(e.target.checked)}
        />
        Modo Aberto (cada perícia só pode ser usada uma vez)
      </label>

      <div
        style={{
          height: "22px",
          background: "var(--op2-bg-sec)",
          border: "1px solid var(--op2-border)",
          borderRadius: "4px",
          overflow: "hidden",
          position: "relative"
        }}
      >
        <div
          style={{
            width: `${percent}%`,
            height: "100%",
            background: succeeded ? "#4caf50" : "#2196f3",
            transition: "width 0.3s"
          }}
        />
        <span
          style={{
            position: "absolute",
            inset: 0,
            textAlign: "center",
            fontWeight: "bold",
            lineHeight: "22px",
            fontSize: "0.85rem"
          }}
        >
          {points} / {mp} pts
        </span>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span>
          Falhas:{" "}
          <strong style={{ color: failures >= 3 ? "var(--op2-danger)" : "var(--op2-warn)" }}>{failures} / 3</strong>
        </span>
        {finished && (
          <strong style={{ color: succeeded ? "#4caf50" : "#f44336" }}>
            {succeeded ? "SUCESSO!" : "FRACASSO!"}
          </strong>
        )}
      </div>

      <div style={{ display: "flex", gap: "8px" }}>
        <select
          value={selectedSkill}
          onChange={(e) => setSelectedSkill(e.target.value as SkillKey)}
          style={{ flex: 1 }}
        >
          {SKILLS.map((s) => (
            <option key={s.key} value={s.key} disabled={openMode && usedSkills.includes(s.key)}>
              {s.label} {openMode && usedSkills.includes(s.key) ? "(usada)" : ""}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="op2-btn op2-btn-primary"
          onClick={() => void handleRoll()}
          disabled={finished}
        >
          Rolar
        </button>
      </div>
      <button type="button" className="op2-btn op2-btn-sm op2-btn-muted" onClick={reset}>
        Reiniciar
      </button>
    </div>
  );
};

export class ExtendedTestDialog extends foundry.applications.api.ApplicationV2 {
  #root: Root | null = null;
  #actor: Op2ActorLike | null;

  constructor(actor: Op2ActorLike | null) {
    super({} as never);
    this.#actor = actor;
  }

  static override DEFAULT_OPTIONS = {
    classes: [SYSTEM_ID, "extended-test-dialog"],
    window: { title: "Teste Estendido", resizable: true },
    position: { width: 440, height: "auto" as const }
  };

  static open(actor: Op2ActorLike | null = null): void {
    new ExtendedTestDialog(actor).render({ force: true });
  }

  override async _renderHTML(
    ...args: Parameters<foundry.applications.api.ApplicationV2["_renderHTML"]>
  ) {
    return args[0];
  }

  override _replaceHTML(
    ...args: Parameters<foundry.applications.api.ApplicationV2["_replaceHTML"]>
  ) {
    const content = args[1];
    if (!this.#root) this.#root = createRoot(content);
    this.#root.render(React.createElement(ExtendedTestApp, { initialActor: this.#actor }));
  }

  override async close(...args: Parameters<foundry.applications.api.ApplicationV2["close"]>) {
    this.#root?.unmount();
    this.#root = null;
    return super.close(...args);
  }
}
