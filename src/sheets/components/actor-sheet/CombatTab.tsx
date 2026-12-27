import React from "react";
import styles from "./CombatTab.module.scss";
import {
  CONDITION_MAP,
  DAMAGE_TYPE_LABELS,
  SKILL_MAP,
  WEAPON_TRAITS,
  type DamageType,
  type SkillKey,
  type WeaponTraitKey
} from "../../../rules/constants";
import { rollLesaoTest, rollTraumaTest, rollWeaponAttack } from "../../../automation/roll-service";
import { COMBAT_ACTIONS_CATALOG, type CombatActionDef } from "./combat-actions";
import { ActionModalDialog } from "./ActionModalDialog";
import { ActivityPickerDialog } from "./ActivityPickerDialog";
import { DefensesCard } from "../shared/DefensesCard";
import {
  getActorSystem,
  getItemSystem,
  type Op2ActorLike,
  type Op2ItemLike,
  type RdConfig
} from "../../../types/models";

interface CombatTabProps {
  actor: Op2ActorLike;
  updateField: (path: string, value: unknown) => Promise<unknown>;
  isEditMode: boolean;
}

export const CombatTab: React.FC<CombatTabProps> = ({ actor, updateField, isEditMode }) => {
  const sys = getActorSystem(actor);
  const derived = actor.op2Derived;
  const weapons = Array.from(actor.items.values()).filter((i) => i.type === "arma");
  const pinnedIds = new Set(sys.pinnedActions ?? []);

  const generalActions = COMBAT_ACTIONS_CATALOG.filter((a) => a.category === "geral");
  const maneuverActions = COMBAT_ACTIONS_CATALOG.filter((a) => a.category === "manobra");

  const lesaoDT = 7 + 3 * (sys.lesaoCount ?? 0);
  const traumaDT = 7 + 3 * (sys.traumaCount ?? 0);
  const hasSequelas = (sys.lesoes ?? []).length > 0 || (sys.traumas ?? []).length > 0;

  const handleReload = (weapon: Op2ItemLike) => {
    void weapon.update({
      system: { municao: { value: getItemSystem(weapon).municao.max } }
    } as never);
    ui.notifications?.info(`${weapon.name} recarregada!`);
  };

  const toggleWeaponFavorite = (weapon: Op2ItemLike) => {
    void weapon.update({ system: { isFavorite: !getItemSystem(weapon).isFavorite } } as never);
  };

  const togglePinAction = (actionId: string) => {
    const next = new Set(sys.pinnedActions ?? []);
    if (next.has(actionId)) next.delete(actionId);
    else next.add(actionId);
    void updateField("pinnedActions", Array.from(next));
  };

  const removeSequela = (listKey: "lesoes" | "traumas", idx: number) => {
    const target = (sys[listKey] ?? [])[idx];
    const next = (sys[listKey] ?? []).filter((_, i) => i !== idx);
    void updateField(listKey, next);
    if (target?.kind === "max-pv-delta" && target.amount) {
      void updateField("pv.max", Math.max(1, sys.pv.max - target.amount));
    } else if (target?.kind === "max-pd-delta" && target.amount) {
      void updateField("pd.max", Math.max(1, sys.pd.max - target.amount));
    }
  };

  const handleUpdateRd = (patch: Partial<RdConfig>) => {
    void updateField("rd", { ...(sys.rd ?? {}), ...patch });
  };

  const renderActionRow = (action: CombatActionDef) => {
    const isPinned = pinnedIds.has(action.id);
    const condDef = action.conditionId ? CONDITION_MAP[action.conditionId] : undefined;
    return (
      <div
        key={action.id}
        className={styles.actionRow}
        onClick={() => ActionModalDialog.open(actor, action)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            ActionModalDialog.open(actor, action);
          }
        }}
        title="Clique para abrir detalhes e executar"
      >
        <div className={styles.actionIcon} aria-hidden="true">
          <i className={`fas ${action.icon}`}></i>
        </div>
        <div className={styles.actionInfo}>
          <div className={styles.actionTitleLine}>
            <strong>{action.label}</strong>
            {condDef && <span className={styles.condPill}>{condDef.name}</span>}
          </div>
          <span className={styles.actionSub}>{action.shortSummary}</span>
        </div>
        <button
          type="button"
          className={`${styles.starBtn} ${isPinned ? styles.isStarred : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            togglePinAction(action.id);
          }}
          title={isPinned ? "Remover dos Atalhos" : "Fixar nos Atalhos (Principal)"}
          aria-label={isPinned ? `Remover ${action.label} dos atalhos` : `Fixar ${action.label} nos atalhos`}
          aria-pressed={isPinned}
        >
          <i className={`${isPinned ? "fas" : "far"} fa-star`} aria-hidden="true"></i>
        </button>
      </div>
    );
  };

  return (
    <div className={styles.combatLayout}>
      {/* BARRA COMPACTA DE DEFESA, FÔLEGO, LESÕES & TRAUMAS */}
      <section className={styles.statusStrip} aria-label="Defesa e Sobrevivência">
        <div className={styles.stripGroup}>
          <div className={styles.stripStat}>
            <span className={styles.stripLabel}>RD</span>
            {isEditMode ? (
              <input
                type="number"
                className={styles.stripInput}
                aria-label="RD Geral"
                value={sys.rd.geral}
                onChange={(e) => void updateField("rd.geral", Number(e.target.value))}
              />
            ) : (
              <strong className={styles.stripVal}>{sys.rd.geral}</strong>
            )}
          </div>

          <div className={styles.stripStat}>
            <span className={styles.stripLabel}>Fôlego</span>
            <div className={styles.fractionInput}>
              <input
                type="number"
                className={styles.stripInput}
                aria-label="Fôlego atual"
                value={sys.folego.value}
                onChange={(e) => void updateField("folego.value", Number(e.target.value))}
              />
              <span>/ {derived?.folegoMax ?? sys.folego.max}</span>
            </div>
          </div>
        </div>

        <div className={styles.stripGroup}>
          <div className={styles.counterRollWrap}>
            {isEditMode && (
              <input
                type="number"
                min={0}
                className={styles.counterInput}
                aria-label="Quantidade de lesões"
                title="Editar número de lesões (DT = 7 + 3 × Lesões)"
                value={sys.lesaoCount ?? 0}
                onChange={(e) =>
                  void updateField("lesaoCount", Math.max(0, Math.floor(Number(e.target.value) || 0)))
                }
              />
            )}
            <button
              type="button"
              className={`${styles.stripBtn} ${styles.btnDangerOutline}`}
              onClick={() => void rollLesaoTest(actor)}
              title="Rolar Teste de Lesão"
            >
              <i className="fas fa-heartbeat" aria-hidden="true"></i>
              Lesão ({sys.lesaoCount ?? 0}) · DT {lesaoDT}
            </button>
          </div>

          <div className={styles.counterRollWrap}>
            {isEditMode && (
              <input
                type="number"
                min={0}
                className={styles.counterInput}
                aria-label="Quantidade de traumas"
                title="Editar número de traumas (DT = 7 + 3 × Traumas)"
                value={sys.traumaCount ?? 0}
                onChange={(e) =>
                  void updateField("traumaCount", Math.max(0, Math.floor(Number(e.target.value) || 0)))
                }
              />
            )}
            <button
              type="button"
              className={`${styles.stripBtn} ${styles.btnPurpleOutline}`}
              onClick={() => void rollTraumaTest(actor)}
              title="Rolar Teste de Trauma"
            >
              <i className="fas fa-brain" aria-hidden="true"></i>
              Trauma ({sys.traumaCount ?? 0}) · DT {traumaDT}
            </button>
          </div>
        </div>
      </section>

      {hasSequelas && (
        <div className={styles.sequelasStrip}>
          {(sys.lesoes ?? []).map((l, idx) => (
            <span key={`l-${idx}`} className={`${styles.sequelaChip} ${styles.isLesao}`} title={l.efeito}>
              <i className="fas fa-heartbeat" aria-hidden="true"></i> {l.nome}
              {isEditMode && (
                <button
                  type="button"
                  className={styles.tinyDelete}
                  onClick={() => removeSequela("lesoes", idx)}
                  aria-label={`Remover lesão ${l.nome}`}
                >
                  <i className="fas fa-times" aria-hidden="true"></i>
                </button>
              )}
            </span>
          ))}
          {(sys.traumas ?? []).map((t, idx) => (
            <span key={`t-${idx}`} className={`${styles.sequelaChip} ${styles.isTrauma}`} title={t.efeito}>
              <i className="fas fa-brain" aria-hidden="true"></i> {t.nome}
              {isEditMode && (
                <button
                  type="button"
                  className={styles.tinyDelete}
                  onClick={() => removeSequela("traumas", idx)}
                  aria-label={`Remover trauma ${t.nome}`}
                >
                  <i className="fas fa-times" aria-hidden="true"></i>
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      {/* DEFESAS, RESISTÊNCIAS & IMUNIDADES (ESTILO D&D 5e) */}
      <DefensesCard
        rd={sys.rd}
        isEditMode={isEditMode}
        compactEmpty
        onUpdateRd={handleUpdateRd}
      />

      {/* ARMAS */}
      <section className={styles.card} aria-label="Armas">
        <div className={styles.cardHeader}>
          <h3 className={styles.cardTitle}>
            <i className="fas fa-khanda" aria-hidden="true"></i> Armas
            <span className={styles.countBadge}>{weapons.length}</span>
          </h3>
          {isEditMode && (
            <button
              type="button"
              className={`${styles.btn} ${styles.btnPrimary}`}
              onClick={() =>
                void actor.createEmbeddedDocuments("Item", [
                  { name: "Nova Arma", type: "arma" }
                ] as never)
              }
            >
              <i className="fas fa-plus" aria-hidden="true"></i> Nova Arma
            </button>
          )}
        </div>

        {weapons.length === 0 ? (
          <p className={styles.emptyState}>
            Nenhuma arma equipada. Arraste do compêndio{isEditMode ? " ou clique em “+ Nova Arma”" : ""}.
          </p>
        ) : (
          <div className={styles.weaponList}>
            {weapons.map((w) => {
              const wSys = getItemSystem(w);
              const traits = (wSys.tracos ?? []) as WeaponTraitKey[];
              const hasDisparo = traits.includes("disparo");
              const hasRajada = traits.includes("rajada");
              return (
                <div key={w.id} className={styles.weaponRow}>
                  <img
                    src={w.img || "icons/svg/sword.svg"}
                    alt=""
                    className={styles.weaponImg}
                  />
                  <div className={styles.weaponInfo}>
                    <div className={styles.weaponMain}>
                      <strong className={styles.weaponName}>{w.name}</strong>
                      <span className={styles.pill}>
                        RA{wSys.danoMod >= 0 ? `+${wSys.danoMod}` : wSys.danoMod}{" "}
                        {DAMAGE_TYPE_LABELS[wSys.danoTipo as DamageType] ?? wSys.danoTipo}
                      </span>
                      {wSys.pericia && SKILL_MAP[wSys.pericia as SkillKey] && (
                        <span className={styles.pill} title="Perícia de ataque customizada">
                          {SKILL_MAP[wSys.pericia as SkillKey].label}
                        </span>
                      )}
                      {wSys.naoLetal && <span className={styles.pill}>Não-Letal</span>}
                      {hasDisparo && (
                        <span className={styles.pill}>
                          Mun {wSys.municao.value}/{wSys.municao.max}
                        </span>
                      )}
                    </div>
                    {traits.length > 0 && (
                      <div className={styles.traitsRow}>
                        {traits.map((t) => (
                          <span
                            key={t}
                            className={styles.traitTag}
                            title={WEAPON_TRAITS[t]?.description}
                          >
                            {WEAPON_TRAITS[t]?.label ?? t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className={styles.weaponActions}>
                    <button
                      type="button"
                      className={`${styles.starBtn} ${wSys.isFavorite ? styles.isStarred : ""}`}
                      onClick={() => toggleWeaponFavorite(w)}
                      title={wSys.isFavorite ? "Remover dos Atalhos" : "Fixar nos Atalhos"}
                      aria-label={wSys.isFavorite ? `Desfavoritar ${w.name}` : `Favoritar ${w.name}`}
                    >
                      <i className={`${wSys.isFavorite ? "fas" : "far"} fa-star`} aria-hidden="true"></i>
                    </button>
                    <button
                      type="button"
                      className={`${styles.btn} ${styles.btnPrimary}`}
                      onClick={() => void rollWeaponAttack(actor, w)}
                    >
                      <i className="fas fa-crosshairs" aria-hidden="true"></i> Atacar
                    </button>
                    {(wSys.atividades?.length ?? 0) > 0 && (
                      <button
                        type="button"
                        className={styles.btn}
                        onClick={() => ActivityPickerDialog.open(actor, w)}
                        title="Abrir ativações desta arma"
                      >
                        <i className="fas fa-bolt" aria-hidden="true"></i> ({wSys.atividades.length})
                      </button>
                    )}
                    {hasRajada && (
                      <button
                        type="button"
                        className={styles.btn}
                        onClick={() => void rollWeaponAttack(actor, w, { useRajada: true })}
                      >
                        Rajada
                      </button>
                    )}
                    {hasDisparo && wSys.municao.max > 0 && (
                      <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() => handleReload(w)}
                        title="Recarregar"
                        aria-label={`Recarregar ${w.name}`}
                      >
                        <i className="fas fa-sync-alt" aria-hidden="true"></i>
                      </button>
                    )}
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => void w.sheet?.render(true)}
                      title="Abrir ficha da arma"
                      aria-label={`Editar ${w.name}`}
                    >
                      <i className="fas fa-edit" aria-hidden="true"></i>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* AÇÕES GERAIS E MANOBRAS (COMO SKILLS CLICÁVEIS + FAVORITÁVEIS) */}
      <div className={styles.twoCol}>
        <section className={styles.card} aria-label="Ações Gerais">
          <h3 className={styles.cardTitle}>
            <i className="fas fa-running" aria-hidden="true"></i> Ações Gerais
          </h3>
          <div className={styles.actionList}>{generalActions.map(renderActionRow)}</div>
        </section>

        <section className={styles.card} aria-label="Manobras de Combate">
          <h3 className={styles.cardTitle}>
            <i className="fas fa-fist-raised" aria-hidden="true"></i> Manobras de Combate
          </h3>
          <div className={styles.actionList}>{maneuverActions.map(renderActionRow)}</div>
        </section>
      </div>
    </div>
  );
};
