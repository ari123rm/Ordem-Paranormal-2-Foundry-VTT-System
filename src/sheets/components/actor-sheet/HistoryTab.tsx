import React, { useRef, useEffect } from "react";
import styles from "./HistoryTab.module.scss";
import { getActorSystem, type Op2ActorLike, type RelationData } from "../../../types/models";

interface HistoryTabProps {
  actor: Op2ActorLike;
  updateField: (path: string, value: unknown) => Promise<unknown>;
  isEditMode?: boolean;
}

interface ProseMirrorEl extends HTMLElement {
  document: unknown;
  collaborate: boolean;
  value: string;
}

export const HistoryTab: React.FC<HistoryTabProps> = ({
  actor,
  updateField,
  isEditMode = true
}) => {
  const actorSys = getActorSystem(actor);
  const editorRef = useRef<HTMLElement>(null);
  const initialHistory = useRef(actorSys.history || "");
  const relacoes: RelationData[] = actorSys.relacoes ?? [];

  useEffect(() => {
    const proseElement = editorRef.current as ProseMirrorEl | null;
    if (!proseElement) return;

    proseElement.document = actor;
    proseElement.collaborate = false;
    proseElement.value = initialHistory.current;

    const handleChange = (e: Event) => {
      const target = e.target as { value?: string };
      if (target.value !== undefined) {
        void updateField("history", target.value);
      }
    };

    proseElement.addEventListener("change", handleChange);
    return () => proseElement.removeEventListener("change", handleChange);
  }, [actor]);

  const addRelation = () => {
    void updateField("relacoes", [...relacoes, { name: "", score: 1, notes: "" }]);
  };

  const updateRelation = (idx: number, key: keyof RelationData, value: string | number) => {
    const next = relacoes.map((r, i) => (i === idx ? { ...r, [key]: value } : r));
    void updateField("relacoes", next);
  };

  const removeRelation = (idx: number) => {
    void updateField(
      "relacoes",
      relacoes.filter((_, i) => i !== idx)
    );
  };

  return (
    <div className={styles.historyLayout}>
      {/* COLUNA ESQUERDA: HISTÓRICO */}
      <section className={styles.card} aria-label="Histórico">
        <h3 className={styles.cardTitle}>
          <i className="fas fa-scroll" aria-hidden="true"></i> Histórico
        </h3>
        <div className={styles.editorWrapper}>
          {React.createElement("prose-mirror", {
            ref: editorRef,
            name: "system.history",
            toggled: true,
            className: styles.proseEditor
          })}
        </div>
      </section>

      {/* COLUNA DIREITA: PECADO E RELAÇÕES */}
      <div className={styles.sideColumn}>
        <section className={styles.card} aria-label="Pecado">
          <h3 className={styles.cardTitle}>
            <i className="fas fa-exclamation-circle" aria-hidden="true"></i> Pecado
          </h3>
          <textarea
            className={styles.pecadoInput}
            value={actorSys.pecado ?? ""}
            onChange={(e) => void updateField("pecado", e.target.value)}
            placeholder="Descreva algo pelo qual seu personagem se sente culpado…"
          />
        </section>

        <section className={styles.card} aria-label="Relações">
          <div className={styles.cardHeader}>
            <h3 className={styles.cardTitle}>
              <i className="fas fa-users" aria-hidden="true"></i> Relações
              <span className={styles.countBadge}>{relacoes.length}</span>
            </h3>
            {isEditMode && (
              <button type="button" className={styles.addBtn} onClick={addRelation}>
                <i className="fas fa-plus" aria-hidden="true"></i> Relação
              </button>
            )}
          </div>

          {relacoes.length === 0 ? (
            <p className={styles.emptyState}>
              Nenhuma relação registrada (1–3 pontos; 3 = conhece seu Pecado).
            </p>
          ) : (
            <div className={styles.relationsList}>
              {relacoes.map((rel, idx) => (
                <div key={idx} className={styles.relationRow}>
                  <div className={styles.relationTop}>
                    <input
                      type="text"
                      className={styles.relInput}
                      placeholder="Personagem"
                      aria-label="Nome do personagem relacionado"
                      value={rel.name}
                      onChange={(e) => updateRelation(idx, "name", e.target.value)}
                    />
                    <select
                      className={styles.relScore}
                      value={rel.score}
                      onChange={(e) => updateRelation(idx, "score", Number(e.target.value))}
                      title="Pontos de Relação (3 = conhece seu Pecado)"
                      aria-label="Pontos de relação"
                    >
                      <option value={1}>1 pt</option>
                      <option value={2}>2 pts</option>
                      <option value={3}>3 pts</option>
                    </select>
                    {isEditMode && (
                      <button
                        type="button"
                        className={styles.deleteBtn}
                        onClick={() => removeRelation(idx)}
                        aria-label={`Remover relação ${rel.name || idx + 1}`}
                        title="Remover"
                      >
                        <i className="fas fa-trash" aria-hidden="true"></i>
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    className={styles.relInput}
                    placeholder="Notas sobre o vínculo…"
                    aria-label="Notas da relação"
                    value={rel.notes}
                    onChange={(e) => updateRelation(idx, "notes", e.target.value)}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
