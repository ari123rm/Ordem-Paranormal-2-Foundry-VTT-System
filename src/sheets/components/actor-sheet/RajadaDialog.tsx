import React, { useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SYSTEM_ID } from "../../../rules/constants";
import { getSystemSetting } from "../../../settings";

interface RajadaAppProps {
  weaponName: string;
  baseDamage: number;
  onFinish: (rolls: number[]) => void;
  onRollsChange?: (rolls: number[]) => void;
}

const RajadaApp: React.FC<RajadaAppProps> = ({ weaponName, baseDamage, onFinish, onRollsChange }) => {
  const [rolls, setRolls] = useState<number[]>([]);
  const [rolling, setRolling] = useState(false);
  const themeMode = getSystemSetting<"dark" | "light">("themeMode", "dark");

  const failed = rolls.some((r) => r === 1);
  const extraSum = rolls.reduce((s, r) => s + r, 0);

  const rollOne = async () => {
    if (failed || rolling) return;
    setRolling(true);
    try {
      const r = await new Roll("1d4").evaluate();
      const val = r.total ?? 1;
      setRolls((prev) => {
        const next = [...prev, val];
        onRollsChange?.(next);
        return next;
      });
    } finally {
      setRolling(false);
    }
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
      <h3 style={{ margin: 0, textTransform: "uppercase" }}>RAJADA — {weaponName}</h3>
      <div style={{ fontSize: "0.9rem", color: "var(--op2-text-sec)" }}>
        Role quantos 1d4 quiser. 2+ soma ao dano; qualquer <strong>1</strong> faz o ataque ERRAR!
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", minHeight: "32px" }}>
        {rolls.map((v, i) => (
          <span
            key={i}
            style={{
              padding: "4px 10px",
              borderRadius: "4px",
              fontWeight: "bold",
              border: `1px solid ${v === 1 ? "#f44336" : "#4caf50"}`,
              color: v === 1 ? "#f44336" : "#4caf50",
              background: "var(--op2-bg-sec)"
            }}
          >
            d4: {v}
          </span>
        ))}
      </div>
      <div
        style={{
          fontSize: "1.4rem",
          fontWeight: "bold",
          textAlign: "center",
          color: failed ? "#f44336" : "#4caf50"
        }}
      >
        {failed ? "ERROU! (Rolou 1)" : `Dano Total: ${baseDamage + extraSum}`}
      </div>
      <div style={{ display: "flex", gap: "8px" }}>
        {!failed && (
          <button
            type="button"
            className="op2-btn op2-btn-primary"
            style={{ flex: 1 }}
            onClick={() => void rollOne()}
            disabled={rolling}
          >
            <i className="fas fa-dice-d4"></i> Rolar +1d4
          </button>
        )}
        <button
          type="button"
          className={`op2-btn ${failed ? "op2-btn-danger" : "op2-btn-success"}`}
          style={{ flex: 1 }}
          onClick={() => onFinish(rolls)}
        >
          {failed ? "Fechar (Errou)" : "Parar e Confirmar"}
        </button>
      </div>
    </div>
  );
};

export class RajadaDialog extends foundry.applications.api.ApplicationV2 {
  #root: Root | null = null;
  #resolve: (rolls: number[]) => void;
  #resolved = false;
  #rolls: number[] = [];
  #props: { weaponName: string; baseDamage: number };

  constructor(
    props: { weaponName: string; baseDamage: number },
    resolve: (rolls: number[]) => void
  ) {
    super({} as never);
    this.#props = props;
    this.#resolve = resolve;
  }

  static override DEFAULT_OPTIONS = {
    classes: [SYSTEM_ID, "rajada-dialog"],
    window: { title: "Rajada (Empurrar a Sorte)", resizable: false },
    position: { width: 420, height: "auto" as const }
  };

  static async prompt(props: { weaponName: string; baseDamage: number }): Promise<number[]> {
    return new Promise((resolve) => {
      new RajadaDialog(props, resolve).render({ force: true });
    });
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
    this.#root.render(
      React.createElement(RajadaApp, {
        ...this.#props,
        onRollsChange: (rolls) => {
          this.#rolls = rolls;
        },
        onFinish: (rolls) => {
          this.#rolls = rolls;
          this.#resolved = true;
          this.#resolve(rolls);
          void this.close();
        }
      })
    );
  }

  override async close(...args: Parameters<foundry.applications.api.ApplicationV2["close"]>) {
    if (!this.#resolved) {
      this.#resolved = true;
      this.#resolve(this.#rolls);
    }
    this.#root?.unmount();
    this.#root = null;
    return super.close(...args);
  }
}
