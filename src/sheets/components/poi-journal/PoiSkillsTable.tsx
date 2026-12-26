import React from "react";
import styles from "./PoiSkillsTable.module.scss";
import { EnrichedHtml } from "../actor-sheet/EnrichedHtml";
import {
  formatPoiRichHtml,
  insertUuidDropIntoTextarea,
  postPoiInfoToChat,
  postPoiSkillCheckRequest
} from "./poi-utils";

const PERICIAS = [
  "Acrobacia", "Aptidão (Artes)", "Aptidão (Atualidades)", "Aptidão (Burocracia)",
  "Aptidão (Erudição)", "Aptidão (Exatas)", "Aptidão (Humanas)", "Aptidão (Tática)",
  "Atletismo", "Carisma", "Crime", "Disciplina", "Enganação", "Furtividade",
  "Inspecionar", "Intimidar", "Intuição", "Luta", "Máquinas", "Medicina",
  "Ocultismo", "Percepção", "Pontaria", "Sobrevivência", "Tecnologia", "Vigor"
];

const getSkillColorClass = (skills: string[]) => {
  if (!skills || skills.length === 0) return "color-gray";
  const mainSkill = skills[0].toLowerCase();

  if (mainSkill.includes("intuição")) return "color-cyan";
  if (mainSkill.includes("percepção")) return "color-green";
  if (mainSkill.includes("inspecionar") || mainSkill.includes("pesquisar")) return "color-yellow";
  if (
    mainSkill.includes("medicina") ||
    mainSkill.includes("sobrevivência") ||
    mainSkill.includes("ocultismo") ||
    mainSkill.includes("disciplina")
  ) {
    return "color-purple";
  }
  if (
    mainSkill.includes("acrobacia") ||
    mainSkill.includes("atletismo") ||
    mainSkill.includes("luta") ||
    mainSkill.includes("pontaria") ||
    mainSkill.includes("vigor")
  ) {
    return "color-red";
  }
  if (
    mainSkill.includes("enganação") ||
    mainSkill.includes("intimidar") ||
    mainSkill.includes("carisma") ||
    mainSkill.includes("persuasão")
  ) {
    return "color-orange";
  }
  if (mainSkill.includes("aptidão") || mainSkill.includes("máquinas") || mainSkill.includes("tecnologia")) {
    return "color-blue";
  }

  return "color-gray";
};

interface SkillCheckEntry {
  dt: string | number;
  info: string;
}

interface SkillGroupEntry {
  skills: string[];
  customLabel?: string;
  checks: SkillCheckEntry[];
}

interface PoiSkillsTableProps {
  pageName: string;
  skillGroups?: SkillGroupEntry[];
  isEditable: boolean;
  updateGroupLabel: (gIdx: number, val: string) => void;
  addSkillGroup: () => void;
  removeSkillGroup: (gIdx: number) => void;
  addCheckToGroup: (gIdx: number) => void;
  updateCheck: (gIdx: number, cIdx: number, key: string, val: string) => void;
  removeCheck: (gIdx: number, cIdx: number) => void;
  toggleSkill: (gIdx: number, skill: string) => void;
}

export const PoiSkillsTable: React.FC<PoiSkillsTableProps> = ({
  pageName,
  skillGroups,
  isEditable,
  updateGroupLabel,
  addSkillGroup,
  removeSkillGroup,
  addCheckToGroup,
  updateCheck,
  removeCheck,
  toggleSkill
}) => {
  if (!skillGroups || skillGroups.length === 0) {
    if (!isEditable) return null;
  }

  return (
    <>
      <table className={styles.poiTable}>
        <thead>
          <tr>
            <th style={{ width: "24%" }}>Perícia</th>
            <th style={{ width: "13%", textAlign: "center" }}>DT</th>
            <th style={{ width: isEditable ? "55%" : "63%" }}>Informação</th>
            {isEditable && <th style={{ width: "8%", textAlign: "center" }}>Ação</th>}
          </tr>
        </thead>
        <tbody>
          {(skillGroups || []).map((group: SkillGroupEntry, gIdx: number) => {
            const skillTitle = (group.skills || []).join(" ou ") || "Perícia";
            return (
              <React.Fragment key={gIdx}>
                {(group.checks || []).map((check: SkillCheckEntry, cIdx: number) => (
                  <tr key={cIdx} className={styles[getSkillColorClass(group.skills)]}>
                    {cIdx === 0 && (
                      <td rowSpan={group.checks.length} className={styles.skillCell}>
                        {isEditable ? (
                          <div className={styles.editSkills}>
                            <select
                              onChange={(e) => toggleSkill(gIdx, e.target.value)}
                              value=""
                              aria-label="Adicionar perícia"
                            >
                              <option value="" disabled>
                                Adicionar Perícia...
                              </option>
                              {PERICIAS.map((p) => (
                                <option key={p} value={p}>
                                  {p}
                                </option>
                              ))}
                            </select>
                            <div className={styles.skillTags}>
                              {(group.skills || []).map((s: string) => (
                                <span key={s} className={styles.tag}>
                                  {s}{" "}
                                  <i
                                    className="fas fa-times"
                                    onClick={() => toggleSkill(gIdx, s)}
                                    aria-hidden="true"
                                  ></i>
                                </span>
                              ))}
                            </div>
                            <input
                              type="text"
                              placeholder="Ex: [L] (apenas Agente)"
                              defaultValue={group.customLabel || ""}
                              onBlur={(e) => updateGroupLabel(gIdx, e.target.value)}
                            />
                          </div>
                        ) : (
                          <div className={styles.skillText}>
                            {(group.skills || []).map((skillName: string, i: number) => {
                              const hasSub = skillName.includes("(");
                              const name = hasSub ? skillName.split("(")[0].trim() : skillName;
                              const sub = hasSub ? `(${skillName.split("(")[1]}` : "";

                              return (
                                <React.Fragment key={skillName}>
                                  {i > 0 && " ou "}
                                  {name}
                                  {hasSub && (
                                    <span className={styles.subSkill}>
                                      <br />
                                      {sub}
                                    </span>
                                  )}
                                </React.Fragment>
                              );
                            })}
                            {group.customLabel && (
                              <div className={styles.customLabel}>
                                <EnrichedHtml content={formatPoiRichHtml(group.customLabel, "light")} />
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    )}

                    <td className={styles.centerCol}>
                      {isEditable ? (
                        <div className={styles.dtEditWrapper}>
                          <input
                            type="text"
                            defaultValue={check.dt}
                            onBlur={(e) => updateCheck(gIdx, cIdx, "dt", e.target.value)}
                          />
                          {cIdx === group.checks.length - 1 && (
                            <button
                              type="button"
                              className={styles.addDtBtnInline}
                              onClick={() => addCheckToGroup(gIdx)}
                              title="Adicionar outra DT para esta perícia"
                            >
                              <i className="fas fa-plus" aria-hidden="true"></i> DT
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className={styles.dtReadWrap}>
                          <span>{check.dt}</span>
                          <button
                            type="button"
                            className={styles.iconActionBtn}
                            onClick={() =>
                              void postPoiSkillCheckRequest({
                                poiName: pageName,
                                skills: group.skills || [],
                                dt: Number(check.dt) || 0,
                                customLabel: group.customLabel
                              })
                            }
                            title={`Solicitar teste de ${skillTitle} (DT ${check.dt}) no chat`}
                            aria-label={`Solicitar teste de ${skillTitle} DT ${check.dt}`}
                          >
                            <i className="fas fa-dice-d20" aria-hidden="true"></i>
                          </button>
                        </div>
                      )}
                    </td>

                    <td className={styles.infoCol}>
                      {isEditable ? (
                        <textarea
                          defaultValue={check.info}
                          onBlur={(e) => updateCheck(gIdx, cIdx, "info", e.target.value)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) =>
                            insertUuidDropIntoTextarea(e, check.info || "", (nextVal) =>
                              updateCheck(gIdx, cIdx, "info", nextVal)
                            )
                          }
                          placeholder="Escreva a informação. Arraste itens/handouts/áudios aqui para criar links @UUID."
                        />
                      ) : (
                        <div className={styles.infoReadWrap}>
                          <div className={styles.renderedInfo}>
                            <EnrichedHtml content={formatPoiRichHtml(check.info, "light")} />
                          </div>
                          <button
                            type="button"
                            className={styles.iconActionBtn}
                            onClick={() =>
                              void postPoiInfoToChat({
                                title: `${skillTitle} (DT ${check.dt})`,
                                subtitle: pageName || "Ponto de Interesse",
                                badge: `DT ${check.dt}`,
                                img: "icons/svg/eye.svg",
                                bodyText: check.info
                              })
                            }
                            title="Enviar informação ao chat"
                            aria-label="Enviar informação ao chat"
                          >
                            <i className="fas fa-comment-dots" aria-hidden="true"></i>
                          </button>
                        </div>
                      )}
                    </td>

                    {isEditable && (
                      <td className={styles.actionCol}>
                        {group.checks.length > 1 ? (
                          <button
                            type="button"
                            className={styles.delRowBtn}
                            title="Remover DT"
                            onClick={() => removeCheck(gIdx, cIdx)}
                          >
                            <i className="fas fa-trash" aria-hidden="true"></i>
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={styles.delRowBtn}
                            title="Remover Bloco"
                            onClick={() => removeSkillGroup(gIdx)}
                          >
                            <i className="fas fa-trash" aria-hidden="true"></i>
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>

      {isEditable && (
        <button type="button" className={styles.addBlockBtn} onClick={addSkillGroup}>
          + Adicionar Bloco de Perícia
        </button>
      )}
    </>
  );
};
