import React from "react";
import styles from "./PoiChallenge.module.scss";
import { EnrichedHtml } from "../actor-sheet/EnrichedHtml";
import {
  formatPoiRichHtml,
  insertUuidDropIntoTextarea,
  postPoiInfoToChat
} from "./poi-utils";

interface ChallengeTableTask {
  col1: string;
  col2: string;
}

interface ChallengeItem {
  type?: string;
  title?: string;
  subtitle?: string;
  badge?: string;
  description?: string;
  col1Name?: string;
  col2Name?: string;
  tasks?: string[];
  tableTasks?: ChallengeTableTask[];
}

interface PoiChallengeProps {
  pageName: string;
  challenges?: ChallengeItem[];
  isEditable: boolean;
  addChallenge: () => void;
  removeChallenge: (cIdx: number) => void;
  addTask: (cIdx: number) => void;
  updateTask: (cIdx: number, tIdx: number, val: string) => void;
  removeTask: (cIdx: number, tIdx: number) => void;
  updateChallengeField: (cIdx: number, key: string, val: string) => void;
  addTableTask: (cIdx: number) => void;
  updateTableTask: (cIdx: number, tIdx: number, key: string, val: string) => void;
  removeTableTask: (cIdx: number, tIdx: number) => void;
}

export const PoiChallenge: React.FC<PoiChallengeProps> = ({
  pageName,
  challenges = [],
  isEditable,
  addChallenge,
  removeChallenge,
  addTask,
  updateTask,
  removeTask,
  updateChallengeField,
  addTableTask,
  updateTableTask,
  removeTableTask
}) => {
  if (!isEditable && challenges.length === 0) return null;

  return (
    <div className={styles.challengesContainer}>
      {challenges.map((chal: ChallengeItem, cIdx: number) => {
        const type = chal.type || "simple";
        const isTable = type === "table";
        const simpleTasks = chal.tasks || [];
        const tableTasks = chal.tableTasks || [];

        let leftRowSpan = isTable ? tableTasks.length + 1 : Math.max(1, simpleTasks.length);
        if (isEditable) leftRowSpan += 1;

        return (
          <table key={cIdx} className={styles.challengeTable}>
            <tbody>
              <tr>
                <td rowSpan={leftRowSpan} className={styles.challengeHeaderCell}>
                  <i className="fas fa-unlock-alt" aria-hidden="true"></i>
                  {isEditable ? (
                    <>
                      <select
                        value={type}
                        onChange={(e) => updateChallengeField(cIdx, "type", e.target.value)}
                        className={styles.typeSelect}
                      >
                        <option value="simple">Lista Simples</option>
                        <option value="table">Tabela de Rolagem</option>
                      </select>
                      <input
                        type="text"
                        defaultValue={chal.title || ""}
                        onBlur={(e) => updateChallengeField(cIdx, "title", e.target.value)}
                        placeholder="TÍTULO"
                      />
                      <input
                        type="text"
                        defaultValue={chal.subtitle || ""}
                        onBlur={(e) => updateChallengeField(cIdx, "subtitle", e.target.value)}
                        placeholder="Subtítulo"
                      />
                      <input
                        type="text"
                        className={styles.badgeInput}
                        defaultValue={chal.badge || ""}
                        onBlur={(e) => updateChallengeField(cIdx, "badge", e.target.value)}
                        placeholder="Badge (Ex: HACK TÉCNICO)"
                      />
                      <textarea
                        className={styles.descInput}
                        defaultValue={chal.description || ""}
                        onBlur={(e) => updateChallengeField(cIdx, "description", e.target.value)}
                        placeholder="Descrição menor..."
                      />
                    </>
                  ) : (
                    <div>
                      {chal.title}
                      {chal.subtitle && (
                        <>
                          <br />♦ {chal.subtitle}
                        </>
                      )}
                      {chal.badge && <div className={styles.challengeBadge}>{chal.badge}</div>}
                      {chal.description && (
                        <div className={styles.challengeDesc}>{chal.description}</div>
                      )}
                    </div>
                  )}
                </td>

                {isTable ? (
                  <>
                    <td className={styles.tableHeaderCell}>
                      {isEditable ? (
                        <input
                          defaultValue={chal.col1Name}
                          onBlur={(e) => updateChallengeField(cIdx, "col1Name", e.target.value)}
                        />
                      ) : (
                        chal.col1Name
                      )}
                    </td>
                    <td className={styles.tableHeaderCell}>
                      {isEditable ? (
                        <input
                          defaultValue={chal.col2Name}
                          onBlur={(e) => updateChallengeField(cIdx, "col2Name", e.target.value)}
                        />
                      ) : (
                        chal.col2Name
                      )}
                    </td>
                  </>
                ) : (
                  <td colSpan={2} className={styles.challengeTaskCell}>
                    {simpleTasks.length > 0 ? (
                      <div className={styles.taskRow}>
                        {isEditable ? (
                          <textarea
                            defaultValue={simpleTasks[0]}
                            onBlur={(e) => updateTask(cIdx, 0, e.target.value)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) =>
                              insertUuidDropIntoTextarea(e, simpleTasks[0] || "", (nextVal) =>
                                updateTask(cIdx, 0, nextVal)
                              )
                            }
                            placeholder="Ex: **ARROMBAR** \n Arraste handouts/áudios para links @UUID."
                            className={styles.taskTextarea}
                          />
                        ) : (
                          <>
                            <div className={styles.renderedTask}>
                              <EnrichedHtml content={formatPoiRichHtml(simpleTasks[0], "light")} />
                            </div>
                            <button
                              type="button"
                              className={styles.iconActionBtn}
                              onClick={() =>
                                void postPoiInfoToChat({
                                  title: chal.title || "Desafio",
                                  subtitle: pageName || "Ponto de Interesse",
                                  badge: chal.subtitle || undefined,
                                  img: "icons/svg/padlock.svg",
                                  bodyText: simpleTasks[0],
                                  themeColor: "#8c4a35"
                                })
                              }
                              title="Enviar informação ao chat"
                              aria-label="Enviar informação ao chat"
                            >
                              <i className="fas fa-comment-dots" aria-hidden="true"></i>
                            </button>
                          </>
                        )}
                        {isEditable && (
                          <i
                            className="fas fa-times"
                            onClick={() => removeTask(cIdx, 0)}
                            aria-hidden="true"
                          ></i>
                        )}
                      </div>
                    ) : (
                      <span className={styles.emptyTaskText}>Nenhuma linha adicionada</span>
                    )}
                  </td>
                )}

                {isEditable && (
                  <td rowSpan={leftRowSpan} className={styles.challengeActionCell}>
                    <button
                      type="button"
                      className={styles.delChalBtn}
                      onClick={() => removeChallenge(cIdx)}
                      title="Remover Bloco"
                    >
                      <i className="fas fa-trash" aria-hidden="true"></i>
                    </button>
                  </td>
                )}
              </tr>

              {isTable
                ? tableTasks.map((t: ChallengeTableTask, tIdx: number) => (
                    <tr key={`tbl-${tIdx}`}>
                      <td className={styles.tableDataCellCenter}>
                        {isEditable ? (
                          <input
                            defaultValue={t.col1}
                            placeholder="Ex: 10+"
                            onBlur={(e) => updateTableTask(cIdx, tIdx, "col1", e.target.value)}
                          />
                        ) : (
                          <EnrichedHtml content={formatPoiRichHtml(t.col1, "light")} />
                        )}
                      </td>
                      <td className={styles.tableDataCell}>
                        <div className={styles.taskRow}>
                          {isEditable ? (
                            <input
                              defaultValue={t.col2}
                              placeholder="Arraste links @UUID ou escreva o texto..."
                              onBlur={(e) => updateTableTask(cIdx, tIdx, "col2", e.target.value)}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={(e) =>
                                insertUuidDropIntoTextarea(e, t.col2 || "", (nextVal) =>
                                  updateTableTask(cIdx, tIdx, "col2", nextVal)
                                )
                              }
                            />
                          ) : (
                            <>
                              <div className={styles.renderedTask}>
                                <EnrichedHtml content={formatPoiRichHtml(t.col2, "light")} />
                              </div>
                              <button
                                type="button"
                                className={styles.iconActionBtn}
                                onClick={() =>
                                  void postPoiInfoToChat({
                                    title: `${chal.title || "Desafio"} — ${t.col1 || ""}`.trim(),
                                    subtitle: pageName || "Ponto de Interesse",
                                    badge: chal.subtitle || undefined,
                                    img: "icons/svg/padlock.svg",
                                    bodyText: t.col2,
                                    themeColor: "#8c4a35"
                                  })
                                }
                                title="Enviar informação ao chat"
                                aria-label="Enviar informação ao chat"
                              >
                                <i className="fas fa-comment-dots" aria-hidden="true"></i>
                              </button>
                            </>
                          )}
                          {isEditable && (
                            <i
                              className="fas fa-times"
                              onClick={() => removeTableTask(cIdx, tIdx)}
                              aria-hidden="true"
                            ></i>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                : simpleTasks.slice(1).map((task: string, tIdx: number) => (
                    <tr key={`smp-${tIdx + 1}`}>
                      <td colSpan={2} className={styles.challengeTaskCell}>
                        <div className={styles.taskRow}>
                          {isEditable ? (
                            <textarea
                              defaultValue={task}
                              onBlur={(e) => updateTask(cIdx, tIdx + 1, e.target.value)}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={(e) =>
                                insertUuidDropIntoTextarea(e, task || "", (nextVal) =>
                                  updateTask(cIdx, tIdx + 1, nextVal)
                                )
                              }
                              className={styles.taskTextarea}
                            />
                          ) : (
                            <>
                              <div className={styles.renderedTask}>
                                <EnrichedHtml content={formatPoiRichHtml(task, "light")} />
                              </div>
                              <button
                                type="button"
                                className={styles.iconActionBtn}
                                onClick={() =>
                                  void postPoiInfoToChat({
                                    title: chal.title || "Desafio",
                                    subtitle: pageName || "Ponto de Interesse",
                                    badge: chal.subtitle || undefined,
                                    img: "icons/svg/padlock.svg",
                                    bodyText: task,
                                    themeColor: "#8c4a35"
                                  })
                                }
                                title="Enviar informação ao chat"
                                aria-label="Enviar informação ao chat"
                              >
                                <i className="fas fa-comment-dots" aria-hidden="true"></i>
                              </button>
                            </>
                          )}
                          {isEditable && (
                            <i
                              className="fas fa-times"
                              onClick={() => removeTask(cIdx, tIdx + 1)}
                              aria-hidden="true"
                            ></i>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}

              {isEditable && (
                <tr>
                  <td colSpan={2} className={styles.challengeFooterCell}>
                    <button
                      type="button"
                      className={styles.addTaskBtn}
                      onClick={() => (isTable ? addTableTask(cIdx) : addTask(cIdx))}
                    >
                      + Adicionar Linha {isTable ? "na Tabela" : ""}
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        );
      })}

      {isEditable && (
        <button type="button" className={styles.addChallengeBlockBtn} onClick={addChallenge}>
          + Adicionar Bloco de Desafio
        </button>
      )}
    </div>
  );
};
