import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { RollModalApp, type RollModalProps } from "./RollModalApp";
import { SYSTEM_ID } from "../../../rules/constants";
import type { RollDialogResult } from "../../../types/models";

export type RollDialogInput = Omit<RollModalProps, "onConfirm" | "onCancel">;

export class RollDialog extends foundry.applications.api.ApplicationV2 {
  #root: Root | null = null;
  #resolve: (value: RollDialogResult | null) => void;
  #resolved = false;
  #dialogData: RollDialogInput;

  constructor(
    options: Record<string, unknown>,
    dialogData: RollDialogInput,
    resolve: (value: RollDialogResult | null) => void
  ) {
    super(options as never);
    this.#dialogData = dialogData;
    this.#resolve = resolve;
  }

  static override DEFAULT_OPTIONS = {
    classes: [SYSTEM_ID, "roll-dialog"],
    window: { title: "Realizar Teste", resizable: false },
    position: { width: 490, height: "auto" as const }
  };

  static async prompt(dialogData: RollDialogInput): Promise<RollDialogResult | null> {
    return new Promise((resolve) => {
      new RollDialog({}, dialogData, resolve).render({ force: true });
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
      React.createElement(RollModalApp, {
        ...this.#dialogData,
        onConfirm: (data: RollDialogResult) => {
          this.#resolved = true;
          this.#resolve(data);
          void this.close();
        },
        onCancel: () => {
          this.#resolved = true;
          this.#resolve(null);
          void this.close();
        }
      })
    );
  }

  override async close(...args: Parameters<foundry.applications.api.ApplicationV2["close"]>) {
    if (!this.#resolved) {
      this.#resolved = true;
      this.#resolve(null);
    }
    this.#root?.unmount();
    this.#root = null;
    return super.close(...args);
  }
}
