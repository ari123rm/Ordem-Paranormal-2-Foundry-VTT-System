import React from "react";
import styles from "./PoiToolsTable.module.scss";
import { EnrichedHtml } from "../actor-sheet/EnrichedHtml";
import {
  formatPoiRichHtml,
  insertUuidDropIntoTextarea,
  postPoiInfoToChat
} from "./poi-utils";

export interface PoiToolEntry {
  equipmentName: string;
  itemUuid: string;
  img: string;
  result: string;
  revealUuid: string;
  revealLabel: string;
}

const TOOL_PRESETS = [
  "Câmera Modificada",
  "Laboratório Portátil",
  "Laser de Varredura",
  "Leitor Infravermelho",
  "Lanterna Ultravioleta",
  "Medidor EMF",
  "Pó Revelador",
  "Rádio Modificado",
  "Termômetro Diferencial",
  "Todas as ferramentas"
] as const;

interface ResolvedDoc {
  sheet?: { render?: (force: boolean) => void };
}

interface PoiToolsTableProps {
  pageName: string;
  tools?: PoiToolEntry[];
  isEditable: boolean;
  addTool: () => void;
  updateTool: (index: number, patch: Partial<PoiToolEntry>) => void;
  removeTool: (index: number) => void;
  onDropItemOnTool: (index: number, dataTransfer: DataTransfer) => void;
}

export const PoiToolsTable: React.FC<PoiToolsTableProps> = ({
  pageName,
  tools = [],
  isEditable,
  addTool,
  updateTool,
  removeTool,
  onDropItemOnTool
}) => {
  if (!isEditable && tools.length === 0) return null;

  const openLinkedItem = async (uuid: string) => {
    if (!uuid) return;
    try {
      const doc = (await fromUuid(uuid)) as ResolvedDoc | null;
      doc?.sheet?.render?.(true);
    } catch (err) {
      console.error("[OP2] Erro ao abrir item vinculado ao POI:", err);
      ui.notifications?.warn("Não foi possível abrir o equipamento vinculado.");
    }
  };

  return (
    <div className={styles.toolsSection}>
      <table className={styles.toolsTable}>
        <thead>
          <tr>
            <th colSpan={isEditable ? 3 : 2} className={styles.toolsBanner}>
              <i className="fas fa-tools" aria-hidden="true"></i>
              <span>FERRAMENTAS</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {tools.length === 0 && isEditable && (
            <tr>
              <td colSpan={3} className={styles.emptyCell}>
                Nenhum equipamento configurado. Clique abaixo para adicionar ou arraste um item da barra lateral.
              </td>
            </tr>
          )}
          {tools.map((tool, idx) => (
            <tr key={idx} className={idx % 2 === 0 ? styles.rowEven : styles.rowOdd}>
              <td
                className={`${styles.toolCol} ${isEditable ? styles.toolColEdit : ""}`}
                onDragOver={isEditable ? (e) => e.preventDefault() : undefined}
                onDrop={
                  isEditable
                    ? (e) => {
                        e.preventDefault();
                        onDropItemOnTool(idx, e.dataTransfer);
                      }
                    : undefined
                }
              >
                {isEditable ? (
                  <div className={styles.toolEditBox}>
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) {
                          updateTool(idx, { equipmentName: e.target.value });
                        }
                      }}
                      aria-label="Selecionar equipamento padrão"
                    >
                      <option value="">Equipamento rápido…</option>
                      {TOOL_PRESETS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <div className={styles.toolNameRow}>
                      {tool.img && (
                        <img src={tool.img} alt="" className={styles.toolIconSmall} />
                      )}
                      <input
                        type="text"
                        defaultValue={tool.equipmentName || ""}
                        onBlur={(e) => updateTool(idx, { equipmentName: e.target.value })}
                        placeholder="Nome do equipamento"
                      />
                    </div>
                    {tool.itemUuid ? (
                      <span className={styles.linkBadge}>
                        <i className="fas fa-link" aria-hidden="true"></i> Item vinculado
                        <button
                          type="button"
                          className={styles.clearLinkBtn}
                          onClick={() => updateTool(idx, { itemUuid: "", img: "" })}
                          title="Remover vínculo do item"
                        >
                          <i className="fas fa-times" aria-hidden="true"></i>
                        </button>
                      </span>
                    ) : (
                      <span className={styles.dropHint}>
                        Arraste um Item aqui para vincular
                      </span>
                    )}
                  </div>
                ) : (
                  <div className={styles.toolReadBox}>
                    {tool.itemUuid ? (
                      <button
                        type="button"
                        className={styles.toolLinkBtn}
                        onClick={() => void openLinkedItem(tool.itemUuid)}
                        title="Abrir ficha do equipamento"
                      >
                        {tool.img && (
                          <img src={tool.img} alt="" className={styles.toolIcon} />
                        )}
                        <span>{tool.equipmentName || "Ferramenta"}</span>
                      </button>
                    ) : (
                      <>
                        {tool.img && (
                          <img src={tool.img} alt="" className={styles.toolIcon} />
                        )}
                        <span className={styles.toolReadName}>
                          {tool.equipmentName || "Ferramenta"}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </td>

              <td className={styles.resultCol}>
                {isEditable ? (
                  <div className={styles.resultEditBox}>
                    <textarea
                      defaultValue={tool.result || ""}
                      onBlur={(e) => updateTool(idx, { result: e.target.value })}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) =>
                        insertUuidDropIntoTextarea(e, tool.result || "", (nextVal) =>
                          updateTool(idx, { result: nextVal })
                        )
                      }
                      placeholder="Descreva o resultado. Arraste Handouts, Áudios ou Itens aqui para criar links @UUID clicáveis."
                    />
                  </div>
                ) : (
                  <div className={styles.resultReadWrap}>
                    <div className={styles.resultText}>
                      <EnrichedHtml content={formatPoiRichHtml(tool.result, "dark")} />
                    </div>
                    <button
                      type="button"
                      className={styles.iconActionBtn}
                      onClick={() =>
                        void postPoiInfoToChat({
                          title: tool.equipmentName || "Ferramenta",
                          subtitle: pageName || "Ponto de Interesse",
                          badge: "Ferramenta",
                          img: tool.img || "icons/svg/item-bag.svg",
                          bodyText: tool.result
                        })
                      }
                      title="Enviar resultado ao chat"
                      aria-label="Enviar resultado ao chat"
                    >
                      <i className="fas fa-comment-dots" aria-hidden="true"></i>
                    </button>
                  </div>
                )}
              </td>

              {isEditable && (
                <td className={styles.actionCol}>
                  <button
                    type="button"
                    className={styles.delBtn}
                    onClick={() => removeTool(idx)}
                    title="Remover equipamento"
                  >
                    <i className="fas fa-trash" aria-hidden="true"></i>
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      {isEditable && (
        <button type="button" className={styles.addToolBtn} onClick={addTool}>
          <i className="fas fa-plus" aria-hidden="true"></i> Adicionar Equipamento / Ferramenta
        </button>
      )}
    </div>
  );
};
