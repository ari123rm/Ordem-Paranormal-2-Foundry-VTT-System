import type React from "react";
import { SKILLS, SYSTEM_ID, type SkillKey } from "../../../rules/constants";
import { escapeHtml } from "../../../integrations/foundry-helpers";
import { renderCardHeader, wrapChatCard } from "../../../automation/chat-cards";

const UUID_PATTERN = /@UUID\[[^\]]+\](?:\{[^}]*\})?/g;

/**
 * Formats POI text as safe HTML while keeping native Foundry `@UUID[...]{...}`
 * content links intact so `TextEditor.enrichHTML` turns them into clickable links.
 */
export function formatPoiRichHtml(text: string, variant: "light" | "dark" = "light"): string {
  if (!text) return "";
  const placeholders: string[] = [];
  const protectedText = String(text).replace(UUID_PATTERN, (match) => {
    const idx = placeholders.push(match) - 1;
    return `%%OP2UUID_${idx}%%`;
  });

  const escaped = escapeHtml(protectedText)
    .replace(
      /\[\[(.*?)\]\]/g,
      `<span class="op2-poi-pill op2-poi-pill-${variant}">$1</span>`
    )
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[L\]/g, `<i class="fas fa-lock op2-poi-lock" aria-hidden="true"></i>`)
    .replace(/\n/g, "<br/>");

  return escaped.replace(/%%OP2UUID_(\d+)%%/g, (_, idxStr: string) => {
    const raw = placeholders[Number(idxStr)] ?? "";
    return raw;
  });
}

/**
 * Handles dragging any Foundry document (JournalEntry, JournalEntryPage, Item,
 * PlaylistSound, Actor, etc.) into a POI textarea/input and inserts its native
 * `@UUID[uuid]{name}` link at the cursor position.
 */
export function insertUuidDropIntoTextarea(
  e: React.DragEvent<HTMLTextAreaElement | HTMLInputElement>,
  currentVal: string,
  onCommit: (nextVal: string) => void
): void {
  e.preventDefault();
  e.stopPropagation();
  const raw = e.dataTransfer.getData("text/plain");
  if (!raw) return;

  let data: { type?: string; uuid?: string };
  try {
    data = JSON.parse(raw) as { type?: string; uuid?: string };
  } catch {
    return;
  }
  const uuid = data.uuid;
  if (!uuid) return;

  const target = e.currentTarget;
  const start = target.selectionStart ?? currentVal.length;
  const end = target.selectionEnd ?? currentVal.length;

  void (async () => {
    let label = "";
    try {
      const doc = (await fromUuid(uuid)) as { name?: string } | null;
      label = String(doc?.name ?? "").trim();
    } catch {
      label = "";
    }
    const token = label ? `@UUID[${uuid}]{${label}}` : `@UUID[${uuid}]`;
    const base = target.value || currentVal || "";
    const before = base.slice(0, start);
    const after = base.slice(end);
    const needsLeadSpace = before.length > 0 && !/\s$/.test(before);
    const needsTrailSpace = after.length > 0 && !/^\s/.test(after);
    const nextVal = `${before}${needsLeadSpace ? " " : ""}${token}${needsTrailSpace ? " " : ""}${after}`;
    target.value = nextVal;
    onCommit(nextVal);
  })();
}

/** Posts a POI info row (skill clue, tool result, or challenge task) to Chat with native @UUID links. */
export async function postPoiInfoToChat(opts: {
  title: string;
  subtitle: string;
  badge?: string;
  img?: string;
  bodyText: string;
  themeColor?: string;
}): Promise<void> {
  const html = formatPoiRichHtml(opts.bodyText, "light");
  await ChatMessage.create({
    content: wrapChatCard(
      `
        ${renderCardHeader({
          img: opts.img || "icons/svg/eye.svg",
          title: opts.title,
          subtitle: opts.subtitle,
          badge: opts.badge
        })}
        <div class="op2-collapse-body" style="padding:6px 8px;">${html}</div>
      `,
      opts.themeColor || "#2b5b84"
    ),
    flags: { [SYSTEM_ID]: { kind: "info" } }
  } as never);
}

function normalizeToken(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/** Maps a human-readable POI skill label (e.g. "Aptidão (Humanas)") to its SkillKey. */
export function mapPoiSkillNameToKey(
  skillLabel: string
): { key: SkillKey; label: string } | null {
  const stripped = String(skillLabel ?? "").split("(")[0].trim();
  const norm = normalizeToken(stripped);
  if (!norm) return null;
  const match = SKILLS.find(
    (s) => normalizeToken(s.label) === norm || normalizeToken(s.key) === norm
  );
  if (!match) return null;
  return { key: match.key, label: skillLabel.trim() || match.label };
}

/** Posts an interactive skill check request card to Chat for players to roll against DT. */
export async function postPoiSkillCheckRequest(opts: {
  poiName: string;
  skills: string[];
  dt: number;
  customLabel?: string;
}): Promise<void> {
  const resolved = opts.skills
    .map((label) => mapPoiSkillNameToKey(label))
    .filter((entry): entry is { key: SkillKey; label: string } => Boolean(entry));

  if (resolved.length === 0) {
    ui.notifications?.warn("Nenhuma perícia válida configurada nesta linha.");
    return;
  }

  const dtVal = Number.isFinite(opts.dt) && opts.dt > 0 ? opts.dt : 0;
  const titleSkills = resolved.map((r) => r.label).join(" / ");
  const subtitle = opts.customLabel
    ? `${opts.poiName} · ${opts.customLabel.replace(/\[L\]/g, "").trim()}`
    : opts.poiName || "Ponto de Interesse";

  const buttonsHtml = resolved
    .map(
      (r) =>
        `<button type="button" class="op2-btn op2-btn-sm op2-btn-secondary" data-op2-action="roll-poi-check" data-skill-key="${escapeHtml(r.key)}" data-skill-label="${escapeHtml(r.label)}" data-dt="${dtVal}" data-poi-name="${escapeHtml(opts.poiName)}"><i class="fas fa-dice-d20"></i> Rolar ${escapeHtml(r.label)}${dtVal > 0 ? ` (DT ${dtVal})` : ""}</button>`
    )
    .join("");

  await ChatMessage.create({
    content: wrapChatCard(
      `
        ${renderCardHeader({
          img: "icons/svg/d20-highlight.svg",
          title: `Teste Solicitado: ${titleSkills}`,
          subtitle,
          badge: dtVal > 0 ? `DT ${dtVal}` : "Livre"
        })}
        <div class="op2-card-actions">${buttonsHtml}</div>
      `,
      "#2b5b84"
    ),
    flags: { [SYSTEM_ID]: { kind: "info" } }
  } as never);
}
