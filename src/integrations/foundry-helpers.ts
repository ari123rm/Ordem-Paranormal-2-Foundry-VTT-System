import type { Op2ActorLike } from "../types/models";

interface FilePickerCtor {
  new (options: {
    type: string;
    current?: string;
    callback: (path: string) => void;
  }): { render: (force: boolean) => void };
}

interface TextEditorImpl {
  enrichHTML: (content: string, options?: Record<string, unknown>) => Promise<string>;
}

/** Foundry v14-safe FilePicker launcher with fallback to legacy global. */
export function openFilePicker(current: string | null | undefined, callback: (path: string) => void): void {
  const apps = foundry.applications as unknown as {
    apps?: { FilePicker?: { implementation?: FilePickerCtor } };
  };
  const LegacyPicker = (globalThis as unknown as { FilePicker?: FilePickerCtor }).FilePicker;
  const Picker = apps.apps?.FilePicker?.implementation ?? LegacyPicker;
  if (!Picker) {
    ui.notifications?.warn("FilePicker indisponível.");
    return;
  }
  new Picker({
    type: "image",
    current: current ?? "",
    callback
  }).render(true);
}

/** Foundry v14-safe TextEditor.enrichHTML without deprecated `async` option. */
export async function enrichHtmlSafe(content: string): Promise<string> {
  if (!content) return "";
  const ux = foundry.applications as unknown as {
    ux?: { TextEditor?: { implementation?: TextEditorImpl } };
  };
  const LegacyEditor = (globalThis as unknown as { TextEditor?: TextEditorImpl }).TextEditor;
  const editor = ux.ux?.TextEditor?.implementation ?? LegacyEditor;
  if (!editor) return content;
  return editor.enrichHTML(content, { secrets: Boolean(game.user?.isGM) });
}

export async function resolveActorFromUuid(uuid: string | null | undefined): Promise<Op2ActorLike | null> {
  if (!uuid) return null;
  try {
    const doc = await fromUuid(uuid);
    if (!doc) return null;
    if ((doc as { documentName?: string }).documentName === "Actor") {
      return doc as Op2ActorLike;
    }
    const tokenDoc = doc as { actor?: Op2ActorLike | null };
    return tokenDoc.actor ?? null;
  } catch {
    return null;
  }
}

export function getActiveTokenForActor(actor: Actor.Implementation): unknown {
  const tokens = actor.getActiveTokens?.(true, false);
  if (tokens && tokens.length > 0) return tokens[0];
  return null;
}

export function getUserTargetActors(): Op2ActorLike[] {
  const targets = game.user?.targets;
  if (!targets) return [];
  const list: Op2ActorLike[] = [];
  for (const t of targets) {
    if (t.actor) list.push(t.actor as Op2ActorLike);
  }
  return list;
}

export function getActorActiveStatuses(actor: Actor.Implementation): Set<string> {
  const set = new Set<string>();
  for (const effect of actor.effects.values()) {
    if (effect.disabled) continue;
    for (const s of effect.statuses ?? []) set.add(String(s));
  }
  return set;
}

export function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface TokenTextureActorShape {
  isToken?: boolean;
  token?: {
    texture?: { src?: string | null };
    update?: (data: Record<string, unknown>) => Promise<unknown>;
    sheet?: { render?: (force: boolean) => void };
  } | null;
  prototypeToken?: {
    texture?: { src?: string | null };
    sheet?: { render?: (force: boolean) => void };
  };
}

/** Returns the actor's scene token texture (if unlinked) or prototype token texture, falling back to portrait. */
export function getActorTokenImage(actor: Op2ActorLike): string {
  const shaped = actor as unknown as TokenTextureActorShape;
  const src = shaped.isToken
    ? shaped.token?.texture?.src
    : shaped.prototypeToken?.texture?.src;
  return src || actor.img || "icons/svg/mystery-man.svg";
}

/** Updates only the actor portrait while preserving the separate token texture image. */
export async function updateActorPortraitOnly(
  actor: Op2ActorLike,
  imgPath: string
): Promise<void> {
  const shaped = actor as unknown as TokenTextureActorShape;
  if (shaped.isToken) {
    await actor.update({ img: imgPath } as never);
    return;
  }
  const currentTokenSrc = shaped.prototypeToken?.texture?.src || actor.img || "";
  await actor.update({
    img: imgPath,
    prototypeToken: { texture: { src: currentTokenSrc } }
  } as never);
}

/** Updates only the token texture (scene token if unlinked, prototype token otherwise) without touching portrait. */
export async function updateActorTokenImageOnly(
  actor: Op2ActorLike,
  tokenPath: string
): Promise<void> {
  const shaped = actor as unknown as TokenTextureActorShape;
  if (shaped.isToken && shaped.token?.update) {
    await shaped.token.update({ texture: { src: tokenPath } });
    return;
  }
  await actor.update({ prototypeToken: { texture: { src: tokenPath } } } as never);
}

interface ImagePopoutCtor {
  new (options: { src: string; window?: { title?: string }; shareable?: boolean } | string, legacyOpts?: { title?: string; shareable?: boolean }): {
    render: (force: boolean) => void;
  };
}

/** Opens Foundry v14 ImagePopout (with legacy fallback) to view/share full artwork. */
export function openImagePopout(src: string, title = ""): void {
  if (!src) return;
  const apps = foundry.applications as unknown as {
    apps?: { ImagePopout?: ImagePopoutCtor };
  };
  const ModernPopout = apps.apps?.ImagePopout;
  if (ModernPopout) {
    new ModernPopout({ src, window: { title }, shareable: true }).render(true);
    return;
  }
  const LegacyPopout = (globalThis as unknown as { ImagePopout?: ImagePopoutCtor }).ImagePopout;
  if (LegacyPopout) {
    new LegacyPopout(src, { title, shareable: true }).render(true);
    return;
  }
  ui.notifications?.warn("Visualizador de imagem indisponível.");
}

interface PrototypeSheetCtor {
  new (options: { prototype?: unknown; actor?: unknown } | unknown): {
    render: (force: boolean) => void;
  };
}

/** Opens the scene token sheet (unlinked) or PrototypeTokenConfig for the actor. */
export function openTokenConfig(actor: Op2ActorLike): void {
  const shaped = actor as unknown as TokenTextureActorShape;
  if (shaped.isToken && shaped.token?.sheet?.render) {
    shaped.token.sheet.render(true);
    return;
  }
  if (shaped.prototypeToken?.sheet?.render) {
    shaped.prototypeToken.sheet.render(true);
    return;
  }
  const sheets = foundry.applications as unknown as {
    sheets?: { PrototypeTokenConfig?: PrototypeSheetCtor };
  };
  const cfgProto = (
    CONFIG as unknown as { Token?: { prototypeSheetClass?: PrototypeSheetCtor } }
  ).Token?.prototypeSheetClass;
  const SheetClass = sheets.sheets?.PrototypeTokenConfig ?? cfgProto;
  if (SheetClass && shaped.prototypeToken) {
    new SheetClass({ prototype: shaped.prototypeToken }).render(true);
    return;
  }
  ui.notifications?.warn("Configuração de token indisponível.");
}
