import React, { useState } from "react";
import styles from "./EffectsTab.module.scss";
import {
  ATTRIBUTES,
  ATTRIBUTE_LABELS,
  CONDITIONS_CATALOG,
  CONDITION_CATEGORY_LABELS,
  CONDITION_MAP,
  PATAMAR_LABELS,
  SYSTEM_ID,
  formatDuracaoLabel,
  type ConditionDefinition,
  type DuracaoTipo,
  type Patamar
} from "../../../rules/constants";
import {
  endSustainedEffect,
  toggleCondition,
  type SustainedEffectFlags
} from "../../../automation/condition-service";
import { getActorActiveStatuses } from "../../../integrations/foundry-helpers";
import { getActorSourceSystem, getActorSystem, type Op2ActorLike } from "../../../types/models";

interface EffectsTabProps {
  actor: Op2ActorLike;
  isEditMode: boolean;
}

type CatalogFilter = "todas" | "condicoes" | "taticas";

type EffectEntry = ReturnType<Op2ActorLike["effects"]["values"]> extends IterableIterator<infer T> ? T : never;

function isTemporaryEffect(effect: EffectEntry): boolean {
  const dur = (effect as unknown as { duration?: { rounds?: number; turns?: number; seconds?: number } }).duration;
  if (dur && ((dur.rounds ?? 0) > 0 || (dur.turns ?? 0) > 0 || (dur.seconds ?? 0) > 0)) {
    return true;
  }
  const statuses = Array.from(effect.statuses ?? []).map(String);
  return statuses.some((id) => CONDITIONS_CATALOG.find((c) => c.id === id)?.isTactical);
}

function formatDurationLabel(effect: EffectEntry): string {
  const sysFlags = (effect.flags?.[SYSTEM_ID] ?? {}) as {
    durationType?: DuracaoTipo;
    sustained?: SustainedEffectFlags;
  };
  if (sysFlags.sustained) {
    return `${sysFlags.sustained.costAmount} ${sysFlags.sustained.costType}/rod.`;
  }
  const dur = (effect as unknown as { duration?: { rounds?: number; turns?: number } }).duration;
  if (dur?.rounds) return `${dur.rounds} rod.`;
  if (dur?.turns) return `${dur.turns} turno(s)`;
  if (sysFlags.durationType && sysFlags.durationType !== "instantaneo") {
    return formatDuracaoLabel(sysFlags.durationType);
  }
  return "";
}

export const EffectsTab: React.FC<EffectsTabProps> = ({ actor, isEditMode }) => {
  const sys = getActorSystem(actor);
  const srcSys = getActorSourceSystem(actor);
  const effects = Array.from(actor.effects.values());
  const activeStatuses = getActorActiveStatuses(actor);
  const perfilItem = actor.items.find((i) => i.type === "perfil");
  const patamarKey = (actor.op2Derived?.patamarEfetivo ?? "iniciante") as Patamar;

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<CatalogFilter>("todas");

  const tempEffects = effects.filter((e) => !e.disabled && isTemporaryEffect(e));
  const passiveEffects = effects.filter((e) => !e.disabled && !isTemporaryEffect(e));
  const disabledEffects = effects.filter((e) => e.disabled);

  const attrMods = ATTRIBUTES.map((attr) => {
    const baseVal = srcSys.atributos[attr];
    const effVal = actor.op2Derived?.effectiveAttrs?.[attr] ?? sys.atributos[attr];
    if (effVal === baseVal) return null;
    return {
      attr,
      label: ATTRIBUTE_LABELS[attr],
      baseVal,
      effVal,
      isBuff: effVal > baseVal
    };
  }).filter((x): x is NonNullable<typeof x> => x !== null);

  const handleCreateEffect = async () => {
    const created = (await actor.createEmbeddedDocuments("ActiveEffect", [
      {
        name: "Novo Efeito",
        img: "icons/svg/aura.svg",
        origin: actor.uuid,
        disabled: false
      }
    ] as never)) as unknown as Array<{ sheet?: { render: (force: boolean) => void } }>;
    created?.[0]?.sheet?.render(true);
  };

  const deleteEffect = (effectId: string | null) => {
    if (effectId) void actor.deleteEmbeddedDocuments("ActiveEffect", [effectId]);
  };

  const normalizedQuery = search.trim().toLocaleLowerCase("pt-BR");
  const matchesQuery = (cond: ConditionDefinition) => {
    if (!normalizedQuery) return true;
    return (
      cond.name.toLocaleLowerCase("pt-BR").includes(normalizedQuery) ||
      cond.description.toLocaleLowerCase("pt-BR").includes(normalizedQuery)
    );
  };
  const regularConds = CONDITIONS_CATALOG.filter((c) => c.category === "condicao" && matchesQuery(c));
  const tacticalConds = CONDITIONS_CATALOG.filter((c) => c.category === "tatica" && matchesQuery(c));
  const showRegular = filter === "todas" || filter === "condicoes";
  const showTactical = filter === "todas" || filter === "taticas";
  const totalMatches = (showRegular ? regularConds.length : 0) + (showTactical ? tacticalConds.length : 0);

  const renderCatalogSection = (
    cat: "condicao" | "tatica",
    icon: string,
    items: ConditionDefinition[]
  ) => {
    if (items.length === 0) return null;
    const meta = CONDITION_CATEGORY_LABELS[cat];
    return (
      <div className={`${styles.catalogSection} ${cat === "tatica" ? styles.secTatica : styles.secCondicao}`}>
        <div className={styles.catalogSectionHeader}>
          <span className={styles.catalogSectionTitle}>
            <i className={`fas ${icon}`} aria-hidden="true"></i> {meta.label}
          </span>
          <span className={styles.catalogSectionCount}>{items.length}</span>
        </div>
        <div className={styles.catalogGrid}>
          {items.map((cond) => {
            const isActive = activeStatuses.has(cond.id);
            return (
              <button
                key={cond.id}
                type="button"
                className={`${styles.condBtn} ${isActive ? styles.isActive : ""} ${cond.category === "tatica" ? styles.isTactical : ""}`}
                onClick={() => void toggleCondition(actor, cond.id)}
                title={cond.description}
                aria-pressed={isActive}
              >
                <img src={cond.img} alt="" className={styles.condIcon} />
                <span className={styles.condLabel}>{cond.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderEffectGroup = (title: string, icon: string, list: EffectEntry[], tone: "temp" | "active" | "disabled") => {
    if (list.length === 0) return null;
    return (
      <section className={styles.group}>
        <h4 className={styles.groupTitle}>
          <i className={`fas ${icon}`} aria-hidden="true"></i> {title}
          <span className={styles.countBadge}>{list.length}</span>
        </h4>
        <div className={styles.effectList}>
          {list.map((effect) => {
            const desc = String((effect as unknown as { description?: string }).description ?? "")
              .replace(/<[^>]+>/g, "")
              .trim();
            const durLabel = formatDurationLabel(effect);
            let cat: "condicao" | "tatica" | null = null;
            for (const s of effect.statuses ?? []) {
              const def = CONDITION_MAP[String(s)];
              if (def) {
                cat = def.category;
                break;
              }
            }
            return (
              <div
                key={effect.id}
                className={`${styles.effectRow} ${styles[`tone_${tone}`]}`}
              >
                <img
                  src={effect.img || "icons/svg/aura.svg"}
                  alt=""
                  className={styles.effectIcon}
                />
                <div className={styles.effectInfo}>
                  <div className={styles.effectTitleLine}>
                    <strong>{effect.name}</strong>
                    {cat && (
                      <span
                        className={`${styles.catBadge} ${cat === "tatica" ? styles.catTatica : styles.catCondicao}`}
                      >
                        {CONDITION_CATEGORY_LABELS[cat].shortLabel}
                      </span>
                    )}
                    {durLabel && <span className={styles.durPill}>{durLabel}</span>}
                  </div>
                  {desc && <span className={styles.effectDesc}>{desc}</span>}
                </div>
                <div className={styles.rowActions}>
                  {effect.statuses?.has("sustentando") && (
                    <button
                      type="button"
                      className={styles.endSustBtn}
                      onClick={() => void endSustainedEffect(actor, "Encerrado na aba Efeitos")}
                      title="Encerrar efeito sustentado"
                    >
                      Encerrar
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={() => void effect.update({ disabled: !effect.disabled })}
                    title={effect.disabled ? "Ativar efeito" : "Desativar efeito"}
                    aria-label={effect.disabled ? `Ativar ${effect.name}` : `Desativar ${effect.name}`}
                  >
                    <i
                      className={`fas ${effect.disabled ? "fa-eye-slash" : "fa-eye"}`}
                      aria-hidden="true"
                    ></i>
                  </button>
                  {isEditMode && (
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() =>
                        void (effect as unknown as { sheet?: { render: (f: boolean) => void } }).sheet?.render(true)
                      }
                      title="Configurar efeito"
                      aria-label={`Configurar ${effect.name}`}
                    >
                      <i className="fas fa-edit" aria-hidden="true"></i>
                    </button>
                  )}
                  <button
                    type="button"
                    className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                    onClick={() => deleteEffect(effect.id)}
                    title="Remover"
                    aria-label={`Remover ${effect.name}`}
                  >
                    <i className="fas fa-times" aria-hidden="true"></i>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className={styles.effectsTab}>
      {/* CARTÃO DE CONTEXTO DO PERSONAGEM (ESTILO D&D 5e) */}
      <section className={styles.characterCard} aria-label="Resumo do personagem">
        <img
          src={actor.img || "icons/svg/mystery-man.svg"}
          alt={actor.name ?? ""}
          className={styles.portraitThumb}
        />
        <div className={styles.charSummary}>
          <div className={styles.charLine}>
            <strong className={styles.charName}>{actor.name}</strong>
            <span className={styles.metaPill}>{PATAMAR_LABELS[patamarKey] ?? patamarKey}</span>
            {perfilItem && <span className={styles.metaPill}>{perfilItem.name}</span>}
          </div>
          <div className={styles.miniReadouts}>
            <span>
              PV <strong>{sys.pv.value}/{sys.pv.max}</strong>
            </span>
            <span>
              PD <strong>{sys.pd.value}/{sys.pd.max}</strong>
            </span>
            <span>
              PA <strong>{sys.pa?.value ?? 0}/{sys.pa?.max ?? 0}</strong>
            </span>
            <span>
              Pavor <strong>{sys.pavor > 0 ? `d${sys.pavor}` : "—"}</strong>
            </span>
          </div>
          {attrMods.length > 0 && (
            <div className={styles.attrModStrip}>
              {attrMods.map((m) => (
                <span
                  key={m.attr}
                  className={`${styles.modChip} ${m.isBuff ? styles.isBuff : styles.isDebuff}`}
                >
                  {m.label}: d{m.baseVal} → d{m.effVal}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* TOOLBAR */}
      <div className={styles.toolbarHeader}>
        <h3 className={styles.sectionTitle}>
          <i className="fas fa-sparkles" aria-hidden="true"></i> Efeitos &amp; Condições
          <span className={styles.countBadge}>{effects.length}</span>
        </h3>
        {actor.isOwner && (
          <button
            type="button"
            className={styles.newEffectBtn}
            onClick={() => void handleCreateEffect()}
          >
            <i className="fas fa-plus" aria-hidden="true"></i> Novo Efeito
          </button>
        )}
      </div>

      {/* LISTAS CATEGORIZADAS */}
      {effects.length === 0 ? (
        <p className={styles.emptyMsg}>Nenhuma condição ou efeito ativo neste personagem.</p>
      ) : (
        <div className={styles.groupsWrap}>
          {renderEffectGroup("Temporários & Táticos", "fa-hourglass-half", tempEffects, "temp")}
          {renderEffectGroup("Condições & Passivos", "fa-shield-virus", passiveEffects, "active")}
          {renderEffectGroup("Desativados", "fa-eye-slash", disabledEffects, "disabled")}
        </div>
      )}

      {/* CATÁLOGO DE CONDIÇÕES RECOLHÍVEL COM BUSCA */}
      <details className={styles.drawer}>
        <summary className={styles.drawerSummary}>
          <span>
            <i className="fas fa-plus-circle" aria-hidden="true"></i> Adicionar condição
          </span>
          <span className={styles.drawerCount}>{CONDITIONS_CATALOG.length}</span>
        </summary>

        <div className={styles.drawerBody}>
          <div className={styles.catalogToolbar}>
            <input
              type="search"
              className={styles.searchInput}
              placeholder="Filtrar condição…"
              aria-label="Filtrar condição"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className={styles.filterPills} role="group" aria-label="Tipo de condição">
              {(
                [
                  ["todas", "Todas"],
                  ["condicoes", "Condições"],
                  ["taticas", "Condições Táticas"]
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`${styles.filterPill} ${filter === id ? styles.isSelected : ""}`}
                  onClick={() => setFilter(id)}
                  aria-pressed={filter === id}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {totalMatches === 0 ? (
            <p className={styles.noMatch}>Nenhuma condição encontrada para &ldquo;{search}&rdquo;.</p>
          ) : (
            <div className={styles.catalogSections}>
              {showRegular && renderCatalogSection("condicao", "fa-exclamation-circle", regularConds)}
              {showTactical && renderCatalogSection("tatica", "fa-chess-knight", tacticalConds)}
            </div>
          )}
        </div>
      </details>
    </div>
  );
};
