import React, { useState } from "react";
import styles from "./CharacterSheetApp.module.scss";
import { createUpdateData, formatCosts, useItem } from "./actor-sheet/utils";
import { SideNav, type SheetTab } from "./actor-sheet/SideNav";
import { HeaderSection } from "./actor-sheet/HeaderSection";
import { AttributeSection } from "./actor-sheet/AttributeSection";
import { ResourceBar } from "./actor-sheet/ResourceBar";
import { SkillsGrid } from "./actor-sheet/SkillsGrid";
import { AbilitiesList } from "./actor-sheet/AbilitiesList";
import { EffectsTab } from "./actor-sheet/EffectsTab";
import { HistoryTab } from "./actor-sheet/HistoryTab";
import { CombatTab } from "./actor-sheet/CombatTab";
import { InventoryTab } from "./actor-sheet/InventoryTab";
import { COMBAT_ACTION_MAP } from "./actor-sheet/combat-actions";
import { ActionModalDialog } from "./actor-sheet/ActionModalDialog";
import { ActivityPickerDialog } from "./actor-sheet/ActivityPickerDialog";
import { shiftPavorDie, type PavorDie } from "../../rules/constants";
import { getSystemSetting } from "../../settings";
import { openFilePicker } from "../../integrations/foundry-helpers";
import { rollWeaponAttack } from "../../automation/roll-service";
import {
  getActorSystem,
  getItemSystem,
  type Op2ActorLike,
  type Op2ItemLike
} from "../../types/models";

export function CharacterSheetApp({ actor }: { actor: Op2ActorLike }) {
  const system = getActorSystem(actor);
  const themeMode = getSystemSetting<"dark" | "light">("themeMode", "dark");
  const [activeTab, setActiveTab] = useState<SheetTab>("principal");
  const [isEditMode, setIsEditMode] = useState<boolean>(false);

  const updateField = (path: string, value: unknown) =>
    actor.update(createUpdateData(path, value) as never);

  const favoriteItems = Array.from(actor.items.values()).filter(
    (i) => getItemSystem(i)?.isFavorite
  );

  const pinnedActionIds = system.pinnedActions ?? [];
  const pinnedActions = pinnedActionIds
    .map((id) => COMBAT_ACTION_MAP[id])
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  const totalShortcuts = favoriteItems.length + pinnedActions.length;
  const activeEffectsCount = Array.from(actor.effects.values()).filter((e) => !e.disabled).length;

  const onEditImage = () => {
    if (!isEditMode) return;
    openFilePicker(actor.img, (path) => {
      void actor.update({ img: path });
    });
  };

  const unpinAction = (actionId: string) => {
    const next = pinnedActionIds.filter((id) => id !== actionId);
    void updateField("pinnedActions", next);
  };

  const pavorDie: PavorDie = (system.pavor ?? 0) as PavorDie;
  const setPavor = (delta: number) => {
    void updateField("pavor", shiftPavorDie(pavorDie, delta));
  };

  return (
    <div
      className={`${styles.sheetWindow} op2-theme-${themeMode}`}
      style={{ "--theme-color": system.themeColor } as React.CSSProperties}
    >
      <HeaderSection
        actor={actor}
        system={system}
        updateField={updateField}
        isEditMode={isEditMode}
        onToggleEditMode={() => setIsEditMode((v) => !v)}
      />

      <SideNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        activeEffectsCount={activeEffectsCount}
      />

      <main className={styles.mainContent}>
        <div
          role="tabpanel"
          aria-labelledby={`op2-tab-${activeTab}`}
          className={styles.tabPanel}
        >
          {activeTab === "principal" && (
            <div className={styles.layoutPrincipal}>
              <div className={styles.middleSection}>
                <AttributeSection
                  system={system}
                  updateField={updateField}
                  actor={actor}
                  isEditMode={isEditMode}
                />

                <div className={styles.colCenter}>
                  {isEditMode ? (
                    <button
                      type="button"
                      className={styles.imgContainer}
                      onClick={onEditImage}
                      title="Clique para alterar a imagem do personagem"
                      aria-label="Alterar imagem do personagem"
                    >
                      <img
                        src={actor.img || "icons/svg/mystery-man.svg"}
                        alt={actor.name ?? ""}
                      />
                      <span className={styles.imgEditHint} aria-hidden="true">
                        <i className="fas fa-camera"></i>
                      </span>
                    </button>
                  ) : (
                    <div className={styles.imgContainerStatic}>
                      <img
                        src={actor.img || "icons/svg/mystery-man.svg"}
                        alt={actor.name ?? ""}
                      />
                    </div>
                  )}
                </div>

                <div className={styles.colRight}>
                  <ResourceBar
                    label="PV"
                    resource={system.pv}
                    updateField={updateField}
                    path="pv"
                    isEditMode={isEditMode}
                  />
                  <ResourceBar
                    label="PD"
                    resource={system.pd}
                    updateField={updateField}
                    path="pd"
                    isEditMode={isEditMode}
                  />

                  <div className={styles.miniStatsGrid}>
                    <div className={styles.miniStat}>
                      <span
                        className={styles.miniLabel}
                        title="Pontos de Armadura (gaste 1 para reduzir dano em 10)"
                      >
                        <i className="fas fa-shield-alt" aria-hidden="true"></i> PA
                      </span>
                      <div className={styles.miniControls}>
                        <input
                          type="number"
                          min={0}
                          aria-label="PA atual"
                          value={system.pa?.value ?? 0}
                          onChange={(e) => void updateField("pa.value", Number(e.target.value))}
                        />
                        <span className={styles.miniDivider} aria-hidden="true">
                          /
                        </span>
                        {isEditMode ? (
                          <input
                            type="number"
                            min={0}
                            aria-label="PA máximo"
                            value={system.pa?.max ?? 0}
                            onChange={(e) => void updateField("pa.max", Number(e.target.value))}
                          />
                        ) : (
                          <span className={styles.miniMaxRead}>{system.pa?.max ?? 0}</span>
                        )}
                      </div>
                    </div>

                    <div
                      className={`${styles.miniStat} ${pavorDie > 0 ? styles.isPavorActive : ""}`}
                    >
                      <span
                        className={styles.miniLabel}
                        title="Dado de Pavor (anula dados menores; 1 supera)"
                      >
                        <i className="fas fa-ghost" aria-hidden="true"></i> Pavor
                      </span>
                      <div className={styles.pavorStepper}>
                        <button
                          type="button"
                          className={styles.stepBtn}
                          onClick={() => setPavor(-1)}
                          disabled={pavorDie === 0}
                          title="Reduzir passo de Pavor"
                          aria-label="Reduzir dado de Pavor"
                        >
                          −
                        </button>
                        <strong className={styles.pavorVal}>
                          {pavorDie > 0 ? `d${pavorDie}` : "—"}
                        </strong>
                        <button
                          type="button"
                          className={styles.stepBtn}
                          onClick={() => setPavor(1)}
                          disabled={pavorDie === 12}
                          title="Aumentar passo de Pavor"
                          aria-label="Aumentar dado de Pavor"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  {totalShortcuts > 0 && (
                    <div className={styles.favoritesBlock}>
                      <div className={styles.favTitle}>
                        <span>Atalhos</span>
                        <span className={styles.favCount}>{totalShortcuts}</span>
                      </div>
                      <div className={styles.favList}>
                        {pinnedActions.map((act) => (
                          <div
                            key={act.id}
                            className={styles.favItem}
                            onClick={() => ActionModalDialog.open(actor, act)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                ActionModalDialog.open(actor, act);
                              }
                            }}
                            title={`Abrir ação: ${act.label}`}
                          >
                            <span className={styles.favItemName}>
                              <i className={`fas ${act.icon}`} aria-hidden="true"></i>
                              {act.label}
                            </span>
                            <div className={styles.favItemRight}>
                              <span className={styles.favTag}>
                                {act.category === "manobra" ? "Manobra" : "Ação"}
                              </span>
                              {isEditMode && (
                                <button
                                  type="button"
                                  className={styles.favEdit}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    unpinAction(act.id);
                                  }}
                                  title="Remover dos atalhos"
                                  aria-label={`Remover ${act.label} dos atalhos`}
                                >
                                  <i className="fas fa-times" aria-hidden="true"></i>
                                </button>
                              )}
                            </div>
                          </div>
                        ))}

                        {favoriteItems.map((item: Op2ItemLike) => {
                          const iSys = getItemSystem(item);
                          const costLabel =
                            item.type === "habilidade"
                              ? formatCosts(iSys.costs)
                              : item.type === "arma"
                                ? `RA+${iSys.danoMod ?? 0}`
                                : "";
                          return (
                            <div
                              key={item.id}
                              className={styles.favItem}
                              onClick={() =>
                                item.type === "arma"
                                  ? (iSys.atividades?.length ?? 0) > 0
                                    ? ActivityPickerDialog.open(actor, item)
                                    : void rollWeaponAttack(actor, item)
                                  : void useItem(item)
                              }
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  if (item.type === "arma") {
                                    if ((iSys.atividades?.length ?? 0) > 0) {
                                      ActivityPickerDialog.open(actor, item);
                                    } else {
                                      void rollWeaponAttack(actor, item);
                                    }
                                  } else {
                                    void useItem(item);
                                  }
                                }
                              }}
                              title={item.type === "arma" ? "Atacar" : "Usar"}
                            >
                              <span className={styles.favItemName}>
                                {item.type === "arma" && (
                                  <i className="fas fa-crosshairs" aria-hidden="true"></i>
                                )}
                                {item.type === "equipamento" && (
                                  <i className="fas fa-box" aria-hidden="true"></i>
                                )}
                                {item.name}
                              </span>
                              <div className={styles.favItemRight}>
                                {costLabel && (
                                  <span className={styles.favCost}>{costLabel}</span>
                                )}
                                {iSys.uses?.max > 0 && (
                                  <div
                                    className={styles.favUses}
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <input
                                      type="number"
                                      aria-label={`Usos atuais de ${item.name}`}
                                      value={iSys.uses.value}
                                      onChange={(e) =>
                                        void item.update({
                                          system: { uses: { value: Number(e.target.value) } }
                                        } as never)
                                      }
                                    />
                                    <span>/</span>
                                    <span>{iSys.uses.max}</span>
                                  </div>
                                )}
                                <button
                                  type="button"
                                  className={styles.favEdit}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void item.sheet?.render(true);
                                  }}
                                  title="Abrir item"
                                  aria-label={`Abrir ${item.name}`}
                                >
                                  <i className="fas fa-edit" aria-hidden="true"></i>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <SkillsGrid
                system={system}
                updateField={updateField}
                actor={actor}
                isEditMode={isEditMode}
              />
            </div>
          )}

          {activeTab === "combate" && (
            <CombatTab actor={actor} updateField={updateField} isEditMode={isEditMode} />
          )}

          {activeTab === "equipamento" && (
            <InventoryTab actor={actor} updateField={updateField} isEditMode={isEditMode} />
          )}

          {activeTab === "habilidades" && (
            <AbilitiesList actor={actor} isEditMode={isEditMode} />
          )}

          {activeTab === "efeitos" && (
            <EffectsTab actor={actor} isEditMode={isEditMode} />
          )}

          {activeTab === "historico" && (
            <HistoryTab actor={actor} updateField={updateField} isEditMode={isEditMode} />
          )}
        </div>
      </main>
    </div>
  );
}
