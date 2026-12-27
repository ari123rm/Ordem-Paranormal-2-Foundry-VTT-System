import React from "react";
import styles from "./DefensesCard.module.scss";
import {
  DAMAGE_TYPES,
  DAMAGE_TYPE_LABELS,
  ELEMENTS,
  ELEMENT_LABELS,
  type DamageType,
  type ElementType
} from "../../../rules/constants";
import type { RdConfig } from "../../../types/models";

interface DefensesCardProps {
  rd: RdConfig;
  isEditMode: boolean;
  compactEmpty?: boolean;
  onUpdateRd: (patch: Partial<RdConfig>) => void | Promise<void>;
}

const PARANORMAL_ELEMENTS: readonly ElementType[] = ELEMENTS.filter((e) => e !== "mundano");

export const DefensesCard: React.FC<DefensesCardProps> = ({
  rd,
  isEditMode,
  compactEmpty = false,
  onUpdateRd
}) => {
  const rdGeral = rd?.geral ?? 0;
  const imuneArmasDeFogo = Boolean(rd?.imuneArmasDeFogo);
  const imuneTipos = rd?.imunidadesTipos ?? [];
  const imuneElementos = rd?.imunidadesElementos ?? [];
  const resTipos = rd?.resistenciasTipos ?? [];
  const resElementos = rd?.resistenciasElementos ?? [];
  const excTipos = rd?.excecaoTipos ?? [];
  const excElementos = rd?.excecaoElementos ?? [];

  const hasImmunities = imuneArmasDeFogo || imuneTipos.length > 0 || imuneElementos.length > 0;
  const hasResistances = resTipos.length > 0 || resElementos.length > 0;
  const hasExceptions = excTipos.length > 0 || excElementos.length > 0;
  const hasAnyDefense = rdGeral > 0 || hasImmunities || hasResistances || hasExceptions;

  const toggleImmunityTipo = (dt: DamageType) => {
    const adding = !imuneTipos.includes(dt);
    const nextIm = adding ? [...imuneTipos, dt] : imuneTipos.filter((x) => x !== dt);
    const nextRes = adding ? resTipos.filter((x) => x !== dt) : resTipos;
    void onUpdateRd({ imunidadesTipos: nextIm, resistenciasTipos: nextRes });
  };

  const toggleImmunityElem = (el: ElementType) => {
    const adding = !imuneElementos.includes(el);
    const nextIm = adding ? [...imuneElementos, el] : imuneElementos.filter((x) => x !== el);
    const nextRes = adding ? resElementos.filter((x) => x !== el) : resElementos;
    void onUpdateRd({ imunidadesElementos: nextIm, resistenciasElementos: nextRes });
  };

  const toggleResistanceTipo = (dt: DamageType) => {
    const adding = !resTipos.includes(dt);
    const nextRes = adding ? [...resTipos, dt] : resTipos.filter((x) => x !== dt);
    const nextIm = adding ? imuneTipos.filter((x) => x !== dt) : imuneTipos;
    void onUpdateRd({ resistenciasTipos: nextRes, imunidadesTipos: nextIm });
  };

  const toggleResistanceElem = (el: ElementType) => {
    const adding = !resElementos.includes(el);
    const nextRes = adding ? [...resElementos, el] : resElementos.filter((x) => x !== el);
    const nextIm = adding ? imuneElementos.filter((x) => x !== el) : imuneElementos;
    void onUpdateRd({ resistenciasElementos: nextRes, imunidadesElementos: nextIm });
  };

  const toggleException = (listKey: "excecaoTipos" | "excecaoElementos", val: string) => {
    if (listKey === "excecaoTipos") {
      const dt = val as DamageType;
      const next = excTipos.includes(dt) ? excTipos.filter((x) => x !== dt) : [...excTipos, dt];
      void onUpdateRd({ excecaoTipos: next });
    } else {
      const el = val as ElementType;
      const next = excElementos.includes(el)
        ? excElementos.filter((x) => x !== el)
        : [...excElementos, el];
      void onUpdateRd({ excecaoElementos: next });
    }
  };

  return (
    <section className={styles.defensesCard} aria-label="Defesas, Resistências e Imunidades">
      <div className={styles.header}>
        <h3 className={styles.title}>
          <i className="fas fa-shield-alt" aria-hidden="true"></i>
          Defesas — RD, Resistências &amp; Imunidades
        </h3>
        {!isEditMode && !compactEmpty && (
          <span className={styles.rdPill}>
            RD Geral: <strong>{rdGeral}</strong>
          </span>
        )}
      </div>

      {!isEditMode ? (
        compactEmpty && !hasAnyDefense ? (
          <p className={styles.emptyMsg}>
            Sem resistências ou imunidades (clique em Editar para configurar).
          </p>
        ) : (
          <div className={styles.readGroups}>
            {(compactEmpty && (rdGeral > 0 || hasExceptions)) || (!compactEmpty && hasExceptions) ? (
              <div className={styles.defenseGroup}>
                <span className={styles.groupLabel}>RD</span>
                <div className={styles.badgeRow}>
                  {compactEmpty && (
                    <span className={styles.rdPill}>
                      RD Geral: <strong>{rdGeral}</strong>
                    </span>
                  )}
                  {excTipos.map((dt) => (
                    <span key={`exc-t-${dt}`} className={styles.excBadge} title="Este tipo ignora a RD">
                      <i className="fas fa-exclamation-triangle" aria-hidden="true"></i>
                      RD ignorada: {DAMAGE_TYPE_LABELS[dt] ?? dt}
                    </span>
                  ))}
                  {excElementos.map((el) => (
                    <span key={`exc-e-${el}`} className={styles.excBadge} title="Este elemento ignora a RD">
                      <i className="fas fa-exclamation-triangle" aria-hidden="true"></i>
                      RD ignorada: {ELEMENT_LABELS[el] ?? el}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {hasImmunities && (
              <div className={styles.defenseGroup}>
                <span className={`${styles.groupLabel} ${styles.lblImmunity}`}>
                  <i className="fas fa-ban" aria-hidden="true"></i> Imunidades (0×)
                </span>
                <div className={styles.badgeRow}>
                  {imuneArmasDeFogo && (
                    <span className={styles.immunityBadge} title="Anula dano de armas de fogo (exceto perda direta)">
                      <i className="fas fa-crosshairs" aria-hidden="true"></i>
                      Armas de Fogo
                    </span>
                  )}
                  {imuneTipos.map((dt) => (
                    <span
                      key={`im-t-${dt}`}
                      className={styles.immunityBadge}
                      title="Anula totalmente o dano deste tipo (exceto perda direta)"
                    >
                      {DAMAGE_TYPE_LABELS[dt] ?? dt}
                    </span>
                  ))}
                  {imuneElementos.map((el) => (
                    <span
                      key={`im-e-${el}`}
                      className={styles.immunityBadge}
                      title="Anula totalmente o dano deste elemento (exceto perda direta)"
                    >
                      {ELEMENT_LABELS[el] ?? el}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {hasResistances && (
              <div className={styles.defenseGroup}>
                <span className={`${styles.groupLabel} ${styles.lblResistance}`}>
                  <i className="fas fa-shield-halved" aria-hidden="true"></i> Resistências (½×)
                </span>
                <div className={styles.badgeRow}>
                  {resTipos.map((dt) => (
                    <span
                      key={`res-t-${dt}`}
                      className={styles.resistanceBadge}
                      title="Corta o dano pela metade, arredondado para baixo (exceto perda direta)"
                    >
                      {DAMAGE_TYPE_LABELS[dt] ?? dt}
                    </span>
                  ))}
                  {resElementos.map((el) => (
                    <span
                      key={`res-e-${el}`}
                      className={styles.resistanceBadge}
                      title="Corta o dano pela metade, arredondado para baixo (exceto perda direta)"
                    >
                      {ELEMENT_LABELS[el] ?? el}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {!hasImmunities && !hasResistances && !hasExceptions && !compactEmpty && (
              <p className={styles.emptyMsg}>Nenhuma imunidade, resistência ou exceção de RD.</p>
            )}
          </div>
        )
      ) : (
        <div className={styles.editBody}>
          <div className={styles.topControls}>
            <label className={styles.inlineLbl}>
              RD Geral:
              <input
                type="number"
                min={0}
                className={styles.rdInput}
                value={rdGeral}
                onChange={(e) =>
                  void onUpdateRd({ geral: Math.max(0, Math.floor(Number(e.target.value) || 0)) })
                }
              />
            </label>
            <button
              type="button"
              className={`${styles.toggleChip} ${styles.chipImmunity} ${imuneArmasDeFogo ? styles.isSelected : ""}`}
              onClick={() => void onUpdateRd({ imuneArmasDeFogo: !imuneArmasDeFogo })}
              aria-pressed={imuneArmasDeFogo}
              title="Anula dano causado por armas de fogo (exceto perda direta)"
            >
              <i className="fas fa-crosshairs" aria-hidden="true"></i>
              Imune a Armas de Fogo
            </button>
          </div>

          <div className={`${styles.editSection} ${styles.secImmunity}`}>
            <div className={styles.editSectionHeader}>
              <strong>
                <i className="fas fa-ban" aria-hidden="true"></i> Imunidades (Anula dano · 0×)
              </strong>
              <span>Exceto perda direta</span>
            </div>
            <div className={styles.chipRow}>
              {DAMAGE_TYPES.map((dt) => {
                const sel = imuneTipos.includes(dt);
                return (
                  <button
                    key={`im-t-${dt}`}
                    type="button"
                    className={`${styles.toggleChip} ${styles.chipImmunity} ${sel ? styles.isSelected : ""}`}
                    onClick={() => toggleImmunityTipo(dt)}
                    aria-pressed={sel}
                  >
                    {DAMAGE_TYPE_LABELS[dt]}
                  </button>
                );
              })}
            </div>
            <div className={styles.chipRow}>
              {PARANORMAL_ELEMENTS.map((el) => {
                const sel = imuneElementos.includes(el);
                return (
                  <button
                    key={`im-e-${el}`}
                    type="button"
                    className={`${styles.toggleChip} ${styles.chipImmunity} ${sel ? styles.isSelected : ""}`}
                    onClick={() => toggleImmunityElem(el)}
                    aria-pressed={sel}
                  >
                    {ELEMENT_LABELS[el]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={`${styles.editSection} ${styles.secResistance}`}>
            <div className={styles.editSectionHeader}>
              <strong>
                <i className="fas fa-shield-halved" aria-hidden="true"></i> Resistências (Metade do dano · ½×)
              </strong>
              <span>Arredondado para baixo</span>
            </div>
            <div className={styles.chipRow}>
              {DAMAGE_TYPES.map((dt) => {
                const sel = resTipos.includes(dt);
                return (
                  <button
                    key={`res-t-${dt}`}
                    type="button"
                    className={`${styles.toggleChip} ${styles.chipResistance} ${sel ? styles.isSelected : ""}`}
                    onClick={() => toggleResistanceTipo(dt)}
                    aria-pressed={sel}
                  >
                    {DAMAGE_TYPE_LABELS[dt]}
                  </button>
                );
              })}
            </div>
            <div className={styles.chipRow}>
              {PARANORMAL_ELEMENTS.map((el) => {
                const sel = resElementos.includes(el);
                return (
                  <button
                    key={`res-e-${el}`}
                    type="button"
                    className={`${styles.toggleChip} ${styles.chipResistance} ${sel ? styles.isSelected : ""}`}
                    onClick={() => toggleResistanceElem(el)}
                    aria-pressed={sel}
                  >
                    {ELEMENT_LABELS[el]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={`${styles.editSection} ${styles.secException}`}>
            <div className={styles.editSectionHeader}>
              <strong>
                <i className="fas fa-exclamation-triangle" aria-hidden="true"></i> Exceções de RD (Ignoram RD)
              </strong>
              <span>Dano atravessa a RD geral</span>
            </div>
            <div className={styles.chipRow}>
              {DAMAGE_TYPES.map((dt) => {
                const sel = excTipos.includes(dt);
                return (
                  <button
                    key={`exc-t-${dt}`}
                    type="button"
                    className={`${styles.toggleChip} ${styles.chipException} ${sel ? styles.isSelected : ""}`}
                    onClick={() => toggleException("excecaoTipos", dt)}
                    aria-pressed={sel}
                  >
                    {DAMAGE_TYPE_LABELS[dt]}
                  </button>
                );
              })}
            </div>
            <div className={styles.chipRow}>
              {PARANORMAL_ELEMENTS.map((el) => {
                const sel = excElementos.includes(el);
                return (
                  <button
                    key={`exc-e-${el}`}
                    type="button"
                    className={`${styles.toggleChip} ${styles.chipException} ${sel ? styles.isSelected : ""}`}
                    onClick={() => toggleException("excecaoElementos", el)}
                    aria-pressed={sel}
                  >
                    {ELEMENT_LABELS[el]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
