import React, { useState } from "react";
import styles from "./AmeacaSheetApp.module.scss";
import {
  ALCANCES,
  ALCANCE_INFO,
  ALL_DICE,
  ATTRIBUTES,
  ATTRIBUTE_LABELS,
  AUTO_ROLL_TABLE_LABELS,
  COMBAT_PHASE_LABELS,
  CONDITIONS_CATALOG,
  CONDITION_MAP,
  DAMAGE_TYPES,
  DAMAGE_TYPE_LABELS,
  ELEMENTS,
  ELEMENT_COLORS,
  ELEMENT_LABELS,
  SKILLS,
  SKILL_MAP,
  formatDuracaoLabel,
  normalizeAlcanceKey,
  normalizeDuracaoTipo,
  type AttributeKey,
  type AutoRollTableKey,
  type CombatPhase,
  type DamageType,
  type ElementType,
  type SkillKey
} from "../../rules/constants";
import { getSystemSetting } from "../../settings";
import {
  getActorTokenImage,
  openFilePicker,
  openImagePopout,
  openTokenConfig,
  updateActorPortraitOnly,
  updateActorTokenImageOnly
} from "../../integrations/foundry-helpers";
import { advanceThreatPhase } from "../../automation/damage-service";
import {
  rollTest,
  rollThreatAction,
  rollWeaponAttack
} from "../../automation/roll-service";
import { createUpdateData, formatCosts, useItem } from "./actor-sheet/utils";
import { EffectsList } from "./actor-sheet/EffectsList";
import { EnrichedHtml } from "./actor-sheet/EnrichedHtml";
import {
  getActorSystem,
  getItemSystem,
  type Op2ActorLike,
  type Op2ItemLike,
  type ThreatAction,
  type ThreatPhase
} from "../../types/models";

type ThreatTab = "resumo" | "acoes" | "efeitos" | "notas";

const CORE_SKILLS: readonly SkillKey[] = [
  "luta",
  "pontaria",
  "percepcao",
  "intuicao",
  "disciplina",
  "vigor"
];

export const AmeacaSheetApp: React.FC<{ actor: Op2ActorLike }> = ({ actor }) => {
  const sys = getActorSystem(actor);
  const themeMode = getSystemSetting<"dark" | "light">("themeMode", "dark");
  const [activeTab, setActiveTab] = useState<ThreatTab>("resumo");
  const [isEditMode, setIsEditMode] = useState<boolean>(false);
  const [expandedActionId, setExpandedActionId] = useState<string | null>(null);
  const [artView, setArtView] = useState<"portrait" | "token">("portrait");

  const portraitImg = actor.img || "icons/svg/mystery-man.svg";
  const tokenImg = getActorTokenImage(actor);
  const isUnlinkedToken = Boolean((actor as unknown as { isToken?: boolean }).isToken);
  const displayedImg = artView === "token" ? tokenImg : portraitImg;
  const pickPortrait = () => {
    if (!actor.isOwner) return;
    openFilePicker(portraitImg, (p) => void updateActorPortraitOnly(actor, p));
  };
  const pickToken = () => {
    if (!actor.isOwner) return;
    openFilePicker(tokenImg, (p) => void updateActorTokenImageOnly(actor, p));
  };

  const updateField = (path: string, value: unknown) =>
    actor.update(createUpdateData(path, value) as never);

  const fases: ThreatPhase[] = sys.fases ?? [{ nome: "Fase 1", pvMax: 40, bonusDie: 0 }];
  const activePhase = fases[sys.faseAtual ?? 0] ?? fases[0];
  const acoes: ThreatAction[] = sys.acoes ?? [];
  const embeddedItems = Array.from(actor.items.values()).filter((i) =>
    ["habilidade", "arma", "equipamento"].includes(i.type)
  );
  const activeStatuses = new Set<string>();
  for (const effect of actor.effects.values()) {
    if (effect.disabled) continue;
    for (const s of effect.statuses ?? []) activeStatuses.add(String(s));
  }
  const activeImmunities = CONDITIONS_CATALOG.filter(
    (c) => c.isImmunity && activeStatuses.has(c.id)
  );
  const activeEffectsCount = Array.from(actor.effects.values()).filter((e) => !e.disabled).length;

  const pvPct = sys.pv.max > 0 ? Math.min(100, Math.max(0, (sys.pv.value / sys.pv.max) * 100)) : 0;

  const setElemento = (el: ElementType) => {
    void actor.update({
      system: { elemento: el, themeColor: ELEMENT_COLORS[el] }
    } as never);
  };

  const addPhase = () => {
    const next = [...fases, { nome: `Fase ${fases.length + 1}`, pvMax: 40, bonusDie: 0 }];
    void updateField("fases", next);
  };

  const updatePhase = (idx: number, key: keyof ThreatPhase, val: string | number) => {
    const next = fases.map((f, i) => (i === idx ? { ...f, [key]: val } : f));
    void updateField("fases", next);
  };

  const removePhase = (idx: number) => {
    if (fases.length <= 1) return;
    const next = fases.filter((_, i) => i !== idx);
    const nextIdx = Math.min(sys.faseAtual ?? 0, next.length - 1);
    void actor.update({ system: { fases: next, faseAtual: nextIdx } } as never);
  };

  const selectPhase = (idx: number) => {
    const ph = fases[idx];
    if (!ph) return;
    void actor.update({
      system: { faseAtual: idx, pv: { value: ph.pvMax, max: ph.pvMax, temp: 0 } }
    } as never);
  };

  const addAction = () => {
    const id = `act_${Date.now().toString(36)}`;
    const newAction: ThreatAction = {
      id,
      nome: "Novo Ataque",
      fase: "corpo-a-corpo",
      tipo: "ataque",
      atributo: "fisico",
      pericia: "luta",
      danoMod: 4,
      danoFormula: "",
      danoTipo: "impacto",
      danoElemento: sys.elemento,
      alcance: "curto",
      resistenciaPericia: "disciplina",
      resistenciaDt: 13,
      resistenciaEfeito: "metade",
      aplicaCondicao: "",
      aplicaPavor: false,
      descricao: ""
    };
    void updateField("acoes", [...acoes, newAction]);
    setExpandedActionId(id);
  };

  const updateAction = (idx: number, patch: Partial<ThreatAction>) => {
    const next = acoes.map((a, i) => (i === idx ? { ...a, ...patch } : a));
    void updateField("acoes", next);
  };

  const removeAction = (idx: number) => {
    const removed = acoes[idx];
    void updateField(
      "acoes",
      acoes.filter((_, i) => i !== idx)
    );
    if (removed && expandedActionId === removed.id) setExpandedActionId(null);
  };

  const toggleException = (listKey: "excecaoTipos" | "excecaoElementos", val: string) => {
    const cur = [...((sys.rd?.[listKey] as string[]) ?? [])];
    const next = cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val];
    void updateField(`rd.${listKey}`, next);
  };

  const createEmbeddedItem = (type: "habilidade" | "arma", name: string) => {
    void actor.createEmbeddedDocuments("Item", [{ name, type }] as never);
  };

  const handleCreateEffect = async () => {
    const created = (await actor.createEmbeddedDocuments("ActiveEffect", [
      {
        name: "Novo Efeito",
        img: "icons/magic/symbols/star-solid-gold.webp",
        origin: actor.uuid,
        disabled: false
      }
    ] as never)) as unknown as Array<{ sheet?: { render: (force: boolean) => void } }>;
    created?.[0]?.sheet?.render(true);
  };

  const visibleSkills = isEditMode
    ? SKILLS
    : SKILLS.filter(
        (sk) => CORE_SKILLS.includes(sk.key) || (sys.pericias[sk.key]?.value ?? 4) > 4
      );

  return (
    <div
      className={`${styles.sheetWindow} op2-theme-${themeMode}`}
      style={{ "--theme-color": sys.themeColor || "#d4a017" } as React.CSSProperties}
    >
      {/* SIDEBAR ESQUERDA: ARTE COMPLETA & TOKEN SEPARADOS (ESTILO D&D 5e) */}
      <aside className={styles.artSidebar} aria-label="Arte e Token da ameaça">
        <div
          className={`${styles.artworkStage} ${artView === "token" ? styles.isTokenView : ""} ${
            isEditMode && actor.isOwner ? styles.isEditableStage : ""
          }`}
          onClick={() => {
            if (!isEditMode || !actor.isOwner) return;
            if (artView === "token") pickToken();
            else pickPortrait();
          }}
          role={isEditMode && actor.isOwner ? "button" : undefined}
          tabIndex={isEditMode && actor.isOwner ? 0 : undefined}
          onKeyDown={(e) => {
            if (!isEditMode || !actor.isOwner) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              if (artView === "token") pickToken();
              else pickPortrait();
            }
          }}
          title={
            isEditMode && actor.isOwner
              ? artView === "token"
                ? "Clique para alterar a imagem do token"
                : "Clique para alterar o retrato completo"
              : artView === "token"
                ? "Visualização do token"
                : "Visualização do retrato completo"
          }
        >
          <div
            className={styles.stageActions}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className={styles.stageIconBtn}
              onClick={() => openImagePopout(displayedImg, actor.name ?? "Ameaça")}
              title="Ampliar / Mostrar aos jogadores"
              aria-label="Ampliar imagem"
            >
              <i className="fas fa-expand" aria-hidden="true"></i>
            </button>
            {actor.isOwner && (
              <button
                type="button"
                className={styles.stageIconBtn}
                onClick={() => openTokenConfig(actor)}
                title={isUnlinkedToken ? "Configurar token da cena" : "Configurar token protótipo"}
                aria-label="Configurar token"
              >
                <i className="fas fa-cog" aria-hidden="true"></i>
              </button>
            )}
          </div>

          {artView === "portrait" ? (
            <img
              src={portraitImg}
              alt={actor.name ?? "Retrato da ameaça"}
              className={styles.portraitFullImg}
            />
          ) : (
            <div className={styles.tokenFrameWrap}>
              <div className={styles.tokenFrame}>
                <img
                  src={tokenImg}
                  alt={`Token de ${actor.name ?? "ameaça"}`}
                  className={styles.tokenFullImg}
                />
              </div>
              <span className={styles.tokenLabel}>
                {isUnlinkedToken ? "Token da Cena" : "Token Protótipo"}
              </span>
            </div>
          )}

          {isEditMode && actor.isOwner && (
            <span className={styles.stageEditHint} aria-hidden="true">
              <i className="fas fa-camera"></i>{" "}
              {artView === "token" ? "Trocar Token" : "Trocar Retrato"}
            </span>
          )}
        </div>

        <div className={styles.artSwitcher} role="group" aria-label="Alternar visualização de arte">
          <button
            type="button"
            className={`${styles.artSwitchBtn} ${artView === "portrait" ? styles.isActiveArt : ""}`}
            onClick={() => setArtView("portrait")}
            aria-pressed={artView === "portrait"}
          >
            <i className="fas fa-image" aria-hidden="true"></i> Retrato
          </button>
          <button
            type="button"
            className={`${styles.artSwitchBtn} ${artView === "token" ? styles.isActiveArt : ""}`}
            onClick={() => setArtView("token")}
            aria-pressed={artView === "token"}
          >
            <i className="fas fa-user-circle" aria-hidden="true"></i> Token
          </button>
        </div>

        {isEditMode && actor.isOwner && (
          <div className={styles.artEditButtons}>
            <button type="button" className={styles.artPickerBtn} onClick={pickPortrait}>
              <i className="fas fa-image" aria-hidden="true"></i> Alterar Retrato
            </button>
            <button type="button" className={styles.artPickerBtn} onClick={pickToken}>
              <i className="fas fa-user-circle" aria-hidden="true"></i> Alterar Token
            </button>
          </div>
        )}

        <div className={styles.secondaryAssetCard}>
          <button
            type="button"
            className={styles.secondaryAssetBtn}
            onClick={() => setArtView(artView === "portrait" ? "token" : "portrait")}
            title={
              artView === "portrait"
                ? "Visualizar imagem do token"
                : "Visualizar retrato completo"
            }
          >
            <img
              src={artView === "portrait" ? tokenImg : portraitImg}
              alt=""
              className={
                artView === "portrait" ? styles.miniTokenThumb : styles.miniPortraitThumb
              }
            />
            <span className={styles.secondaryAssetText}>
              <strong>{artView === "portrait" ? "Token" : "Retrato"}</strong>
              <small>
                {artView === "portrait"
                  ? isUnlinkedToken
                    ? "Token da Cena"
                    : "Token Protótipo"
                  : "Arte Completa"}
              </small>
            </span>
          </button>
        </div>

        <div className={styles.sidebarStats}>
          <span className={styles.elementBadge}>
            {ELEMENT_LABELS[sys.elemento as ElementType] ?? sys.elemento}
          </span>
          <span className={styles.metaPill}>{sys.tamanho || "Médio"}</span>
          <span className={styles.metaPill}>RD {sys.rd.geral}</span>
          <span className={styles.metaPill}>{activePhase?.nome ?? "Fase 1"}</span>
        </div>
      </aside>

      {/* COLUNA PRINCIPAL DIREITA */}
      <div className={styles.mainColumn}>
      {/* CABEÇALHO LIMPO COM MODO USO / EDIÇÃO */}
      <header className={styles.header}>
        <div className={styles.headerMeta}>
          {isEditMode ? (
            <input
              type="text"
              className={styles.nameInput}
              value={actor.name ?? ""}
              onChange={(e) => void actor.update({ name: e.target.value })}
              placeholder="Nome da Ameaça"
              aria-label="Nome da ameaça"
            />
          ) : (
            <h1 className={styles.nameRead}>{actor.name || "Ameaça"}</h1>
          )}

          <div className={styles.metaPills}>
            {isEditMode ? (
              <>
                <select
                  className={styles.headerSelect}
                  value={sys.elemento}
                  onChange={(e) => setElemento(e.target.value as ElementType)}
                >
                  {ELEMENTS.map((el) => (
                    <option key={el} value={el}>
                      {ELEMENT_LABELS[el]}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  className={styles.headerInput}
                  value={sys.tamanho}
                  onChange={(e) => void updateField("tamanho", e.target.value)}
                  placeholder="Tamanho"
                  style={{ width: 92 }}
                />
                <label className={styles.inlineLbl}>
                  Ações/Rod:
                  <input
                    type="number"
                    min={1}
                    className={styles.headerInputSm}
                    value={sys.acoesPorRodada}
                    onChange={(e) => void updateField("acoesPorRodada", Number(e.target.value))}
                  />
                </label>
              </>
            ) : (
              <>
                <span className={styles.elementBadge}>
                  {ELEMENT_LABELS[sys.elemento as ElementType] ?? sys.elemento}
                </span>
                <span className={styles.metaPill}>{sys.tamanho || "Médio"}</span>
                <span className={styles.metaPill}>
                  {sys.acoesPorRodada} {sys.acoesPorRodada === 1 ? "ação" : "ações"}/rod.
                </span>
                <span className={styles.metaPill}>{activePhase?.nome ?? "Fase 1"}</span>
              </>
            )}
          </div>
        </div>

        {actor.isOwner && (
          <button
            type="button"
            className={`${styles.modeToggle} ${isEditMode ? styles.isEditing : ""}`}
            onClick={() => setIsEditMode((v) => !v)}
            aria-pressed={isEditMode}
            title={
              isEditMode
                ? "Voltar ao Modo de Uso"
                : "Ativar Modo Edição (atributos, fases, ações, defesas)"
            }
          >
            <i className={`fas ${isEditMode ? "fa-pen" : "fa-lock"}`} aria-hidden="true"></i>
            <span>{isEditMode ? "Edição" : "Uso"}</span>
          </button>
        )}
      </header>

      {/* ABAS */}
      <nav className={styles.tabs} role="tablist" aria-label="Seções da ameaça">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "resumo"}
          className={`${styles.tabBtn} ${activeTab === "resumo" ? styles.active : ""}`}
          onClick={() => setActiveTab("resumo")}
        >
          <i className="fas fa-skull" aria-hidden="true"></i> Resumo
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "acoes"}
          className={`${styles.tabBtn} ${activeTab === "acoes" ? styles.active : ""}`}
          onClick={() => setActiveTab("acoes")}
        >
          <i className="fas fa-bolt" aria-hidden="true"></i> Ações &amp; Habilidades
          {acoes.length + embeddedItems.length > 0 && (
            <span className={styles.tabBadge}>{acoes.length + embeddedItems.length}</span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "efeitos"}
          className={`${styles.tabBtn} ${activeTab === "efeitos" ? styles.active : ""}`}
          onClick={() => setActiveTab("efeitos")}
        >
          <i className="fas fa-sparkles" aria-hidden="true"></i> Efeitos
          {activeEffectsCount > 0 && (
            <span className={styles.tabBadge}>{activeEffectsCount}</span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "notas"}
          className={`${styles.tabBtn} ${activeTab === "notas" ? styles.active : ""}`}
          onClick={() => setActiveTab("notas")}
        >
          <i className="fas fa-scroll" aria-hidden="true"></i> Táticas &amp; Notas
        </button>
      </nav>

      {/* CORPO */}
      <div className={styles.body}>
        {/* ABA 1: RESUMO */}
        {activeTab === "resumo" && (
          <>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <h3 className={styles.cardTitle}>
                  PV &amp; Fases — {activePhase?.nome ?? "Fase 1"}
                  {activePhase?.bonusDie ? ` (+d${activePhase.bonusDie})` : ""}
                </h3>
                <div className={styles.btnGroup}>
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnPrimary}`}
                    onClick={() => void advanceThreatPhase(actor)}
                  >
                    <i className="fas fa-forward" aria-hidden="true"></i> Próxima Fase
                  </button>
                  {isEditMode && (
                    <button type="button" className={styles.btn} onClick={addPhase}>
                      + Fase
                    </button>
                  )}
                </div>
              </div>

              <div className={styles.pvBarWrap}>
                <div className={styles.pvFill} style={{ width: `${pvPct}%` }} />
                <div className={styles.pvOverlay}>
                  <input
                    type="number"
                    className={styles.pvNumInput}
                    aria-label="PV atual"
                    value={sys.pv.value}
                    onChange={(e) => void updateField("pv.value", Number(e.target.value))}
                  />
                  <span>/</span>
                  {isEditMode ? (
                    <input
                      type="number"
                      className={styles.pvNumInput}
                      aria-label="PV máximo"
                      value={sys.pv.max}
                      onChange={(e) => void updateField("pv.max", Number(e.target.value))}
                    />
                  ) : (
                    <span>{sys.pv.max}</span>
                  )}
                </div>
              </div>

              <div className={styles.phasePills}>
                {fases.map((f, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`${styles.phasePillBtn} ${idx === sys.faseAtual ? styles.isActivePhase : ""}`}
                    onClick={() => selectPhase(idx)}
                    title={`Trocar para ${f.nome} (${f.pvMax} PV)`}
                  >
                    {f.nome} · {f.pvMax} PV{f.bonusDie ? ` (+d${f.bonusDie})` : ""}
                  </button>
                ))}
              </div>

              {isEditMode && (
                <div className={styles.phaseEditList}>
                  {fases.map((f, idx) => (
                    <div key={idx} className={styles.phaseEditRow}>
                      <input
                        type="text"
                        style={{ flex: 1 }}
                        value={f.nome}
                        onChange={(e) => updatePhase(idx, "nome", e.target.value)}
                      />
                      <input
                        type="number"
                        style={{ width: 64 }}
                        title="PV Máximo da Fase"
                        min={1}
                        value={f.pvMax}
                        onChange={(e) => updatePhase(idx, "pvMax", Number(e.target.value))}
                      />
                      <select
                        title="Dado bônus da fase"
                        value={f.bonusDie}
                        onChange={(e) => updatePhase(idx, "bonusDie", Number(e.target.value))}
                      >
                        <option value={0}>Sem bônus</option>
                        <option value={4}>+d4</option>
                        <option value={6}>+d6</option>
                        <option value={8}>+d8</option>
                        <option value={10}>+d10</option>
                        <option value={12}>+d12</option>
                      </select>
                      {fases.length > 1 && (
                        <button
                          type="button"
                          className={styles.iconBtnDanger}
                          onClick={() => removePhase(idx)}
                          aria-label={`Remover ${f.nome}`}
                        >
                          <i className="fas fa-trash" aria-hidden="true"></i>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className={styles.card}>
              <h3 className={styles.cardTitle}>Atributos</h3>
              <div className={styles.attrGrid}>
                {ATTRIBUTES.map((attr) =>
                  isEditMode ? (
                    <div key={attr} className={styles.attrEditCard}>
                      <span>{ATTRIBUTE_LABELS[attr]}</span>
                      <select
                        value={sys.atributos[attr]}
                        onChange={(e) => void updateField(`atributos.${attr}`, Number(e.target.value))}
                      >
                        {ALL_DICE.map((d) => (
                          <option key={d} value={d}>
                            d{d}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <button
                      key={attr}
                      type="button"
                      className={styles.attrBtn}
                      onClick={() =>
                        void rollTest(actor, {
                          skillName: ATTRIBUTE_LABELS[attr],
                          baseAttrKey: attr,
                          skillValue: null
                        })
                      }
                    >
                      <span>{ATTRIBUTE_LABELS[attr]}</span>
                      <strong>d{sys.atributos[attr]}</strong>
                    </button>
                  )
                )}
              </div>

              <h3 className={styles.cardTitle} style={{ marginTop: "0.35rem" }}>
                Perícias {isEditMode ? "(todas)" : "(principais)"}
              </h3>
              {isEditMode ? (
                <div className={styles.skillEditGrid}>
                  {SKILLS.map((sk) => (
                    <div key={sk.key} className={styles.skillEditCell}>
                      <span>{sk.label}</span>
                      <select
                        value={sys.pericias[sk.key]?.value ?? 4}
                        onChange={(e) =>
                          void updateField(`pericias.${sk.key}.value`, Number(e.target.value))
                        }
                      >
                        {ALL_DICE.map((d) => (
                          <option key={d} value={d}>
                            d{d}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={styles.skillChips}>
                  {visibleSkills.map((sk) => (
                    <button
                      key={sk.key}
                      type="button"
                      className={styles.skillChipBtn}
                      onClick={() =>
                        void rollTest(actor, {
                          skillName: sk.label,
                          skillKey: sk.key,
                          baseAttrKey: (sys.pericias[sk.key]?.base as AttributeKey) ?? sk.defaultBase,
                          skillValue: sys.pericias[sk.key]?.value ?? 4
                        })
                      }
                    >
                      <span>{sk.label}</span>
                      <strong>d{sys.pericias[sk.key]?.value ?? 4}</strong>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className={styles.card}>
              <h3 className={styles.cardTitle}>Defesas, RD &amp; Imunidades</h3>
              <div className={styles.defenseRow}>
                {isEditMode ? (
                  <label className={styles.inlineLbl}>
                    RD Geral:
                    <input
                      type="number"
                      min={0}
                      className={styles.headerInputSm}
                      value={sys.rd.geral}
                      onChange={(e) => void updateField("rd.geral", Number(e.target.value))}
                    />
                  </label>
                ) : (
                  <span className={styles.metaPill}>
                    RD Geral: <strong>{sys.rd.geral}</strong>
                  </span>
                )}

                {activeImmunities.map((im) => (
                  <span key={im.id} className={styles.immunityBadge} title={im.description}>
                    <img src={im.img} alt="" />
                    {im.name}
                  </span>
                ))}

                {!isEditMode &&
                  (sys.rd.excecaoTipos ?? []).map((dt) => (
                    <span key={dt} className={styles.excBadge}>
                      RD ignorada: {DAMAGE_TYPE_LABELS[dt as DamageType] ?? dt}
                    </span>
                  ))}
                {!isEditMode &&
                  (sys.rd.excecaoElementos ?? []).map((el) => (
                    <span key={el} className={styles.excBadge}>
                      RD ignorada: {ELEMENT_LABELS[el as ElementType] ?? el}
                    </span>
                  ))}
              </div>

              {isEditMode && (
                <>
                  <span className={styles.muted}>
                    Imunidades por tipo/elemento são adicionadas na aba <strong>Efeitos</strong> (filtro Imunidades).
                  </span>
                  <div className={styles.field}>
                    <span>Exceções de RD (Tipos de Dano)</span>
                    <div className={styles.chipRow}>
                      {DAMAGE_TYPES.map((dt) => {
                        const sel = (sys.rd.excecaoTipos ?? []).includes(dt);
                        return (
                          <button
                            key={dt}
                            type="button"
                            className={`${styles.toggleChip} ${sel ? styles.isSelected : ""}`}
                            onClick={() => toggleException("excecaoTipos", dt)}
                          >
                            {DAMAGE_TYPE_LABELS[dt]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className={styles.field}>
                    <span>Exceções de RD (Elementos Paranormais)</span>
                    <div className={styles.chipRow}>
                      {ELEMENTS.filter((e) => e !== "mundano").map((el) => {
                        const sel = (sys.rd.excecaoElementos ?? []).includes(el);
                        return (
                          <button
                            key={el}
                            type="button"
                            className={`${styles.toggleChip} ${sel ? styles.isSelected : ""}`}
                            onClick={() => toggleException("excecaoElementos", el)}
                          >
                            {ELEMENT_LABELS[el]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </section>
          </>
        )}

        {/* ABA 2: AÇÕES & HABILIDADES */}
        {activeTab === "acoes" && (
          <>
            {/* CARD 1: AÇÕES & ATAQUES DA AMEAÇA */}
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <h3 className={styles.cardTitle}>
                  Ações &amp; Ataques da Ameaça ({acoes.length})
                </h3>
                {isEditMode && (
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnPrimary}`}
                    onClick={addAction}
                  >
                    + Nova Ação
                  </button>
                )}
              </div>

              {acoes.length === 0 ? (
                <p className={styles.muted}>
                  Nenhuma ação própria cadastrada.{isEditMode ? " Clique em “+ Nova Ação”." : ""}
                </p>
              ) : (
                <div className={styles.actionList}>
                  {acoes.map((a, idx) => {
                    const isOpen = isEditMode && expandedActionId === a.id;
                    const condDef = a.aplicaCondicao ? CONDITION_MAP[a.aplicaCondicao] : undefined;
                    return (
                      <div key={a.id || idx} className={styles.actionCard}>
                        <div className={styles.actionRow}>
                          <div className={styles.actionInfo}>
                            <div className={styles.actionTitleLine}>
                              <strong>{a.nome}</strong>
                              <span className={styles.metaPill}>
                                {COMBAT_PHASE_LABELS[a.fase] ?? a.fase}
                              </span>
                              <span className={styles.elementBadge}>{a.tipo}</span>
                              {a.tipo === "ataque" && (
                                <span className={styles.metaPill}>
                                  {SKILL_MAP[a.pericia]?.label ?? a.pericia} · RA
                                  {a.danoMod >= 0 ? `+${a.danoMod}` : a.danoMod}
                                  {a.danoFormula ? ` + ${a.danoFormula}` : ""}
                                </span>
                              )}
                              {a.tipo !== "ataque" && a.danoFormula && (
                                <span className={styles.metaPill}>
                                  {a.danoFormula}{" "}
                                  {DAMAGE_TYPE_LABELS[a.danoTipo] ?? a.danoTipo}
                                </span>
                              )}
                              {a.tipo === "resistencia" && (
                                <span className={styles.metaPill}>
                                  DT {a.resistenciaDt} ({SKILL_MAP[a.resistenciaPericia as SkillKey]?.label ?? a.resistenciaPericia})
                                </span>
                              )}
                              {condDef && <span className={styles.excBadge}>{condDef.name}</span>}
                            </div>
                            {a.descricao && (
                              <span className={styles.actionDesc}>{a.descricao}</span>
                            )}
                          </div>
                          <div className={styles.actionBtns}>
                            <button
                              type="button"
                              className={`${styles.btn} ${styles.btnDanger}`}
                              onClick={() => void rollThreatAction(actor, a)}
                            >
                              <i className="fas fa-dice-d20" aria-hidden="true"></i> Usar
                            </button>
                            {isEditMode && (
                              <>
                                <button
                                  type="button"
                                  className={styles.iconBtn}
                                  onClick={() =>
                                    setExpandedActionId(isOpen ? null : a.id)
                                  }
                                  title="Editar ação"
                                >
                                  <i
                                    className={`fas fa-${isOpen ? "chevron-up" : "edit"}`}
                                    aria-hidden="true"
                                  ></i>
                                </button>
                                <button
                                  type="button"
                                  className={styles.iconBtnDanger}
                                  onClick={() => removeAction(idx)}
                                  title="Remover ação"
                                >
                                  <i className="fas fa-trash" aria-hidden="true"></i>
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {isOpen && (
                          <div className={styles.actionEditBody}>
                            <div className={styles.grid3}>
                              <label className={styles.field}>
                                <span>Nome</span>
                                <input
                                  type="text"
                                  value={a.nome}
                                  onChange={(e) => updateAction(idx, { nome: e.target.value })}
                                />
                              </label>
                              <label className={styles.field}>
                                <span>Fase</span>
                                <select
                                  value={a.fase}
                                  onChange={(e) =>
                                    updateAction(idx, { fase: e.target.value as CombatPhase })
                                  }
                                >
                                  {(Object.keys(COMBAT_PHASE_LABELS) as CombatPhase[]).map((p) => (
                                    <option key={p} value={p}>
                                      {COMBAT_PHASE_LABELS[p]}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label className={styles.field}>
                                <span>Tipo</span>
                                <select
                                  value={a.tipo}
                                  onChange={(e) =>
                                    updateAction(idx, { tipo: e.target.value as ThreatAction["tipo"] })
                                  }
                                >
                                  <option value="ataque">Ataque</option>
                                  <option value="resistencia">Resistência</option>
                                  <option value="especial">Especial</option>
                                </select>
                              </label>
                            </div>

                            <div className={styles.grid3}>
                              <label className={styles.field}>
                                <span>Alcance</span>
                                <select
                                  value={normalizeAlcanceKey(a.alcance)}
                                  onChange={(e) => updateAction(idx, { alcance: e.target.value })}
                                >
                                  {ALCANCES.map((k) => (
                                    <option key={k} value={k}>
                                      {ALCANCE_INFO[k].label}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              {a.tipo === "ataque" ? (
                                <>
                                  <label className={styles.field}>
                                    <span>Atributo</span>
                                    <select
                                      value={a.atributo}
                                      onChange={(e) =>
                                        updateAction(idx, { atributo: e.target.value as AttributeKey })
                                      }
                                    >
                                      {ATTRIBUTES.map((at) => (
                                        <option key={at} value={at}>
                                          {ATTRIBUTE_LABELS[at]}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                  <label className={styles.field}>
                                    <span>Perícia</span>
                                    <select
                                      value={a.pericia}
                                      onChange={(e) =>
                                        updateAction(idx, { pericia: e.target.value as SkillKey })
                                      }
                                    >
                                      {SKILLS.map((sk) => (
                                        <option key={sk.key} value={sk.key}>
                                          {sk.label}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                </>
                              ) : (
                                <>
                                  <label className={styles.field}>
                                    <span>Perícia Resist.</span>
                                    <select
                                      value={a.resistenciaPericia}
                                      onChange={(e) =>
                                        updateAction(idx, { resistenciaPericia: e.target.value })
                                      }
                                    >
                                      {SKILLS.map((sk) => (
                                        <option key={sk.key} value={sk.key}>
                                          {sk.label}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                  <label className={styles.field}>
                                    <span>DT</span>
                                    <input
                                      type="number"
                                      value={a.resistenciaDt}
                                      onChange={(e) =>
                                        updateAction(idx, { resistenciaDt: Number(e.target.value) })
                                      }
                                    />
                                  </label>
                                </>
                              )}
                            </div>

                            <div className={styles.grid3}>
                              {a.tipo === "ataque" && (
                                <label className={styles.field}>
                                  <span>Mod. Dano (RA +)</span>
                                  <input
                                    type="number"
                                    value={a.danoMod}
                                    onChange={(e) =>
                                      updateAction(idx, { danoMod: Number(e.target.value) })
                                    }
                                  />
                                </label>
                              )}
                              <label className={styles.field}>
                                <span>Dano Extra (ex: 2d8)</span>
                                <input
                                  type="text"
                                  value={a.danoFormula}
                                  onChange={(e) =>
                                    updateAction(idx, { danoFormula: e.target.value })
                                  }
                                />
                              </label>
                              <label className={styles.field}>
                                <span>Tipo de Dano</span>
                                <select
                                  value={a.danoTipo}
                                  onChange={(e) =>
                                    updateAction(idx, { danoTipo: e.target.value as DamageType })
                                  }
                                >
                                  {DAMAGE_TYPES.map((dt) => (
                                    <option key={dt} value={dt}>
                                      {DAMAGE_TYPE_LABELS[dt]}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label className={styles.field}>
                                <span>Elemento</span>
                                <select
                                  value={a.danoElemento}
                                  onChange={(e) =>
                                    updateAction(idx, { danoElemento: e.target.value as ElementType })
                                  }
                                >
                                  {ELEMENTS.map((el) => (
                                    <option key={el} value={el}>
                                      {ELEMENT_LABELS[el]}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label className={styles.field}>
                                <span>Aplica Condição</span>
                                <select
                                  value={a.aplicaCondicao || ""}
                                  onChange={(e) =>
                                    updateAction(idx, { aplicaCondicao: e.target.value })
                                  }
                                >
                                  <option value="">Nenhuma</option>
                                  {CONDITIONS_CATALOG.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.name}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label className={styles.checkField}>
                                <input
                                  type="checkbox"
                                  checked={Boolean(a.aplicaPavor)}
                                  onChange={(e) =>
                                    updateAction(idx, { aplicaPavor: e.target.checked })
                                  }
                                />
                                <span>Aplica Pavor</span>
                              </label>
                            </div>

                            <label className={styles.field}>
                              <span>Descrição / Efeito Tático</span>
                              <input
                                type="text"
                                value={a.descricao}
                                onChange={(e) => updateAction(idx, { descricao: e.target.value })}
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* CARD 2: HABILIDADES & ITENS EMBARCADOS (ATIVIDADES / ÁREAS / MULTI-CONDIÇÕES) */}
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <h3 className={styles.cardTitle}>
                  Habilidades &amp; Poderes ({embeddedItems.length})
                </h3>
                {isEditMode && (
                  <div className={styles.btnGroup}>
                    <button
                      type="button"
                      className={`${styles.btn} ${styles.btnPrimary}`}
                      onClick={() => createEmbeddedItem("habilidade", "Nova Habilidade")}
                    >
                      + Habilidade
                    </button>
                    <button
                      type="button"
                      className={styles.btn}
                      onClick={() => createEmbeddedItem("arma", "Nova Arma")}
                    >
                      + Arma
                    </button>
                  </div>
                )}
              </div>

              {embeddedItems.length === 0 ? (
                <p className={styles.muted}>
                  Arraste habilidades/armas ou crie aqui para usar Ativações, Áreas, Criação e Múltiplas Condições.
                </p>
              ) : (
                <div className={styles.actionList}>
                  {embeddedItems.map((it: Op2ItemLike) => {
                    const iSys = getItemSystem(it);
                    const costStr = formatCosts(iSys.costs);
                    const durTipo = normalizeDuracaoTipo(iSys.duracaoTipo || iSys.duracao);
                    return (
                      <div key={it.id} className={styles.actionCard}>
                        <div className={styles.actionRow}>
                          <img
                            src={it.img || "icons/svg/lightning.svg"}
                            alt=""
                            className={styles.actionThumb}
                          />
                          <div className={styles.actionInfo}>
                            <div className={styles.actionTitleLine}>
                              <strong>{it.name}</strong>
                              <span className={styles.metaPill}>{it.type}</span>
                              {costStr && <span className={styles.metaPill}>{costStr}</span>}
                              {it.type === "habilidade" && iSys.danoFormula && (
                                <span className={styles.metaPill}>
                                  {iSys.danoFormula}{" "}
                                  {DAMAGE_TYPE_LABELS[iSys.danoTipo as DamageType] ?? iSys.danoTipo}
                                </span>
                              )}
                              {it.type === "habilidade" &&
                                iSys.testeResistencia?.ativo &&
                                (iSys.testeResistencia.dtFixa ?? 0) > 0 && (
                                  <span className={styles.metaPill}>
                                    DT {iSys.testeResistencia.dtFixa}
                                  </span>
                                )}
                              {it.type === "habilidade" &&
                                iSys.testeResistencia?.ativo &&
                                (iSys.testeResistencia.nexImune ?? 0) > 0 && (
                                  <span className={styles.metaPill}>
                                    NEX {iSys.testeResistencia.nexImune}%+
                                  </span>
                                )}
                              {it.type === "habilidade" && iSys.aplicaPavor && (
                                <span className={styles.excBadge}>Pavor</span>
                              )}
                              {it.type === "habilidade" && iSys.tabelaRolagem && (
                                <span className={styles.metaPill}>
                                  {iSys.tabelaRolagem === "algoz"
                                    ? "1d10 Algoz"
                                    : (AUTO_ROLL_TABLE_LABELS[
                                        iSys.tabelaRolagem as AutoRollTableKey
                                      ] ?? iSys.tabelaRolagem)}
                                </span>
                              )}
                              {durTipo !== "instantaneo" && (
                                <span className={styles.metaPill}>
                                  {formatDuracaoLabel(
                                    durTipo,
                                    iSys.duracaoValor,
                                    iSys.sustentadoCustoValor,
                                    iSys.sustentadoCustoTipo
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className={styles.actionBtns}>
                            <button
                              type="button"
                              className={`${styles.btn} ${styles.btnPrimary}`}
                              onClick={() =>
                                it.type === "arma"
                                  ? void rollWeaponAttack(actor, it)
                                  : void useItem(it)
                              }
                            >
                              Usar
                            </button>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              onClick={() => void it.sheet?.render(true)}
                              title="Abrir ficha"
                            >
                              <i className="fas fa-edit" aria-hidden="true"></i>
                            </button>
                            {isEditMode && (
                              <button
                                type="button"
                                className={styles.iconBtnDanger}
                                onClick={() =>
                                  it.id && void actor.deleteEmbeddedDocuments("Item", [it.id])
                                }
                                title="Remover"
                              >
                                <i className="fas fa-trash" aria-hidden="true"></i>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {/* ABA 3: EFEITOS */}
        {activeTab === "efeitos" && (
          <>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>Efeitos, Condições &amp; Imunidades</h3>
              {actor.isOwner && (
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnPrimary}`}
                  onClick={() => void handleCreateEffect()}
                >
                  + Novo Efeito
                </button>
              )}
            </div>
            <EffectsList actor={actor} />
          </>
        )}

        {/* ABA 4: TÁTICAS & NOTAS */}
        {activeTab === "notas" && (
          <>
            <section className={styles.card}>
              <h3 className={styles.cardTitle}>Descrição / Aparência</h3>
              {isEditMode ? (
                <textarea
                  className={styles.textarea}
                  value={sys.descricao || ""}
                  placeholder="Descreva a ameaça..."
                  onChange={(e) => void updateField("descricao", e.target.value)}
                />
              ) : sys.descricao ? (
                <div className={styles.readProse}>
                  <EnrichedHtml content={sys.descricao} />
                </div>
              ) : (
                <p className={styles.muted}>Sem descrição registrada.</p>
              )}
            </section>

            <section className={styles.card}>
              <h3 className={styles.cardTitle}>Táticas de Combate</h3>
              {isEditMode ? (
                <textarea
                  className={styles.textarea}
                  value={sys.taticas || ""}
                  placeholder="Como a ameaça age em combate, fraquezas, gatilhos de fase..."
                  onChange={(e) => void updateField("taticas", e.target.value)}
                />
              ) : sys.taticas ? (
                <div className={styles.readProse}>
                  <EnrichedHtml content={sys.taticas} />
                </div>
              ) : (
                <p className={styles.muted}>Sem táticas registradas.</p>
              )}
            </section>
          </>
        )}
      </div>
      </div>
    </div>
  );
};
