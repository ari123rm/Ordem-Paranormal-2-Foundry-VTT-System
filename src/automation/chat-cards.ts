import { CONDITION_MAP, collectConditionIds, type DamageType } from "../rules/constants";
import type { EvaluatedTestResult } from "../rules/roll-engine";
import { escapeHtml } from "../integrations/foundry-helpers";
import type { Op2ChatFlags, Op2ItemLike } from "../types/models";

export const DAMAGE_TYPE_FA: Record<DamageType, string> = {
  absorcao: "fa-hand-holding-heart",
  corte: "fa-cut",
  eletricidade: "fa-bolt",
  emocional: "fa-brain",
  fogo: "fa-fire",
  frio: "fa-snowflake",
  hemorragia: "fa-tint",
  impacto: "fa-hammer",
  perfuracao: "fa-crosshairs",
  quimico: "fa-biohazard",
  radiacao: "fa-radiation"
};

export function getItemChatIcon(
  item?: Op2ItemLike | null,
  fallback = "icons/magic/symbols/star-solid-gold.webp"
): string {
  const img = item?.img;
  if (img && img !== "icons/svg/item-bag.svg" && img !== "icons/svg/mystery-man.svg") {
    return img;
  }
  return img || fallback;
}

export function wrapChatCard(innerHtml: string, themeColor?: string): string {
  const safeTheme = escapeHtml(themeColor || "#c52222");
  return `<div class="op2-card" data-theme="${safeTheme}" style="--op2-accent:${safeTheme}">${innerHtml}</div>`;
}

export function renderCardHeader(opts: {
  img: string;
  title: string;
  subtitle?: string;
  badge?: string;
}): string {
  return `
    <div class="op2-card-head">
      <img class="op2-card-img" src="${escapeHtml(opts.img)}" alt="" width="30" height="30" />
      <div class="op2-card-head-text">
        <div class="op2-card-title">${escapeHtml(opts.title)}</div>
        ${opts.subtitle ? `<div class="op2-card-sub">${escapeHtml(opts.subtitle)}</div>` : ""}
      </div>
      ${opts.badge ? `<span class="op2-card-badge">${escapeHtml(opts.badge)}</span>` : ""}
    </div>
  `;
}

export function renderCollapsibleDesc(html?: string | null, label = "Descrição"): string {
  const raw = String(html ?? "").trim();
  const stripped = raw.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim();
  if (!stripped) return "";
  return `
    <details class="op2-collapse">
      <summary>${escapeHtml(label)}</summary>
      <div class="op2-collapse-body">${raw}</div>
    </details>
  `;
}

export function renderRollStrip(res: EvaluatedTestResult, actorUuid?: string): string {
  const stateClass = res.isCritFail
    ? "is-fumble"
    : res.isCrit && !res.isCritFail
      ? "is-crit"
      : res.dt !== null
        ? res.isSuccess
          ? "is-ok"
          : "is-fail"
        : "";

  const diceChips = res.dice.map((d) => {
    const cls = ["op2-chip"];
    if (d.isBonus) cls.push("is-bonus");
    if (d.isPavorConverted) cls.push("is-pavor-conv");
    if (d.cancelledByPavor) cls.push("is-cancelled");
    if (d.discarded) cls.push("is-discarded");
    return `<span class="${cls.join(" ")}" title="${escapeHtml(d.label)} (d${d.die})">d${d.die}:<b>${d.value}</b></span>`;
  });
  if (res.pavorRoll && res.pavorMode !== "abracar") {
    diceChips.push(
      `<span class="op2-chip is-pavor" title="Dado de Pavor">P${res.pavorRoll.die}:<b>${res.pavorRoll.value}</b>${res.pavorCleared ? "✓" : ""}</span>`
    );
  }
  if (res.numericMod !== 0) {
    diceChips.push(
      `<span class="op2-chip is-mod">${res.numericMod > 0 ? `+${res.numericMod}` : res.numericMod}</span>`
    );
  }

  const tags: string[] = [];
  if (res.dt !== null) {
    tags.push(
      res.isSuccess
        ? `<span class="op2-status-tag is-ok"><i class="fas fa-check"></i> PASSOU · DT ${res.dt}</span>`
        : `<span class="op2-status-tag is-fail"><i class="fas fa-times"></i> FALHOU · DT ${res.dt}</span>`
    );
  }
  if (res.isCrit && !res.isCritFail) {
    tags.push(`<span class="op2-status-tag is-crit"><i class="fas fa-star"></i> CRÍT</span>`);
  }
  if (res.isCritFail) {
    tags.push(
      `<span class="op2-status-tag is-fumble"><i class="fas fa-skull"></i> F.CRÍT</span>${
        actorUuid
          ? `<button type="button" class="op2-btn op2-btn-xs op2-btn-danger" data-op2-action="roll-fumble" data-target-uuid="${escapeHtml(actorUuid)}" title="Rolar tabela de Falha Crítica">1d8</button>`
          : ""
      }`
    );
  }
  if (res.pavorCleared) {
    tags.push(`<span class="op2-status-tag is-ok"><i class="fas fa-sun"></i> Pavor</span>`);
  }
  if (res.extendedPoints > 0) {
    tags.push(`<span class="op2-status-tag">+${res.extendedPoints} pts</span>`);
  }

  return `
    <div class="op2-roll-strip ${stateClass}">
      <div class="op2-roll-badge ${stateClass}">${res.total}</div>
      <div class="op2-roll-mid">
        <div class="op2-chips">${diceChips.join("")}</div>
        <div class="op2-ra-line">RA <b class="is-ok">${res.ra}</b> · RB <b class="is-fail">${res.rb}</b></div>
      </div>
      ${tags.length ? `<div class="op2-roll-tags">${tags.join("")}</div>` : ""}
    </div>
  `;
}

export function renderDamageStrip(opts: {
  icon: string;
  valueText: string;
  detail?: string;
  tone?: "hit" | "heal" | "miss";
  buttonsHtml?: string;
}): string {
  const toneCls = opts.tone === "heal" ? "is-heal" : opts.tone === "miss" ? "is-miss" : "is-hit";
  return `
    <div class="op2-value-strip ${toneCls}">
      <div class="op2-value-left">
        <i class="fas ${escapeHtml(opts.icon)} op2-value-icon" aria-hidden="true"></i>
        <div class="op2-value-text">
          <strong>${escapeHtml(opts.valueText)}</strong>
          ${opts.detail ? `<span title="${escapeHtml(opts.detail)}">${escapeHtml(opts.detail)}</span>` : ""}
        </div>
      </div>
      ${opts.buttonsHtml ? `<div class="op2-value-btns">${opts.buttonsHtml}</div>` : ""}
    </div>
  `;
}

export function renderEffectTray(
  condIdsOrSingle?: string | readonly string[],
  itemEffects?: Op2ChatFlags["itemEffects"]
): string {
  const condIds = Array.isArray(condIdsOrSingle)
    ? collectConditionIds(undefined, condIdsOrSingle)
    : collectConditionIds(condIdsOrSingle as string | undefined);
  const rows: string[] = [];

  for (const condId of condIds) {
    const def = CONDITION_MAP[condId];
    const label = def?.name ?? condId;
    const icon = def?.img ?? "icons/svg/aura.svg";
    const desc = def?.description ?? "Aplicar condição ao alvo.";
    rows.push(`
      <div class="op2-tray-row" title="${escapeHtml(desc)}">
        <img class="op2-tray-icon" src="${escapeHtml(icon)}" alt="" width="18" height="18" />
        <span class="op2-tray-name">${escapeHtml(label)}</span>
        <button type="button" class="op2-btn op2-btn-xs op2-btn-primary" data-op2-action="apply-condition" data-condition="${escapeHtml(condId)}" title="Aplicar no token selecionado ou na sua ficha">Aplicar</button>
      </div>
    `);
  }

  (itemEffects ?? []).forEach((ef, idx) => {
    const desc = ef.description || "Aplicar efeito ativo ao alvo.";
    rows.push(`
      <div class="op2-tray-row" title="${escapeHtml(desc)}">
        <img class="op2-tray-icon" src="${escapeHtml(ef.img || "icons/svg/aura.svg")}" alt="" width="18" height="18" />
        <span class="op2-tray-name">${escapeHtml(ef.name)}</span>
        <button type="button" class="op2-btn op2-btn-xs op2-btn-primary" data-op2-action="apply-item-effect" data-effect-index="${idx}" title="Aplicar efeito no token selecionado ou na sua ficha">Aplicar</button>
      </div>
    `);
  });

  if (rows.length === 0) return "";
  const totalCount = rows.length;
  const applyAllBtn =
    condIds.length >= 2
      ? `<button type="button" class="op2-btn op2-btn-xs op2-btn-secondary" data-op2-action="apply-all-conditions" title="Aplicar todas as condições">Todas (${condIds.length})</button>`
      : "";

  return `
    <details class="op2-tray" open>
      <summary>
        <span><i class="fas fa-sparkles" aria-hidden="true"></i> Efeitos (${totalCount})</span>
        ${applyAllBtn}
      </summary>
      <div class="op2-tray-list">${rows.join("")}</div>
    </details>
  `;
}

export function renderSummonRow(opts: { img: string; name: string }): string {
  return `
    <div class="op2-summon-row">
      <img src="${escapeHtml(opts.img)}" alt="" width="24" height="24" />
      <div class="op2-summon-meta">
        <strong>${escapeHtml(opts.name)}</strong>
        <span>Invocação</span>
      </div>
      <button type="button" class="op2-btn op2-btn-xs op2-btn-primary" data-op2-action="summon-actor"><i class="fas fa-dragon"></i> Invocar</button>
    </div>
  `;
}

export function renderCardFooter(items: Array<{ icon: string; text: string }>): string {
  if (items.length === 0) return "";
  return `
    <div class="op2-card-footer">
      ${items
        .map(
          (it) =>
            `<span class="op2-foot-item"><i class="fas ${escapeHtml(it.icon)}" aria-hidden="true"></i>${escapeHtml(it.text)}</span>`
        )
        .join("")}
    </div>
  `;
}
