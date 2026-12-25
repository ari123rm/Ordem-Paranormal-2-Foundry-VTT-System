import React from "react";
import styles from "./HeaderSection.module.scss";
import { PATAMAR_LABELS, SYSTEM_ID, type Patamar } from "../../../rules/constants";
import { removeAllPerfilItems } from "../../../automation/profile-service";
import { type CharacterSystemData, type Op2ActorLike } from "../../../types/models";

interface HeaderSectionProps {
  actor: Op2ActorLike;
  system: CharacterSystemData;
  updateField: (path: string, value: unknown) => Promise<unknown>;
  isEditMode: boolean;
  onToggleEditMode: () => void;
}

export const HeaderSection: React.FC<HeaderSectionProps> = ({
  actor,
  system,
  updateField,
  isEditMode,
  onToggleEditMode
}) => {
  const perfilItem = actor.items.find((i) => i.type === "perfil");
  const vocacaoItem = actor.items.find((i) => i.type === "vocacao");
  const patamarKey = (actor.op2Derived?.patamarEfetivo ?? "iniciante") as Patamar;

  const openPerfilCompendium = () => {
    const pack = game.packs?.get(`${SYSTEM_ID}.perfis`);
    if (pack) {
      void pack.render(true);
    } else {
      ui.notifications?.warn(`Compêndio de perfis (${SYSTEM_ID}.perfis) não encontrado.`);
    }
  };

  const handleRemovePerfil = () => {
    void removeAllPerfilItems(actor);
  };

  const perfilDisplay = perfilItem ? perfilItem.name : system.perfil || "";
  const vocacaoDisplay = vocacaoItem ? vocacaoItem.name : system.vocacao || system.ocupacao || "";

  return (
    <header className={styles.headerTop}>
      <div className={styles.identity}>
        {isEditMode ? (
          <input
            className={styles.charName}
            type="text"
            value={actor.name ?? ""}
            onChange={(e) => void actor.update({ name: e.target.value })}
            placeholder="NOME DO AGENTE"
            aria-label="Nome do personagem"
          />
        ) : (
          <h1 className={styles.charNameRead}>{actor.name || "Sem nome"}</h1>
        )}
        {isEditMode && !perfilItem && (
          <input
            type="color"
            className={styles.colorPicker}
            value={system.themeColor}
            onChange={(e) => void updateField("themeColor", e.target.value)}
            title="Cor do Tema"
            aria-label="Cor do tema"
          />
        )}
        <span className={styles.patamarBadge} title="Patamar atual">
          {PATAMAR_LABELS[patamarKey] ?? patamarKey}
        </span>
      </div>

      <div className={styles.metaStrip}>
        <div className={styles.metaField}>
          <span className={styles.metaLabel}>Perfil</span>
          {isEditMode ? (
            <div className={styles.perfilGroup}>
              <button
                type="button"
                className={`${styles.perfilBtn} ${perfilDisplay ? styles.hasPerfil : ""}`}
                onClick={openPerfilCompendium}
                title={
                  perfilDisplay
                    ? "Clique para abrir o compêndio e trocar o Perfil"
                    : "Clique para selecionar um Perfil"
                }
              >
                <span className={styles.perfilText}>
                  {perfilDisplay || "Selecionar"}
                </span>
              </button>
              {perfilDisplay && (
                <button
                  type="button"
                  className={styles.removePerfilBtn}
                  onClick={handleRemovePerfil}
                  title="Remover Perfil"
                  aria-label="Remover perfil"
                >
                  <i className="fas fa-times" aria-hidden="true"></i>
                </button>
              )}
            </div>
          ) : (
            <span className={styles.metaRead}>{perfilDisplay || "—"}</span>
          )}
        </div>

        <label className={styles.metaField}>
          <span className={styles.metaLabel}>Vocação</span>
          {isEditMode ? (
            <input
              className={styles.metaInput}
              type="text"
              value={vocacaoDisplay}
              readOnly={Boolean(vocacaoItem)}
              onChange={(e) => {
                if (!vocacaoItem) void updateField("vocacao", e.target.value);
              }}
              placeholder="—"
              title={vocacaoItem ? "Definida pelo item de Vocação" : "Vocação"}
            />
          ) : (
            <span className={styles.metaRead}>{vocacaoDisplay || "—"}</span>
          )}
        </label>

        <label className={styles.metaField}>
          <span className={styles.metaLabel}>NEX</span>
          {isEditMode ? (
            <div className={styles.nexWrap}>
              <input
                className={styles.numInput}
                type="number"
                min={0}
                max={100}
                step={5}
                value={system.nex ?? 5}
                onChange={(e) => void updateField("nex", Number(e.target.value))}
                title="Nível de Exposição Paranormal (NEX%)"
              />
              <span className={styles.nexSuffix}>%</span>
            </div>
          ) : (
            <span className={styles.metaRead}>{system.nex ?? 5}%</span>
          )}
        </label>

        <label className={styles.metaField}>
          <span className={styles.metaLabel}>NV</span>
          {isEditMode ? (
            <input
              className={styles.levelInput}
              type="number"
              min={1}
              max={10}
              value={system.nivel}
              onChange={(e) =>
                void updateField("nivel", Math.max(1, Math.min(10, Number(e.target.value))))
              }
              title="Nível (1–10)"
            />
          ) : (
            <span className={styles.levelRead}>{system.nivel}</span>
          )}
        </label>

        {actor.isOwner && (
          <button
            type="button"
            className={`${styles.modeToggle} ${isEditMode ? styles.isEditing : ""}`}
            onClick={onToggleEditMode}
            aria-pressed={isEditMode}
            title={
              isEditMode
                ? "Voltar ao Modo de Uso (clicar para rolar/usar)"
                : "Ativar Modo Edição (alterar nome, atributos, perícias e máximos)"
            }
          >
            <i className={`fas ${isEditMode ? "fa-pen" : "fa-lock"}`} aria-hidden="true"></i>
            <span>{isEditMode ? "Edição" : "Uso"}</span>
          </button>
        )}
      </div>
    </header>
  );
};
