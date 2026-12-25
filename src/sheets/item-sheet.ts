import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { ItemSheetApp } from "./components/ItemSheetApp";
import { SYSTEM_ID } from "../rules/constants";
import type { Op2ItemLike } from "../types/models";

export class ItemSheet extends foundry.applications.sheets.ItemSheetV2 {
  static override DEFAULT_OPTIONS = {
    classes: [SYSTEM_ID, "sheet", "item"],
    window: { resizable: true },
    position: { width: 600, height: 640 }
  };

  #root: Root | null = null;

  override async _renderHTML(
    ...args: Parameters<foundry.applications.sheets.ItemSheetV2["_renderHTML"]>
  ) {
    return args[0];
  }

  override _replaceHTML(
    ...args: Parameters<foundry.applications.sheets.ItemSheetV2["_replaceHTML"]>
  ) {
    const content = args[1];
    if (!this.#root) this.#root = createRoot(content);
    this.#root.render(
      React.createElement(ItemSheetApp, { item: this.document as Op2ItemLike })
    );
  }

  override async close(...args: Parameters<foundry.applications.sheets.ItemSheetV2["close"]>) {
    this.#root?.unmount();
    this.#root = null;
    return super.close(...args);
  }
}
