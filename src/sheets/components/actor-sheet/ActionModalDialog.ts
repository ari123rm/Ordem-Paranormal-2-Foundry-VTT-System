import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { SYSTEM_ID } from "../../../rules/constants";
import type { Op2ActorLike } from "../../../types/models";
import { ActionModalApp } from "./ActionModalApp";
import type { CombatActionDef } from "./combat-actions";

export class ActionModalDialog extends foundry.applications.api.ApplicationV2 {
  #root: Root | null = null;
  #actor: Op2ActorLike;
  #action: CombatActionDef;

  constructor(actor: Op2ActorLike, action: CombatActionDef) {
    super({
      window: { title: action.label, resizable: false },
      position: { width: 440, height: "auto" as const }
    } as never);
    this.#actor = actor;
    this.#action = action;
  }

  static override DEFAULT_OPTIONS = {
    classes: [SYSTEM_ID, "action-dialog"],
    window: { title: "Ação de Combate", resizable: false },
    position: { width: 440, height: "auto" as const }
  };

  static open(actor: Op2ActorLike, action: CombatActionDef): void {
    new ActionModalDialog(actor, action).render({ force: true });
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
      React.createElement(ActionModalApp, {
        actor: this.#actor,
        action: this.#action,
        onExecute: () => {
          void Promise.resolve(this.#action.execute(this.#actor)).catch((err) => {
            console.error("[OP2] Erro ao executar ação:", err);
            ui.notifications?.error(`Erro ao executar ${this.#action.label}.`);
          });
          void this.close();
        },
        onClose: () => void this.close()
      })
    );
  }

  override async close(...args: Parameters<foundry.applications.api.ApplicationV2["close"]>) {
    this.#root?.unmount();
    this.#root = null;
    return super.close(...args);
  }
}
