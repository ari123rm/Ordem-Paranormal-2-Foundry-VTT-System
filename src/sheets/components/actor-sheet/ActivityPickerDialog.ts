import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { SYSTEM_ID } from "../../../rules/constants";
import type { Op2ActorLike, Op2ItemLike } from "../../../types/models";
import { ActivityPickerApp } from "./ActivityPickerApp";
import { rollItemActivity, rollWeaponAttack } from "../../../automation/roll-service";

export class ActivityPickerDialog extends foundry.applications.api.ApplicationV2 {
  #root: Root | null = null;
  #actor: Op2ActorLike;
  #item: Op2ItemLike;

  constructor(actor: Op2ActorLike, item: Op2ItemLike) {
    super({
      window: { title: `Ativações: ${item.name}`, resizable: false },
      position: { width: 420, height: "auto" as const }
    } as never);
    this.#actor = actor;
    this.#item = item;
  }

  static override DEFAULT_OPTIONS = {
    classes: [SYSTEM_ID, "activity-picker-dialog"],
    window: { title: "Escolher Ativação", resizable: false },
    position: { width: 420, height: "auto" as const }
  };

  static open(actor: Op2ActorLike, item: Op2ItemLike): void {
    new ActivityPickerDialog(actor, item).render({ force: true });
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
      React.createElement(ActivityPickerApp, {
        actor: this.#actor,
        item: this.#item,
        onSelectDefaultAttack:
          this.#item.type === "arma"
            ? () => {
                void rollWeaponAttack(this.#actor, this.#item);
                void this.close();
              }
            : undefined,
        onSelectActivity: (activity) => {
          void rollItemActivity(this.#actor, this.#item, activity);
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
