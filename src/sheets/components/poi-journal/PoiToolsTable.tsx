import React from "react";
import styles from "./PoiToolsTable.module.scss";
import { SYSTEM_ID } from "../../../rules/constants";
import { escapeHtml } from "../../../integrations/foundry-helpers";
import { renderCardHeader, wrapChatCard } from "../../../automation/chat-cards";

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
  documentName?: string;
  name?: string;
  img?: string;
  playing?: boolean;
  sheet?: { render?: (force: boolean) => void };
  parent?: {
    playSound?: (sound: ResolvedDoc) => Promise<unknown>;
    stopSound?: (sound: ResolvedDoc) => Promise<unknown>;
  };
}

function renderToolRichText(text: string): React.ReactNode {
  if (!text) return null;
  const lines = text.split("\n");
  return lines.map((line, lineIdx) => {
    const badgeParts = line.split(/\[\[(.*?)\]\]/g);
    const renderedLine = badgeParts.map((part, bIdx) => {
      if (bIdx % 2 === 1) {
        return (
          <span key={`badge-${bIdx}`} className={styles.calloutPill}>
            {part}
          </span>
        );
      }
      const boldParts = part.split(/\*\*(.*?)\*\*/g);
      return boldParts.map((seg, sIdx) =>
        sIdx % 2 === 1 ? (
          <strong key={`bold-${bIdx}-${sIdx}`}>{seg}</strong>
        ) : (
          <span key={`txt-${bIdx}-${sIdx}`}>{seg}</span>
        )
      );
    });
    return (
      <React.Fragment key={lineIdx}>
        {renderedLine}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

function formatToolHtmlForChat(text: string): string {
  const escaped = escapeHtml(text || "");
  return escaped
    .replace(/\[\[(.*?)\]\]/g, '<span class="op2-status-tag">$1</span>')
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br/>");
}

function isAudioReveal(tool: PoiToolEntry): boolean {
  const lbl = `${tool.revealLabel} ${tool.revealUuid}`.toLowerCase();
  return (
    lbl.includes("playlistsound") ||
    lbl.includes("áudio") ||
    lbl.includes("audio") ||
    lbl.includes(".mp3")
  );
}

interface PoiToolsTableProps {
  pageName: string;
  tools?: PoiToolEntry[];
  isEditable: boolean;
  addTool: () => void;
  updateTool: (index: number, patch: Partial<PoiToolEntry>) => void;
  removeTool: (index: number) => void;
  onDropItemOnTool: (index: number, dataTransfer: DataTransfer) => void;
  onDropRevealOnTool: (index: number, dataTransfer: DataTransfer) => void;
}

export const PoiToolsTable: React.FC<PoiToolsTableProps> = ({
  pageName,
  tools = [],
  isEditable,
  addTool,
  updateTool,
  removeTool,
  onDropItemOnTool,
  onDropRevealOnTool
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

  const sendToolToChat = async (tool: PoiToolEntry) => {
    const title = tool.equipmentName || "Ferramenta";
    const img = tool.img || "icons/svg/item-bag.svg";
    const bodyHtml = formatToolHtmlForChat(tool.result);
    await ChatMessage.create({
      content: wrapChatCard(
        `
          ${renderCardHeader({
            img,
            title,
            subtitle: pageName || "Ponto de Interesse",
            badge: "Ferramenta"
          })}
          <div class="op2-collapse-body" style="padding:6px 8px;">${bodyHtml}</div>
        `,
        "#2b5b84"
      ),
      flags: { [SYSTEM_ID]: { kind: "info" } }
    } as never);
  };

  const openReveal = async (tool: PoiToolEntry) => {
    if (!tool.revealUuid) return;
    try {
      const doc = (await fromUuid(tool.revealUuid)) as ResolvedDoc | null;
      if (!doc) {
        ui.notifications?.warn("Documento ou áudio vinculado não encontrado.");
        return;
      }
      if (doc.documentName === "PlaylistSound" && doc.parent?.playSound) {
        if (doc.playing && doc.parent.stopSound) {
          await doc.parent.stopSound(doc);
        } else {
          await doc.parent.playSound(doc);
        }
        return;
      }
      doc.sheet?.render?.(true);
    } catch (err) {
      console.error("[OP2] Erro ao abrir pista/áudio vinculado ao POI:", err);
      ui.notifications?.warn("Não foi possível abrir ou tocar o conteúdo vinculado.");
    }
  };

  const showRevealToPlayers = async (tool: PoiToolEntry) => {
    if (!tool.revealUuid) return;
    try {
      const doc = (await fromUuid(tool.revealUuid)) as ResolvedDoc | null;
      if (!doc) {
        ui.notifications?.warn("Handout vinculado não encontrado.");
        return;
      }
      const journalClass = (
        globalThis as unknown as {
          Journal?: { show?: (target: ResolvedDoc) => Promise<void> | void };
        }
      ).Journal;
      if (journalClass?.show) {
        await journalClass.show(doc);
        ui.notifications?.info(`Exibindo "${doc.name ?? tool.revealLabel}" para os jogadores.`);
        return;
      }
      doc.sheet?.render?.(true);
    } catch (err) {
      console.error("[OP2] Erro ao mostrar handout aos jogadores:", err);
      ui.notifications?.warn("Não foi possível mostrar o handout aos jogadores.");
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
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
          {tools.map((tool, idx) => {
            const audioMode = isAudioReveal(tool);
            return (
              <tr
                key={idx}
                className={idx % 2 === 0 ? styles.rowEven : styles.rowOdd}
                onDragOver={isEditable ? handleDragOver : undefined}
                onDrop={
                  isEditable
                    ? (e) => {
                        e.preventDefault();
                        const raw = e.dataTransfer.getData("text/plain");
                        if (!raw) return;
                        try {
                          const parsed = JSON.parse(raw) as { type?: string };
                          if (parsed.type === "Item") {
                            onDropItemOnTool(idx, e.dataTransfer);
                          } else {
                            onDropRevealOnTool(idx, e.dataTransfer);
                          }
                        } catch {
                          // ignore malformed drag payload
                        }
                      }
                    : undefined
                }
              >
                <td className={`${styles.toolCol} ${isEditable ? styles.toolColEdit : ""}`}>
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
                      {tool.itemUuid && (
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
                      )}
                      {!tool.itemUuid && (
                        <span className={styles.dropHint}>
                          Arraste um Item ou Handout/Áudio aqui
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
                        placeholder="Descreva o resultado do uso. Use **negrito** e [[destaque/handout]]."
                      />
                      <div className={styles.revealEditRow}>
                        <input
                          type="text"
                          defaultValue={tool.revealLabel || ""}
                          onBlur={(e) => updateTool(idx, { revealLabel: e.target.value })}
                          placeholder="Rótulo do Handout/Áudio (opcional)"
                        />
                        {tool.revealUuid && (
                          <span className={styles.linkBadge}>
                            <i
                              className={`fas ${audioMode ? "fa-volume-up" : "fa-file-alt"}`}
                              aria-hidden="true"
                            ></i>{" "}
                            Vinculado
                            <button
                              type="button"
                              className={styles.clearLinkBtn}
                              onClick={() =>
                                updateTool(idx, { revealUuid: "", revealLabel: "" })
                              }
                              title="Remover vínculo"
                            >
                              <i className="fas fa-times" aria-hidden="true"></i>
                            </button>
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className={styles.resultReadBox}>
                      <div className={styles.resultText}>
                        {renderToolRichText(tool.result)}
                      </div>
                      <div className={styles.toolActions}>
                        <button
                          type="button"
                          className={styles.actionBtn}
                          onClick={() => void sendToolToChat(tool)}
                          title="Enviar este resultado ao chat"
                        >
                          <i className="fas fa-comment-dots" aria-hidden="true"></i> Enviar ao Chat
                        </button>
                        {tool.revealUuid && audioMode && (
                          <button
                            type="button"
                            className={`${styles.actionBtn} ${styles.actionBtnAudio}`}
                            onClick={() => void openReveal(tool)}
                            title={`Tocar/Parar ${tool.revealLabel || "áudio"}`}
                          >
                            <i className="fas fa-volume-up" aria-hidden="true"></i>{" "}
                            {tool.revealLabel || "Tocar Áudio"}
                          </button>
                        )}
                        {tool.revealUuid && !audioMode && (
                          <>
                            <button
                              type="button"
                              className={styles.actionBtn}
                              onClick={() => void openReveal(tool)}
                              title={`Abrir ${tool.revealLabel || "handout"}`}
                            >
                              <i className="fas fa-book-open" aria-hidden="true"></i> Abrir
                            </button>
                            <button
                              type="button"
                              className={`${styles.actionBtn} ${styles.actionBtnShow}`}
                              onClick={() => void showRevealToPlayers(tool)}
                              title={`Mostrar ${tool.revealLabel || "handout"} aos jogadores`}
                            >
                              <i className="fas fa-eye" aria-hidden="true"></i> Mostrar
                            </button>
                          </>
                        )}
                      </div>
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
            );
          })}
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
