import { getSystemSetting } from "../../../settings";
import { escapeHtml } from "../../../integrations/foundry-helpers";

export const getChatImage = (actor: Actor.Implementation): string => {
  const imageMode = getSystemSetting<"token" | "avatar">("chatImageMode", "token");
  const tokenSrc = actor.prototypeToken?.texture?.src;
  if (imageMode === "token" && tokenSrc) {
    return tokenSrc;
  }
  return actor.img || "icons/svg/mystery-man.svg";
};

export interface RollFlavorParams {
  skillName: string;
  subtitle: string;
  total: number;
  ra: number;
  rb: number;
  isCrit: boolean;
  isCritFail: boolean;
  dt: number | null;
  isSuccess: boolean | null;
  themeColor: string;
  actorImg: string;
}

export const buildRollFlavor = ({
  skillName,
  subtitle,
  total,
  ra,
  rb,
  isCrit,
  isCritFail,
  dt,
  isSuccess,
  themeColor,
  actorImg
}: RollFlavorParams): string => {
  const dtHtml =
    dt !== null
      ? `<div class="op2-status ${isSuccess ? "op2-status-ok" : "op2-status-fail"}">
          ${isSuccess ? `<i class="fas fa-check-circle"></i> SUCESSO` : `<i class="fas fa-times-circle"></i> FALHA`}
          <span> - DT ${dt}</span>
        </div>`
      : "";

  return `
    <div class="op2-chat-card" data-theme="${escapeHtml(themeColor)}">
      <div class="op2-card-header">
        <img class="op2-card-avatar" src="${escapeHtml(actorImg)}" alt="${escapeHtml(skillName)}" />
        <div class="op2-card-meta">
          <div class="op2-card-title">${escapeHtml(skillName)}</div>
          <div class="op2-card-sub">${escapeHtml(subtitle)}</div>
        </div>
      </div>
      <div class="op2-roll-total">${total}</div>
      ${dtHtml}
      ${isCrit ? `<div class="op2-banner op2-banner-crit"><i class="fas fa-star"></i> Sucesso Crítico!</div>` : ""}
      ${isCritFail ? `<div class="op2-banner op2-banner-fumble"><i class="fas fa-skull"></i> Falha Crítica!</div>` : ""}
      <div class="op2-ra-rb">RA <strong class="is-ok">${ra}</strong> &middot; RB <strong class="is-fail">${rb}</strong></div>
    </div>
  `;
};

export interface ItemMessageParams {
  itemName: string;
  category: string;
  description: string;
  costString: string;
  warnings: string[];
  themeColor: string;
  actorImg: string;
}

export const buildItemMessage = ({
  itemName,
  category,
  description,
  costString,
  warnings,
  themeColor,
  actorImg
}: ItemMessageParams): string => {
  return `
    <div class="op2-chat-card" data-theme="${escapeHtml(themeColor)}">
      <div class="op2-card-header">
        <img class="op2-card-avatar" src="${escapeHtml(actorImg)}" alt="${escapeHtml(itemName)}" />
        <div class="op2-card-meta">
          <div class="op2-card-title">${escapeHtml(itemName)}</div>
          <div class="op2-card-sub">${escapeHtml(category)}</div>
        </div>
      </div>
      ${costString ? `<div class="op2-pill">CUSTO: ${escapeHtml(costString)}</div>` : ""}
      ${warnings.length > 0 ? `<div class="op2-alert op2-alert-warn"><i class="fas fa-exclamation-triangle"></i> ${escapeHtml(warnings.join(" | "))}</div>` : ""}
      <div class="op2-card-desc">${description}</div>
    </div>
  `;
};
