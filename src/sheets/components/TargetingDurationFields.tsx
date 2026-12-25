import React from "react";
import styles from "./ItemSheetApp.module.scss";
import {
  ALCANCES,
  ALCANCE_INFO,
  ALVO_TIPOS,
  ALVO_TIPO_LABELS,
  AREA_SHAPES,
  AREA_SHAPE_INFO,
  DURACAO_TIPOS,
  DURACAO_TIPO_LABELS,
  normalizeAlcanceKey,
  normalizeDuracaoTipo,
  type AlcanceKey,
  type AlvoTipo,
  type AreaShape,
  type DuracaoTipo
} from "../../rules/constants";

export interface TargetingDurationValues {
  alcance: string;
  alvoTipo: string;
  alvoTexto: string;
  areaShape: string;
  areaSize: number;
  areaWidth: number;
  areaAngle: number;
  criacaoActorUuid: string;
  criacaoActorName: string;
  criacaoActorImg: string;
  duracaoTipo: string;
  duracaoValor: number;
  sustentadoCustoValor: number;
  sustentadoCustoTipo: string;
}

interface TargetingDurationFieldsProps {
  values: TargetingDurationValues;
  onChange: (patch: Partial<TargetingDurationValues>) => void;
  canEdit: boolean;
  hideAlcance?: boolean;
}

export const TargetingDurationFields: React.FC<TargetingDurationFieldsProps> = ({
  values,
  onChange,
  canEdit,
  hideAlcance = false
}) => {
  const alcanceKey: AlcanceKey = normalizeAlcanceKey(values.alcance);
  const alvoTipo: AlvoTipo = ALVO_TIPOS.includes(values.alvoTipo as AlvoTipo)
    ? (values.alvoTipo as AlvoTipo)
    : "alvo";
  const areaShape: AreaShape = AREA_SHAPES.includes(values.areaShape as AreaShape)
    ? (values.areaShape as AreaShape)
    : "circle";
  const duracaoTipo: DuracaoTipo = normalizeDuracaoTipo(values.duracaoTipo);
  const shapeInfo = AREA_SHAPE_INFO[areaShape];

  const handleActorDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!canEdit) return;
    try {
      const raw = e.dataTransfer.getData("text/plain");
      if (!raw) return;
      const data = JSON.parse(raw) as { type?: string; uuid?: string };
      if (data.type !== "Actor" || !data.uuid) {
        ui.notifications?.warn("Arraste uma ficha de Ator (personagem, criatura ou ameaça).");
        return;
      }
      const dropped = (await fromUuid(data.uuid)) as {
        name?: string;
        img?: string;
      } | null;
      if (!dropped) return;
      onChange({
        criacaoActorUuid: data.uuid,
        criacaoActorName: dropped.name ?? "Criatura",
        criacaoActorImg: dropped.img ?? "icons/svg/mystery-man.svg"
      });
    } catch (err) {
      console.error("[OP2] Erro ao soltar ator em Criação:", err);
    }
  };

  const openLinkedActor = async () => {
    if (!values.criacaoActorUuid) return;
    const doc = (await fromUuid(values.criacaoActorUuid)) as {
      sheet?: { render: (force: boolean) => void };
    } | null;
    doc?.sheet?.render(true);
  };

  return (
    <div className={styles.tdStack}>
      <div className={hideAlcance ? styles.grid2 : styles.grid3}>
        {!hideAlcance && (
          <label className={styles.field} title={ALCANCE_INFO[alcanceKey].description}>
            <span>Alcance</span>
            <select
              value={alcanceKey}
              disabled={!canEdit}
              onChange={(e) => onChange({ alcance: e.target.value })}
            >
              {ALCANCES.map((k) => (
                <option key={k} value={k}>
                  {ALCANCE_INFO[k].label}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className={styles.field}>
          <span>Alvo / Tipo</span>
          <select
            value={alvoTipo}
            disabled={!canEdit}
            onChange={(e) => onChange({ alvoTipo: e.target.value })}
          >
            {ALVO_TIPOS.map((k) => (
              <option key={k} value={k}>
                {ALVO_TIPO_LABELS[k]}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.field}>
          <span>Duração</span>
          <select
            value={duracaoTipo}
            disabled={!canEdit}
            onChange={(e) => onChange({ duracaoTipo: e.target.value })}
          >
            {DURACAO_TIPOS.map((k) => (
              <option key={k} value={k}>
                {DURACAO_TIPO_LABELS[k]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* ALVO LIVRE */}
      {alvoTipo === "alvo" && (
        <label className={styles.field}>
          <span>Descrição do Alvo</span>
          <input
            type="text"
            disabled={!canEdit}
            placeholder="ex: 1 ser, até 3 seres, 1 objeto Minúsculo…"
            value={values.alvoTexto || ""}
            onChange={(e) => onChange({ alvoTexto: e.target.value })}
          />
        </label>
      )}

      {/* ÁREA (FOUNDRY MEASUREDTEMPLATE) */}
      {alvoTipo === "area" && (
        <div className={styles.subBox}>
          <div className={styles.subBoxHeader}>
            <span>
              <i className="fas fa-draw-polygon" aria-hidden="true"></i> Configuração de Área (Foundry)
            </span>
            {canEdit && (
              <div className={styles.presetBtns}>
                <button
                  type="button"
                  className={styles.presetBtn}
                  onClick={() => onChange({ areaSize: 20 })}
                  title="Área Pequena: ~20m / 1 zona (p. 55)"
                >
                  Pequena (20m)
                </button>
                <button
                  type="button"
                  className={styles.presetBtn}
                  onClick={() => onChange({ areaSize: 100 })}
                  title="Área Grande: ~100m / toda a cena (p. 55)"
                >
                  Grande (100m)
                </button>
              </div>
            )}
          </div>
          <div className={styles.grid3}>
            <label className={styles.field}>
              <span>Formato</span>
              <select
                value={areaShape}
                disabled={!canEdit}
                onChange={(e) => {
                  const next = e.target.value as AreaShape;
                  onChange({
                    areaShape: next,
                    areaSize: AREA_SHAPE_INFO[next]?.defaultSize ?? values.areaSize
                  });
                }}
              >
                {AREA_SHAPES.map((sh) => (
                  <option key={sh} value={sh}>
                    {AREA_SHAPE_INFO[sh].label}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span>Tamanho (m)</span>
              <input
                type="number"
                min={1}
                step={0.5}
                disabled={!canEdit}
                value={values.areaSize || 6}
                onChange={(e) => onChange({ areaSize: Number(e.target.value) })}
              />
            </label>
            {shapeInfo.hasWidth && (
              <label className={styles.field}>
                <span>Largura (m)</span>
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  disabled={!canEdit}
                  value={values.areaWidth || 1.5}
                  onChange={(e) => onChange({ areaWidth: Number(e.target.value) })}
                />
              </label>
            )}
            {shapeInfo.hasAngle && (
              <label className={styles.field}>
                <span>Ângulo (°)</span>
                <input
                  type="number"
                  min={1}
                  max={360}
                  disabled={!canEdit}
                  value={values.areaAngle || 53.13}
                  onChange={(e) => onChange({ areaAngle: Number(e.target.value) })}
                />
              </label>
            )}
          </div>
        </div>
      )}

      {/* CRIAÇÃO / INVOCAÇÃO (ACTOR DROP SLOT) */}
      {alvoTipo === "criacao" && (
        <div
          className={styles.summonDropZone}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => void handleActorDrop(e)}
        >
          {values.criacaoActorUuid ? (
            <div className={styles.summonLinkedRow}>
              <img
                src={values.criacaoActorImg || "icons/svg/mystery-man.svg"}
                alt=""
                className={styles.summonThumb}
              />
              <div className={styles.summonMeta}>
                <strong>{values.criacaoActorName || "Ficha Vinculada"}</strong>
                <span>Pronto para invocar no mapa</span>
              </div>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => void openLinkedActor()}
                title="Abrir ficha invocada"
                aria-label="Abrir ficha invocada"
              >
                <i className="fas fa-external-link-alt" aria-hidden="true"></i>
              </button>
              {canEdit && (
                <button
                  type="button"
                  className={styles.iconBtnDanger}
                  onClick={() =>
                    onChange({
                      criacaoActorUuid: "",
                      criacaoActorName: "",
                      criacaoActorImg: ""
                    })
                  }
                  title="Remover ficha vinculada"
                  aria-label="Remover ficha vinculada"
                >
                  <i className="fas fa-times" aria-hidden="true"></i>
                </button>
              )}
            </div>
          ) : (
            <div className={styles.summonPlaceholder}>
              <i className="fas fa-dragon" aria-hidden="true"></i>
              <span>Arraste uma ficha de Ator (criatura, aliado ou objeto) para cá</span>
            </div>
          )}
        </div>
      )}

      {/* RODADAS */}
      {duracaoTipo === "rodadas" && (
        <div className={styles.subBox}>
          <div className={styles.grid2}>
            <label className={styles.field}>
              <span>Número de Rodadas</span>
              <input
                type="number"
                min={1}
                disabled={!canEdit}
                value={values.duracaoValor || 1}
                onChange={(e) => onChange({ duracaoValor: Number(e.target.value) })}
              />
            </label>
            <div className={styles.ruleHint}>
              Efeitos aplicados expiram automaticamente ao atingir a rodada final.
            </div>
          </div>
        </div>
      )}

      {/* SUSTENTADO */}
      {duracaoTipo === "sustentado" && (
        <div className={styles.subBox}>
          <div className={styles.grid3}>
            <label className={styles.field}>
              <span>Custo / Rodada</span>
              <input
                type="number"
                min={1}
                disabled={!canEdit}
                value={values.sustentadoCustoValor || 1}
                onChange={(e) => onChange({ sustentadoCustoValor: Number(e.target.value) })}
              />
            </label>
            <label className={styles.field}>
              <span>Recurso</span>
              <select
                value={values.sustentadoCustoTipo || "PD"}
                disabled={!canEdit}
                onChange={(e) => onChange({ sustentadoCustoTipo: e.target.value })}
              >
                <option value="PD">PD</option>
                <option value="PV">PV</option>
              </select>
            </label>
            <div className={styles.ruleHint}>
              Aplica <strong>Sustentando</strong> (máx. 1 por vez). Custa ação livre no início da rodada; acaba ao morrer.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
