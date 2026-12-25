import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { CharacterSheetApp } from "./components/CharacterSheetApp";
import { SYSTEM_ID } from "../rules/constants";
import type { Op2ActorLike } from "../types/models";

export class CharacterSheet extends foundry.applications.sheets.ActorSheetV2 {
  static override DEFAULT_OPTIONS = {
    classes: [SYSTEM_ID, "sheet", "actor", "character"],
    window: {
      resizable: true
    },
    position: {
      width: 980,
      height: 780
    }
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
      React.createElement(CharacterSheetApp, { actor: this.document as Op2ActorLike })
    );
  }

  override async close(...args: Parameters<foundry.applications.sheets.ActorSheetV2["close"]>) {
    this.#root?.unmount();
    this.#root = null;
    return super.close(...args);
  }
}
