import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { AmeacaSheetApp } from "./components/AmeacaSheetApp";
import { SYSTEM_ID } from "../rules/constants";
import type { Op2ActorLike } from "../types/models";

export class AmeacaSheet extends foundry.applications.sheets.ActorSheetV2 {
  static override DEFAULT_OPTIONS = {
    classes: [SYSTEM_ID, "sheet", "actor", "ameaca"],
    window: { resizable: true },
    position: { width: 960, height: 740 }
  };

  #root: Root | null = null;

  override async _renderHTML(
    ...args: Parameters<foundry.applications.sheets.ActorSheetV2["_renderHTML"]>
  ) {
    return args[0];
  }

  override _replaceHTML(
    ...args: Parameters<foundry.applications.sheets.ActorSheetV2["_replaceHTML"]>
  ) {
    const content = args[1];
    if (!this.#root) this.#root = createRoot(content);
    this.#root.render(
      React.createElement(AmeacaSheetApp, { actor: this.document as Op2ActorLike })
    );
  }

  override async close(...args: Parameters<foundry.applications.sheets.ActorSheetV2["close"]>) {
    this.#root?.unmount();
    this.#root = null;
    return super.close(...args);
  }
}
