import React, { useRef, useEffect, useState } from "react";
import styles from "./ItemSheetApp.module.scss";
import {
  ACTIVITY_TIPOS,
  ACTIVITY_TIPO_INFO,
  ALCANCES,
  ALCANCE_INFO,
  AREA_SHAPE_INFO,
  ATTRIBUTES,
  ATTRIBUTE_LABELS,
  AUTO_ROLL_TABLES,
  AUTO_ROLL_TABLE_LABELS,
  CONDITIONS_CATALOG,
  CONDITION_MAP,
  DAMAGE_TYPES,
  DAMAGE_TYPE_LABELS,
  ELEMENTS,
  ELEMENT_LABELS,
  SKILLS,
  WEAPON_TRAITS,
  WEAPON_TRAIT_KEYS,
  collectConditionIds,
  formatDuracaoLabel,
  normalizeAlcanceKey,
  normalizeDuracaoTipo,
  type ActivityTipo,
  type AutoRollTableKey,
  type DamageType,
  type WeaponTraitKey
} from "../../rules/constants";
import { getSystemSetting } from "../../settings";
import { openFilePicker } from "../../integrations/foundry-helpers";
import { rollItemActivity } from "../../automation/roll-service";
import { createUpdateData, formatCosts } from "./actor-sheet/utils";
import {
  TargetingDurationFields,
  type TargetingDurationValues
} from "./TargetingDurationFields";
import {
  getItemSystem,
  type ItemActivity,
  type ItemCost,
  type Op2ActorLike,
  type Op2ItemLike,
  type PerfilGrant
} from "../../types/models";

interface ProseMirrorEl extends HTMLElement {
  document: unknown;
  collaborate: boolean;
  value: string;
}

type ItemTab = "descricao" | "detalhes" | "atividades" | "efeitos";

const ITEM_TYPE_LABELS: Record<string, string> = {
  arma: "Arma",
  protecao: "Proteção",
  equipamento: "Equipamento",
  habilidade: "Habilidade",
  perfil: "Perfil",
  vocacao: "Vocação",
  ocupacao: "Ocupação"
};

function makeActivityId(): string {
  return `act_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function createBlankActivity(tipo: ActivityTipo, fallbackAlcance = "curto"): ItemActivity {
  return {
    id: makeActivityId(),
    name: ACTIVITY_TIPO_INFO[tipo].label,
    tipo,
    alcance: normalizeAlcanceKey(fallbackAlcance),
    alvoTipo: tipo === "criacao" ? "criacao" : "alvo",
    alvoTexto: "",
    areaShape: "circle",
    areaSize: 6,
    areaWidth: 1.5,
    areaAngle: 53.13,
    criacaoActorUuid: "",
    criacaoActorName: "",
    criacaoActorImg: "",
    duracaoTipo: "instantaneo",
    duracaoValor: 1,
    sustentadoCustoValor: 1,
    sustentadoCustoTipo: "PD",
    costs: [],
    danoFormula: tipo === "dano" ? "2d6" : "",
    danoTipo: "impacto",
    danoElemento: "mundano",
    isPerda: false,
    curaFormula: tipo === "cura" ? "2d4" : "",
    curaRecurso: "pv",
    testeResistencia: {
      ativo: tipo === "resistencia",
      pericia: "disciplina",
      efeito: "metade",
      dtFixa: 0,
      nexImune: 0
    },
    tabelaRolagem: "",
    atributoChave: "emocao",
    aplicaCondicao: "",
    aplicaCondicoes: [],
    aplicaPavor: false,
    descricao: ""
  };
}

interface ConditionMultiPickerProps {
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  canEdit: boolean;
}

const ConditionMultiPicker: React.FC<ConditionMultiPickerProps> = ({
  selectedIds,
  onChange,
  canEdit
}) => {
  const regularConds = CONDITIONS_CATALOG.filter((c) => !c.isTactical && !c.isImmunity);
  const tacticalConds = CONDITIONS_CATALOG.filter((c) => c.isTactical);
  const immunityConds = CONDITIONS_CATALOG.filter((c) => c.isImmunity);

  const addCond = (id: string) => {
    if (!id || selectedIds.includes(id)) return;
    onChange([...selectedIds, id]);
  };
  const removeCond = (id: string) => {
    onChange(selectedIds.filter((c) => c !== id));
  };

  return (
    <div className={styles.multiCondWrap}>
      {canEdit && (
        <label className={styles.field}>
          <span>Adicionar Condição / Efeito</span>
          <select
            value=""
            onChange={(e) => {
              addCond(e.target.value);
            }}
          >
            <option value="">+ Selecionar condição…</option>
            <optgroup label="Condições">
              {regularConds.map((c) => (
                <option key={c.id} value={c.id} disabled={selectedIds.includes(c.id)}>
                  {c.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Táticas">
              {tacticalConds.map((c) => (
                <option key={c.id} value={c.id} disabled={selectedIds.includes(c.id)}>
                  {c.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Imunidades">
              {immunityConds.map((c) => (
                <option key={c.id} value={c.id} disabled={selectedIds.includes(c.id)}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
      )}
      {selectedIds.length > 0 && (
        <div className={styles.condChipsRow}>
          {selectedIds.map((id) => {
            const def = CONDITION_MAP[id];
            return (
              <span
                key={id}
                className={styles.condChip}
                title={def?.description ?? id}
              >
                {def?.img && <img src={def.img} alt="" />}
                <span>{def?.name ?? id}</span>
                {canEdit && (
                  <button
                    type="button"
                    className={styles.condChipRemove}
                    onClick={() => removeCond(id)}
                    aria-label={`Remover ${def?.name ?? id}`}
                  >
                    <i className="fas fa-times" aria-hidden="true"></i>
                  </button>
                )}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};

export function ItemSheetApp({ item }: { item: Op2ItemLike }) {
  const system = getItemSystem(item);
  const themeMode = getSystemSetting<"dark" | "light">("themeMode", "dark");

  const isHabilidade = item.type === "habilidade";
  const isPerfil = item.type === "perfil";
  const isVocacao = item.type === "vocacao";
  const isArma = item.type === "arma";
  const isProtecao = item.type === "protecao";
  const isEquipamento = item.type === "equipamento";
  const hasEffectsTab = isHabilidade || isArma || isProtecao || isEquipamento;
  const hasActivitiesTab = isHabilidade || isArma || isEquipamento;

  const [activeTab, setActiveTab] = useState<ItemTab>(
    isHabilidade || isPerfil || isVocacao ? "descricao" : "detalhes"
  );
  const [expandedActivityId, setExpandedActivityId] = useState<string | null>(null);

  const updateField = (path: string, value: unknown) =>
    item.update(createUpdateData(path, value) as never);

  const updatePatch = (patch: Record<string, unknown>) =>
    item.update({ system: patch } as never);

  const addCost = () =>
    void updateField("costs", [...(system.costs ?? []), { amount: 1, type: "PD" }]);
  const updateCost = (index: number, key: keyof ItemCost, value: string | number) => {
    const next = (system.costs ?? []).map((c, i) => (i === index ? { ...c, [key]: value } : c));
    void updateField("costs", next);
  };
  const removeCost = (index: number) =>
    void updateField(
      "costs",
      (system.costs ?? []).filter((_, i) => i !== index)
    );

  const toggleTrait = (trait: WeaponTraitKey) => {
    const cur = new Set<WeaponTraitKey>(system.tracos ?? []);
    if (cur.has(trait)) cur.delete(trait);
    else cur.add(trait);
    void updateField("tracos", Array.from(cur));
  };

  // Activities CRUD
  const activities: ItemActivity[] = system.atividades ?? [];
  const addActivity = (tipo: ActivityTipo) => {
    const created = createBlankActivity(tipo, system.alcance);
    void updateField("atividades", [...activities, created]);
    setExpandedActivityId(created.id);
  };
  const updateActivity = (index: number, patch: Partial<ItemActivity>) => {
    const next = activities.map((act, i) => (i === index ? { ...act, ...patch } : act));
    void updateField("atividades", next);
  };
  const removeActivity = (index: number) => {
    const removed = activities[index];
    const next = activities.filter((_, i) => i !== index);
    void updateField("atividades", next);
    if (removed && expandedActivityId === removed.id) setExpandedActivityId(null);
  };
  const addActivityCost = (index: number) => {
    const act = activities[index];
    if (!act) return;
    updateActivity(index, { costs: [...(act.costs ?? []), { amount: 1, type: "PD" }] });
  };
  const updateActivityCost = (
    actIdx: number,
    costIdx: number,
    key: keyof ItemCost,
    val: string | number
  ) => {
    const act = activities[actIdx];
    if (!act) return;
    const nextCosts = (act.costs ?? []).map((c, ci) =>
      ci === costIdx ? { ...c, [key]: val } : c
    );
    updateActivity(actIdx, { costs: nextCosts });
  };
  const removeActivityCost = (actIdx: number, costIdx: number) => {
    const act = activities[actIdx];
    if (!act) return;
    updateActivity(actIdx, {
      costs: (act.costs ?? []).filter((_, ci) => ci !== costIdx)
    });
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    if (!item.isOwner) return;
    try {
      const raw = e.dataTransfer.getData("text/plain");
      if (!raw) return;
      const data = JSON.parse(raw) as { type?: string; uuid?: string };
      if (data.type === "Item" && data.uuid) {
        if ((system.grants ?? []).some((g) => g.uuid === data.uuid)) return;
        const dropped = (await fromUuid(data.uuid)) as { type?: string; name?: string } | null;
        if (dropped && dropped.type === "habilidade") {
          const grants: PerfilGrant[] = [
            ...(system.grants ?? []),
            { level: 1, uuid: data.uuid, name: dropped.name ?? "Habilidade" }
          ];
          await updateField("grants", grants);
        }
      }
    } catch (err) {
      console.error("[OP2] Erro ao soltar item:", err);
    }
  };

  const updateGrantLevel = (index: number, newLevel: number) => {
    const next = (system.grants ?? []).map((g, i) =>
      i === index ? { ...g, level: newLevel } : g
    );
    void updateField("grants", next);
  };

  const removeGrant = (index: number) => {
    void updateField(
      "grants",
      (system.grants ?? []).filter((_, i) => i !== index)
    );
  };

  const itemEffects = Array.from(item.effects?.values?.() ?? []);
  const itemCondIds = collectConditionIds(system.aplicaCondicao, system.aplicaCondicoes);

  const handleCreateEffect = async () => {
    const created = (await item.createEmbeddedDocuments("ActiveEffect", [
      {
        name: `Efeito: ${item.name}`,
        img: item.img || "icons/svg/aura.svg",
        origin: item.uuid,
        disabled: false
      }
    ] as never)) as unknown as Array<{ sheet?: { render: (force: boolean) => void } }>;
    created?.[0]?.sheet?.render(true);
  };

  const deleteEffect = (effectId: string | null) => {
    if (effectId) void item.deleteEmbeddedDocuments("ActiveEffect", [effectId]);
  };

  const editorRef = useRef<HTMLElement>(null);
  const initialDescription = useRef(system.description || "");

  useEffect(() => {
    if (activeTab !== "descricao") return;
    const proseElement = editorRef.current as ProseMirrorEl | null;
    if (!proseElement) return;
    proseElement.document = item;
    proseElement.collaborate = false;
    proseElement.value = system.description ?? initialDescription.current;

    const handleChange = (e: Event) => {
      const target = e.target as { value?: string };
      if (target.value !== undefined) void updateField("description", target.value);
    };
    proseElement.addEventListener("change", handleChange);
    return () => proseElement.removeEventListener("change", handleChange);
  }, [item, activeTab]);

  // Helper values object for item-level Targeting & Duration fields
  const itemTdValues: TargetingDurationValues = {
    alcance: normalizeAlcanceKey(system.alcance),
    alvoTipo: system.alvoTipo || "alvo",
    alvoTexto: system.alvoTexto || system.alvo || "",
    areaShape: system.areaShape || "circle",
    areaSize: system.areaSize || 6,
    areaWidth: system.areaWidth || 1.5,
    areaAngle: system.areaAngle || 53.13,
    criacaoActorUuid: system.criacaoActorUuid || "",
    criacaoActorName: system.criacaoActorName || "",
    criacaoActorImg: system.criacaoActorImg || "",
    duracaoTipo: normalizeDuracaoTipo(system.duracaoTipo || system.duracao),
    duracaoValor: system.duracaoValor || 1,
    sustentadoCustoValor: system.sustentadoCustoValor || 1,
    sustentadoCustoTipo: system.sustentadoCustoTipo || "PD"
  };

  // Quick summary pills shown in header
  const summaryPills: string[] = [];
  if (isArma) {
    summaryPills.push(
      `RA${system.danoMod >= 0 ? `+${system.danoMod}` : system.danoMod} ${DAMAGE_TYPE_LABELS[system.danoTipo as DamageType] ?? system.danoTipo}`
    );
    summaryPills.push(ALCANCE_INFO[normalizeAlcanceKey(system.alcance)].shortLabel);
    summaryPills.push(`${system.espacos} esp.`);
  } else if (isProtecao) {
    if (system.paBonus > 0) summaryPills.push(`+${system.paBonus} PA`);
    if (system.rdBonus > 0) summaryPills.push(`RD ${system.rdBonus}`);
    summaryPills.push(`${system.espacos} esp.`);
  } else if (isEquipamento) {
    summaryPills.push(system.categoria);
    summaryPills.push(`${system.espacos} esp.`);
    summaryPills.push(`Preço ${system.preco}`);
  } else if (isHabilidade) {
    summaryPills.push(system.tipo);
    summaryPills.push(ALCANCE_INFO[normalizeAlcanceKey(system.alcance)].shortLabel);
    const durTipo = normalizeDuracaoTipo(system.duracaoTipo || system.duracao);
    if (durTipo !== "instantaneo") {
      summaryPills.push(
        formatDuracaoLabel(
          durTipo,
          system.duracaoValor,
          system.sustentadoCustoValor,
          system.sustentadoCustoTipo
        )
      );
    }
    const costs = formatCosts(system.costs);
    if (costs) summaryPills.push(costs);
    if (system.testeResistencia?.ativo && (system.testeResistencia.dtFixa ?? 0) > 0) {
      summaryPills.push(`DT ${system.testeResistencia.dtFixa}`);
    }
    if (system.testeResistencia?.ativo && (system.testeResistencia.nexImune ?? 0) > 0) {
      summaryPills.push(`NEX ${system.testeResistencia.nexImune}%+`);
    }
    if (system.tabelaRolagem) {
      summaryPills.push(
        system.tabelaRolagem === "algoz"
          ? "1d10 Algoz"
          : (AUTO_ROLL_TABLE_LABELS[system.tabelaRolagem as AutoRollTableKey] ?? system.tabelaRolagem)
      );
    }
  }

  return (
    <div
      className={`${styles.itemSheet} op2-theme-${themeMode}`}
      style={{ "--theme-color": system.themeColor || "#c52222" } as React.CSSProperties}
    >
      {/* CABEÇALHO LIMPO */}
      <header className={styles.header}>
        <button
          type="button"
          className={styles.imgBtn}
          onClick={() => openFilePicker(item.img, (p) => void item.update({ img: p }))}
          title="Alterar ícone"
          aria-label="Alterar ícone do item"
        >
          <img src={item.img || "icons/svg/item-bag.svg"} alt={item.name ?? ""} />
        </button>
        <div className={styles.headerMeta}>
          <input
            type="text"
            className={styles.nameInput}
            value={item.name ?? ""}
            onChange={(e) => void item.update({ name: e.target.value })}
            placeholder="Nome do item"
            aria-label="Nome do item"
          />
          <div className={styles.headerPills}>
            <span className={styles.typeBadge}>
              {ITEM_TYPE_LABELS[item.type] ?? item.type}
            </span>
            {summaryPills.map((p, i) => (
              <span key={i} className={styles.summaryPill}>
                {p}
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* ABAS (ESTILO D&D 5e) */}
      <nav className={styles.tabs} role="tablist" aria-label="Seções do item">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "descricao"}
          className={`${styles.tabBtn} ${activeTab === "descricao" ? styles.active : ""}`}
          onClick={() => setActiveTab("descricao")}
        >
          <i className="fas fa-align-left" aria-hidden="true"></i> Descrição
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "detalhes"}
          className={`${styles.tabBtn} ${activeTab === "detalhes" ? styles.active : ""}`}
          onClick={() => setActiveTab("detalhes")}
        >
          <i className="fas fa-sliders-h" aria-hidden="true"></i> Detalhes
        </button>
        {hasActivitiesTab && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "atividades"}
            className={`${styles.tabBtn} ${activeTab === "atividades" ? styles.active : ""}`}
            onClick={() => setActiveTab("atividades")}
          >
            <i className="fas fa-bolt" aria-hidden="true"></i> Ativações
            {activities.length > 0 && (
              <span className={styles.tabBadge}>{activities.length}</span>
            )}
          </button>
        )}
        {hasEffectsTab && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "efeitos"}
            className={`${styles.tabBtn} ${activeTab === "efeitos" ? styles.active : ""}`}
            onClick={() => setActiveTab("efeitos")}
          >
            <i className="fas fa-sparkles" aria-hidden="true"></i> Efeitos
            {itemEffects.length + itemCondIds.length > 0 && (
              <span className={styles.tabBadge}>
                {itemEffects.length + itemCondIds.length}
              </span>
            )}
          </button>
        )}
      </nav>

      {/* CORPO */}
      <div className={styles.body}>
        {/* ABA DESCRIÇÃO */}
        {activeTab === "descricao" && (
          <div className={styles.editorContainer}>
            {React.createElement("prose-mirror", {
              ref: editorRef,
              name: "system.description",
              toggled: true,
              className: styles.proseEditor
            })}
          </div>
        )}

        {/* ABA DETALHES */}
        {activeTab === "detalhes" && isArma && (
          <div className={styles.sections}>
            <section className={styles.card}>
              <h4 className={styles.cardTitle}>Combate &amp; Dano</h4>
              <div className={styles.grid2}>
                <label className={styles.field}>
                  <span>Treinamento</span>
                  <select
                    value={system.treinamento}
                    onChange={(e) => void updateField("treinamento", e.target.value)}
                  >
                    <option value="simples">Simples</option>
                    <option value="historicas">Histórica</option>
                    <option value="taticas">Tática</option>
                    <option value="pesadas">Pesada</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Propósito</span>
                  <select
                    value={system.proposito}
                    onChange={(e) => void updateField("proposito", e.target.value)}
                  >
                    <option value="corpo-a-corpo">Corpo a Corpo</option>
                    <option value="distancia">À Distância</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Empunhadura</span>
                  <select
                    value={system.empunhadura}
                    onChange={(e) => void updateField("empunhadura", e.target.value)}
                  >
                    <option value="uma-mao">Uma Mão</option>
                    <option value="duas-maos">Duas Mãos</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Perícia de Ataque</span>
                  <select
                    value={system.pericia || ""}
                    onChange={(e) => void updateField("pericia", e.target.value)}
                    title="Deixe em Padrão para usar Luta (corpo a corpo) ou Pontaria (distância)."
                  >
                    <option value="">Padrão (Luta / Pontaria)</option>
                    {SKILLS.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Alcance</span>
                  <select
                    value={normalizeAlcanceKey(system.alcance)}
                    onChange={(e) => void updateField("alcance", e.target.value)}
                  >
                    {ALCANCES.map((k) => (
                      <option key={k} value={k}>
                        {ALCANCE_INFO[k].label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Dano (RA + mod)</span>
                  <input
                    type="number"
                    value={system.danoMod}
                    onChange={(e) => void updateField("danoMod", Number(e.target.value))}
                  />
                </label>
                <label className={styles.field}>
                  <span>Tipo de Dano</span>
                  <select
                    value={system.danoTipo}
                    onChange={(e) => void updateField("danoTipo", e.target.value)}
                  >
                    {DAMAGE_TYPES.map((dt) => (
                      <option key={dt} value={dt}>
                        {DAMAGE_TYPE_LABELS[dt]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Elemento</span>
                  <select
                    value={system.danoElemento}
                    onChange={(e) => void updateField("danoElemento", e.target.value)}
                  >
                    {ELEMENTS.map((el) => (
                      <option key={el} value={el}>
                        {ELEMENT_LABELS[el]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.checkField}>
                  <input
                    type="checkbox"
                    checked={system.naoLetal}
                    onChange={(e) => void updateField("naoLetal", e.target.checked)}
                  />
                  <span>Dano Não-Letal</span>
                </label>
              </div>
            </section>

            <section className={styles.card}>
              <h4 className={styles.cardTitle}>Alvo, Área &amp; Duração</h4>
              <TargetingDurationFields
                values={itemTdValues}
                canEdit={item.isOwner}
                hideAlcance={true}
                onChange={(patch) => void updatePatch(patch)}
              />
            </section>

            <section className={styles.card}>
              <h4 className={styles.cardTitle}>Munição &amp; Inventário</h4>
              <div className={styles.grid3}>
                <label className={styles.field}>
                  <span>Espaços</span>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={system.espacos}
                    onChange={(e) => void updateField("espacos", Number(e.target.value))}
                  />
                </label>
                <label className={styles.field}>
                  <span>Preço (0–6)</span>
                  <input
                    type="number"
                    min={0}
                    max={6}
                    value={system.preco}
                    onChange={(e) => void updateField("preco", Number(e.target.value))}
                  />
                </label>
                <label className={styles.field}>
                  <span>Quantidade</span>
                  <input
                    type="number"
                    min={0}
                    value={system.quantidade}
                    onChange={(e) => void updateField("quantidade", Number(e.target.value))}
                  />
                </label>
                <label className={styles.field}>
                  <span>Munição Atual</span>
                  <input
                    type="number"
                    min={0}
                    value={system.municao.value}
                    onChange={(e) => void updateField("municao.value", Number(e.target.value))}
                  />
                </label>
                <label className={styles.field}>
                  <span>Munição Máx</span>
                  <input
                    type="number"
                    min={0}
                    value={system.municao.max}
                    onChange={(e) => void updateField("municao.max", Number(e.target.value))}
                  />
                </label>
                <label className={styles.field}>
                  <span>Tipo Munição</span>
                  <input
                    type="text"
                    value={system.municao.tipo}
                    placeholder="ex: balas"
                    onChange={(e) => void updateField("municao.tipo", e.target.value)}
                  />
                </label>
              </div>
            </section>

            <section className={styles.card}>
              <h4 className={styles.cardTitle}>Traços da Arma</h4>
              <div className={styles.traitChips}>
                {WEAPON_TRAIT_KEYS.map((tk) => {
                  const active = (system.tracos ?? []).includes(tk);
                  return (
                    <button
                      key={tk}
                      type="button"
                      className={`${styles.traitChip} ${active ? styles.isActive : ""}`}
                      onClick={() => toggleTrait(tk)}
                      title={WEAPON_TRAITS[tk].description}
                      aria-pressed={active}
                    >
                      {WEAPON_TRAITS[tk].label}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {activeTab === "detalhes" && isProtecao && (
          <div className={styles.sections}>
            <section className={styles.card}>
              <h4 className={styles.cardTitle}>Defesa &amp; Inventário</h4>
              <div className={styles.grid2}>
                <label className={styles.field}>
                  <span>Treinamento</span>
                  <select
                    value={system.treinamento}
                    onChange={(e) => void updateField("treinamento", e.target.value)}
                  >
                    <option value="simples">Simples</option>
                    <option value="historicas">Histórico</option>
                    <option value="taticas">Tático</option>
                    <option value="pesadas">Pesado</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Pontos de Armadura (PA)</span>
                  <input
                    type="number"
                    min={0}
                    value={system.paBonus}
                    onChange={(e) => void updateField("paBonus", Number(e.target.value))}
                  />
                </label>
                <label className={styles.field}>
                  <span>RD Bônus</span>
                  <input
                    type="number"
                    min={0}
                    value={system.rdBonus}
                    onChange={(e) => void updateField("rdBonus", Number(e.target.value))}
                  />
                </label>
                <label className={styles.field}>
                  <span>Espaços</span>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={system.espacos}
                    onChange={(e) => void updateField("espacos", Number(e.target.value))}
                  />
                </label>
                <label className={styles.field}>
                  <span>Preço (0–6)</span>
                  <input
                    type="number"
                    min={0}
                    max={6}
                    value={system.preco}
                    onChange={(e) => void updateField("preco", Number(e.target.value))}
                  />
                </label>
                <label className={styles.field}>
                  <span>Quantidade</span>
                  <input
                    type="number"
                    min={0}
                    value={system.quantidade}
                    onChange={(e) => void updateField("quantidade", Number(e.target.value))}
                  />
                </label>
              </div>
            </section>
          </div>
        )}

        {activeTab === "detalhes" && isEquipamento && (
          <div className={styles.sections}>
            <section className={styles.card}>
              <h4 className={styles.cardTitle}>Classificação &amp; Carga</h4>
              <div className={styles.grid2}>
                <label className={styles.field}>
                  <span>Categoria</span>
                  <select
                    value={system.categoria}
                    onChange={(e) => void updateField("categoria", e.target.value)}
                  >
                    <option value="geral">Geral</option>
                    <option value="medicamento">Medicamento</option>
                    <option value="municao">Munição</option>
                    <option value="ferramenta">Ferramenta</option>
                    <option value="paranormal">Paranormal</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Espaços</span>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={system.espacos}
                    onChange={(e) => void updateField("espacos", Number(e.target.value))}
                  />
                </label>
                <label className={styles.field}>
                  <span>Quantidade</span>
                  <input
                    type="number"
                    min={0}
                    value={system.quantidade}
                    onChange={(e) => void updateField("quantidade", Number(e.target.value))}
                  />
                </label>
                <label className={styles.field}>
                  <span>Preço (0–6)</span>
                  <input
                    type="number"
                    min={0}
                    max={6}
                    value={system.preco}
                    onChange={(e) => void updateField("preco", Number(e.target.value))}
                  />
                </label>
                <label className={styles.field}>
                  <span>Usos Máx (0 = ∞)</span>
                  <input
                    type="number"
                    min={0}
                    value={system.uses.max}
                    onChange={(e) => void updateField("uses.max", Number(e.target.value))}
                  />
                </label>
              </div>
            </section>

            <section className={styles.card}>
              <h4 className={styles.cardTitle}>Alcance, Alvo &amp; Duração</h4>
              <TargetingDurationFields
                values={itemTdValues}
                canEdit={item.isOwner}
                onChange={(patch) => void updatePatch(patch)}
              />
            </section>

            <section className={styles.card}>
              <h4 className={styles.cardTitle}>Efeito Mecânico Padrão</h4>
              <div className={styles.grid2}>
                <label className={styles.field}>
                  <span>Cura (ex: 2d4)</span>
                  <input
                    type="text"
                    value={system.curaFormula}
                    onChange={(e) => void updateField("curaFormula", e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span>Recurso Curado</span>
                  <select
                    value={system.curaRecurso}
                    onChange={(e) => void updateField("curaRecurso", e.target.value)}
                  >
                    <option value="pv">PV</option>
                    <option value="pd">PD</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Dano (ex: 2d6)</span>
                  <input
                    type="text"
                    value={system.danoFormula}
                    onChange={(e) => void updateField("danoFormula", e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span>Tipo de Dano</span>
                  <select
                    value={system.danoTipo}
                    onChange={(e) => void updateField("danoTipo", e.target.value)}
                  >
                    {DAMAGE_TYPES.map((dt) => (
                      <option key={dt} value={dt}>
                        {DAMAGE_TYPE_LABELS[dt]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Elemento</span>
                  <select
                    value={system.danoElemento}
                    onChange={(e) => void updateField("danoElemento", e.target.value)}
                  >
                    {ELEMENTS.map((el) => (
                      <option key={el} value={el}>
                        {ELEMENT_LABELS[el]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>
          </div>
        )}

        {activeTab === "detalhes" && isHabilidade && (
          <div className={styles.sections}>
            <section className={styles.card}>
              <h4 className={styles.cardTitle}>Execução &amp; Usos</h4>
              <div className={styles.grid2}>
                <label className={styles.field}>
                  <span>Tipo</span>
                  <select
                    value={system.tipo}
                    onChange={(e) => void updateField("tipo", e.target.value)}
                  >
                    <option value="ativa">Ativa</option>
                    <option value="passiva">Passiva</option>
                    <option value="engatilhada">Reação</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Usos Máx (0 = ∞)</span>
                  <input
                    type="number"
                    min={0}
                    value={system.uses.max}
                    onChange={(e) => void updateField("uses.max", Number(e.target.value))}
                  />
                </label>
                <label className={styles.field}>
                  <span>Dano (ex: 2d8)</span>
                  <input
                    type="text"
                    value={system.danoFormula}
                    onChange={(e) => void updateField("danoFormula", e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span>Tipo de Dano</span>
                  <select
                    value={system.danoTipo}
                    onChange={(e) => void updateField("danoTipo", e.target.value)}
                  >
                    {DAMAGE_TYPES.map((dt) => (
                      <option key={dt} value={dt}>
                        {DAMAGE_TYPE_LABELS[dt]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Cura (ex: 1d6)</span>
                  <input
                    type="text"
                    value={system.curaFormula}
                    onChange={(e) => void updateField("curaFormula", e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span>Recurso Curado</span>
                  <select
                    value={system.curaRecurso}
                    onChange={(e) => void updateField("curaRecurso", e.target.value)}
                  >
                    <option value="pv">PV</option>
                    <option value="pd">PD</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Elemento</span>
                  <select
                    value={system.danoElemento}
                    onChange={(e) => void updateField("danoElemento", e.target.value)}
                  >
                    {ELEMENTS.map((el) => (
                      <option key={el} value={el}>
                        {ELEMENT_LABELS[el]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Tabela Automática</span>
                  <select
                    value={system.tabelaRolagem || ""}
                    onChange={(e) => void updateField("tabelaRolagem", e.target.value)}
                  >
                    {AUTO_ROLL_TABLES.map((tk) => (
                      <option key={tk} value={tk}>
                        {AUTO_ROLL_TABLE_LABELS[tk]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.checkField}>
                  <input
                    type="checkbox"
                    checked={Boolean(system.isPerda)}
                    onChange={(e) => void updateField("isPerda", e.target.checked)}
                  />
                  <span>Perda direta (ignora RD)</span>
                </label>
              </div>
            </section>

            <section className={styles.card}>
              <h4 className={styles.cardTitle}>Alcance, Alvo &amp; Duração</h4>
              <TargetingDurationFields
                values={itemTdValues}
                canEdit={item.isOwner}
                onChange={(patch) => void updatePatch(patch)}
              />
            </section>

            <section className={styles.card}>
              <h4 className={styles.cardTitle}>Teste de Resistência</h4>
              <div className={styles.grid3}>
                <label className={styles.checkField}>
                  <input
                    type="checkbox"
                    checked={system.testeResistencia?.ativo}
                    onChange={(e) =>
                      void updateField("testeResistencia.ativo", e.target.checked)
                    }
                  />
                  <span>Exige Resistência</span>
                </label>
                {system.testeResistencia?.ativo && (
                  <>
                    <label className={styles.field}>
                      <span>Atributo-Chave (DT)</span>
                      <select
                        value={system.atributoChave}
                        onChange={(e) => void updateField("atributoChave", e.target.value)}
                      >
                        {ATTRIBUTES.map((a) => (
                          <option key={a} value={a}>
                            {ATTRIBUTE_LABELS[a]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className={styles.field}>
                      <span>Perícia</span>
                      <select
                        value={system.testeResistencia.pericia}
                        onChange={(e) =>
                          void updateField("testeResistencia.pericia", e.target.value)
                        }
                      >
                        {SKILLS.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className={styles.field}>
                      <span>Efeito</span>
                      <select
                        value={system.testeResistencia.efeito}
                        onChange={(e) =>
                          void updateField("testeResistencia.efeito", e.target.value)
                        }
                      >
                        <option value="evita">Evita</option>
                        <option value="metade">Metade</option>
                        <option value="parcial">Parcial</option>
                      </select>
                    </label>
                    <label className={styles.field}>
                      <span>DT Fixa (0 = auto)</span>
                      <input
                        type="number"
                        min={0}
                        value={system.testeResistencia.dtFixa ?? 0}
                        onChange={(e) =>
                          void updateField("testeResistencia.dtFixa", Math.max(0, Number(e.target.value)))
                        }
                      />
                    </label>
                    <label className={styles.field}>
                      <span>NEX Imune (%)</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={5}
                        value={system.testeResistencia.nexImune ?? 0}
                        onChange={(e) =>
                          void updateField(
                            "testeResistencia.nexImune",
                            Math.max(0, Math.min(100, Number(e.target.value)))
                          )
                        }
                      />
                    </label>
                    <label className={styles.checkField}>
                      <input
                        type="checkbox"
                        checked={Boolean(system.aplicaPavor)}
                        onChange={(e) => void updateField("aplicaPavor", e.target.checked)}
                      />
                      <span>Aplica Pavor</span>
                    </label>
                  </>
                )}
              </div>
            </section>

            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <h4 className={styles.cardTitle}>Custos da Habilidade</h4>
                <button type="button" className={styles.smallAddBtn} onClick={addCost}>
                  <i className="fas fa-plus" aria-hidden="true"></i> Custo
                </button>
              </div>
              {(system.costs ?? []).length === 0 ? (
                <span className={styles.muted}>Sem custo de PV/PD.</span>
              ) : (
                <div className={styles.costsList}>
                  {(system.costs ?? []).map((cost, index) => (
                    <div key={index} className={styles.costRow}>
                      <input
                        type="number"
                        value={cost.amount}
                        min="1"
                        onChange={(e) => updateCost(index, "amount", Number(e.target.value))}
                      />
                      <select
                        value={cost.type}
                        onChange={(e) => updateCost(index, "type", e.target.value)}
                      >
                        <option value="PD">PD</option>
                        <option value="PV">PV</option>
                      </select>
                      <button
                        type="button"
                        className={styles.iconBtnDanger}
                        onClick={() => removeCost(index)}
                        aria-label="Remover custo"
                      >
                        <i className="fas fa-trash" aria-hidden="true"></i>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ABA ATIVAÇÕES (INSPIRADA EM D&D 5e v4 ACTIVITIES) */}
        {activeTab === "atividades" && hasActivitiesTab && (
          <div className={styles.sections}>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <h4 className={styles.cardTitle}>Adicionar Ativação (Activity)</h4>
              </div>
              <p className={styles.muted}>
                Crie múltiplas ativações (ex: Dano, Cura, Teste de Resistência, Área ou Invocação).
                Ao usar o item com 2+ ativações, um seletor rápido será aberto.
              </p>
              <div className={styles.addActivityBar}>
                {ACTIVITY_TIPOS.map((tipo) => (
                  <button
                    key={tipo}
                    type="button"
                    className={styles.addActChip}
                    onClick={() => addActivity(tipo)}
                    disabled={!item.isOwner}
                  >
                    <i className={`fas ${ACTIVITY_TIPO_INFO[tipo].icon}`} aria-hidden="true"></i>
                    + {ACTIVITY_TIPO_INFO[tipo].label}
                  </button>
                ))}
              </div>
            </section>

            {activities.length === 0 ? (
              <section className={styles.card}>
                <span className={styles.muted}>
                  Nenhuma ativação configurada ainda. Enquanto vazia, o item usa os campos da aba Detalhes.
                </span>
              </section>
            ) : (
              <div className={styles.activitiesList}>
                {activities.map((act, idx) => {
                  const isOpen = expandedActivityId === act.id;
                  const info = ACTIVITY_TIPO_INFO[act.tipo] ?? { label: act.tipo, icon: "fa-bolt" };
                  const summary: string[] = [];
                  const cStr = formatCosts(act.costs);
                  if (cStr) summary.push(cStr);
                  if (act.danoFormula) summary.push(`${act.danoFormula} dano`);
                  if (act.curaFormula) summary.push(`+${act.curaFormula} ${act.curaRecurso.toUpperCase()}`);
                  if (act.alvoTipo === "area") {
                    summary.push(`${AREA_SHAPE_INFO[act.areaShape]?.label ?? act.areaShape} ${act.areaSize}m`);
                  } else if (act.alvoTipo === "criacao" && act.criacaoActorName) {
                    summary.push(`Invoca ${act.criacaoActorName}`);
                  }
                  const durT = normalizeDuracaoTipo(act.duracaoTipo);
                  if (durT !== "instantaneo") {
                    summary.push(
                      formatDuracaoLabel(durT, act.duracaoValor, act.sustentadoCustoValor, act.sustentadoCustoTipo)
                    );
                  }

                  return (
                    <div key={act.id || idx} className={styles.activityCard}>
                      <div
                        className={styles.activityHeader}
                        onClick={() => setExpandedActivityId(isOpen ? null : act.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setExpandedActivityId(isOpen ? null : act.id);
                          }
                        }}
                      >
                        <div className={styles.actIconBox}>
                          <i className={`fas ${info.icon}`} aria-hidden="true"></i>
                        </div>
                        <div className={styles.actHeaderMeta}>
                          <div className={styles.actTitleRow}>
                            <strong>{act.name}</strong>
                            <span className={styles.typeBadge}>{info.label}</span>
                          </div>
                          {summary.length > 0 && (
                            <span className={styles.actSummaryText}>{summary.join(" · ")}</span>
                          )}
                        </div>
                        <div
                          className={styles.actHeaderBtns}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {item.actor && (
                            <button
                              type="button"
                              className={styles.runActBtn}
                              onClick={() =>
                                void rollItemActivity(item.actor as Op2ActorLike, item, act)
                              }
                              title="Executar esta ativação agora"
                            >
                              <i className="fas fa-play" aria-hidden="true"></i> Usar
                            </button>
                          )}
                          <button
                            type="button"
                            className={styles.iconBtn}
                            onClick={() => setExpandedActivityId(isOpen ? null : act.id)}
                            title={isOpen ? "Recolher" : "Expandir"}
                          >
                            <i
                              className={`fas fa-chevron-${isOpen ? "up" : "down"}`}
                              aria-hidden="true"
                            ></i>
                          </button>
                          {item.isOwner && (
                            <button
                              type="button"
                              className={styles.iconBtnDanger}
                              onClick={() => removeActivity(idx)}
                              title="Remover ativação"
                              aria-label={`Remover ${act.name}`}
                            >
                              <i className="fas fa-trash" aria-hidden="true"></i>
                            </button>
                          )}
                        </div>
                      </div>

                      {isOpen && (
                        <div className={styles.activityBody}>
                          <div className={styles.grid2}>
                            <label className={styles.field}>
                              <span>Nome da Ativação</span>
                              <input
                                type="text"
                                value={act.name}
                                onChange={(e) => updateActivity(idx, { name: e.target.value })}
                              />
                            </label>
                            <label className={styles.field}>
                              <span>Tipo</span>
                              <select
                                value={act.tipo}
                                onChange={(e) =>
                                  updateActivity(idx, { tipo: e.target.value as ActivityTipo })
                                }
                              >
                                {ACTIVITY_TIPOS.map((t) => (
                                  <option key={t} value={t}>
                                    {ACTIVITY_TIPO_INFO[t].label}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>

                          <TargetingDurationFields
                            values={act}
                            canEdit={item.isOwner}
                            onChange={(patch) =>
                              updateActivity(idx, patch as Partial<ItemActivity>)
                            }
                          />

                          {/* CUSTOS DA ATIVAÇÃO */}
                          <div className={styles.subBox}>
                            <div className={styles.subBoxHeader}>
                              <span>Custos desta Ativação</span>
                              <button
                                type="button"
                                className={styles.presetBtn}
                                onClick={() => addActivityCost(idx)}
                              >
                                + Custo
                              </button>
                            </div>
                            {(act.costs ?? []).length === 0 ? (
                              <span className={styles.muted}>Sem custo extra.</span>
                            ) : (
                              <div className={styles.costsList}>
                                {(act.costs ?? []).map((c, ci) => (
                                  <div key={ci} className={styles.costRow}>
                                    <input
                                      type="number"
                                      min={1}
                                      value={c.amount}
                                      onChange={(e) =>
                                        updateActivityCost(idx, ci, "amount", Number(e.target.value))
                                      }
                                    />
                                    <select
                                      value={c.type}
                                      onChange={(e) =>
                                        updateActivityCost(idx, ci, "type", e.target.value)
                                      }
                                    >
                                      <option value="PD">PD</option>
                                      <option value="PV">PV</option>
                                    </select>
                                    <button
                                      type="button"
                                      className={styles.iconBtnDanger}
                                      onClick={() => removeActivityCost(idx, ci)}
                                      aria-label="Remover custo"
                                    >
                                      <i className="fas fa-trash" aria-hidden="true"></i>
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* DANO */}
                          {(act.tipo === "dano" ||
                            act.tipo === "resistencia" ||
                            act.tipo === "efeito" ||
                            Boolean(act.danoFormula)) && (
                            <div className={styles.subBox}>
                              <div className={styles.subBoxHeader}>
                                <span>Dano</span>
                              </div>
                              <div className={styles.grid3}>
                                <label className={styles.field}>
                                  <span>Fórmula</span>
                                  <input
                                    type="text"
                                    placeholder="ex: 2d6"
                                    value={act.danoFormula}
                                    onChange={(e) =>
                                      updateActivity(idx, { danoFormula: e.target.value })
                                    }
                                  />
                                </label>
                                <label className={styles.field}>
                                  <span>Tipo</span>
                                  <select
                                    value={act.danoTipo}
                                    onChange={(e) =>
                                      updateActivity(idx, { danoTipo: e.target.value as DamageType })
                                    }
                                  >
                                    {DAMAGE_TYPES.map((dt) => (
                                      <option key={dt} value={dt}>
                                        {DAMAGE_TYPE_LABELS[dt]}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label className={styles.field}>
                                  <span>Elemento</span>
                                  <select
                                    value={act.danoElemento}
                                    onChange={(e) =>
                                      updateActivity(idx, {
                                        danoElemento: e.target.value as ItemActivity["danoElemento"]
                                      })
                                    }
                                  >
                                    {ELEMENTS.map((el) => (
                                      <option key={el} value={el}>
                                        {ELEMENT_LABELS[el]}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              </div>
                              <label className={styles.checkField}>
                                <input
                                  type="checkbox"
                                  checked={act.isPerda}
                                  onChange={(e) =>
                                    updateActivity(idx, { isPerda: e.target.checked })
                                  }
                                />
                                <span>Perda direta (ignora RD)</span>
                              </label>
                            </div>
                          )}

                          {/* CURA */}
                          {(act.tipo === "cura" || Boolean(act.curaFormula)) && (
                            <div className={styles.subBox}>
                              <div className={styles.subBoxHeader}>
                                <span>Cura</span>
                              </div>
                              <div className={styles.grid2}>
                                <label className={styles.field}>
                                  <span>Fórmula</span>
                                  <input
                                    type="text"
                                    placeholder="ex: 2d4"
                                    value={act.curaFormula}
                                    onChange={(e) =>
                                      updateActivity(idx, { curaFormula: e.target.value })
                                    }
                                  />
                                </label>
                                <label className={styles.field}>
                                  <span>Recurso</span>
                                  <select
                                    value={act.curaRecurso}
                                    onChange={(e) =>
                                      updateActivity(idx, {
                                        curaRecurso: e.target.value as "pv" | "pd"
                                      })
                                    }
                                  >
                                    <option value="pv">PV</option>
                                    <option value="pd">PD</option>
                                  </select>
                                </label>
                              </div>
                            </div>
                          )}

                          {/* RESISTÊNCIA & CONDIÇÕES */}
                          <div className={styles.subBox}>
                            <label className={styles.checkField}>
                              <input
                                type="checkbox"
                                checked={act.testeResistencia?.ativo}
                                onChange={(e) =>
                                  updateActivity(idx, {
                                    testeResistencia: {
                                      ...act.testeResistencia,
                                      ativo: e.target.checked
                                    }
                                  })
                                }
                              />
                              <span>Exige Teste de Resistência</span>
                            </label>
                            <ConditionMultiPicker
                              selectedIds={collectConditionIds(act.aplicaCondicao, act.aplicaCondicoes)}
                              canEdit={item.isOwner}
                              onChange={(nextIds) =>
                                updateActivity(idx, {
                                  aplicaCondicoes: nextIds,
                                  aplicaCondicao: nextIds[0] ?? ""
                                })
                              }
                            />
                            <label className={styles.field}>
                              <span>Tabela Automática</span>
                              <select
                                value={act.tabelaRolagem || ""}
                                onChange={(e) =>
                                  updateActivity(idx, { tabelaRolagem: e.target.value })
                                }
                              >
                                {AUTO_ROLL_TABLES.map((tk) => (
                                  <option key={tk} value={tk}>
                                    {AUTO_ROLL_TABLE_LABELS[tk]}
                                  </option>
                                ))}
                              </select>
                            </label>
                            {act.testeResistencia?.ativo && (
                              <div className={styles.grid3}>
                                <label className={styles.field}>
                                  <span>Atributo (DT)</span>
                                  <select
                                    value={act.atributoChave}
                                    onChange={(e) =>
                                      updateActivity(idx, {
                                        atributoChave: e.target.value as ItemActivity["atributoChave"]
                                      })
                                    }
                                  >
                                    {ATTRIBUTES.map((a) => (
                                      <option key={a} value={a}>
                                        {ATTRIBUTE_LABELS[a]}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label className={styles.field}>
                                  <span>Perícia</span>
                                  <select
                                    value={act.testeResistencia.pericia}
                                    onChange={(e) =>
                                      updateActivity(idx, {
                                        testeResistencia: {
                                          ...act.testeResistencia,
                                          pericia: e.target.value as ItemActivity["testeResistencia"]["pericia"]
                                        }
                                      })
                                    }
                                  >
                                    {SKILLS.map((s) => (
                                      <option key={s.key} value={s.key}>
                                        {s.label}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label className={styles.field}>
                                  <span>Efeito</span>
                                  <select
                                    value={act.testeResistencia.efeito}
                                    onChange={(e) =>
                                      updateActivity(idx, {
                                        testeResistencia: {
                                          ...act.testeResistencia,
                                          efeito: e.target.value as "evita" | "parcial" | "metade"
                                        }
                                      })
                                    }
                                  >
                                    <option value="evita">Evita</option>
                                    <option value="metade">Metade</option>
                                    <option value="parcial">Parcial</option>
                                  </select>
                                </label>
                                <label className={styles.field}>
                                  <span>DT Fixa (0 = auto)</span>
                                  <input
                                    type="number"
                                    min={0}
                                    value={act.testeResistencia.dtFixa ?? 0}
                                    onChange={(e) =>
                                      updateActivity(idx, {
                                        testeResistencia: {
                                          ...act.testeResistencia,
                                          dtFixa: Math.max(0, Number(e.target.value))
                                        }
                                      })
                                    }
                                  />
                                </label>
                                <label className={styles.field}>
                                  <span>NEX Imune (%)</span>
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step={5}
                                    value={act.testeResistencia.nexImune ?? 0}
                                    onChange={(e) =>
                                      updateActivity(idx, {
                                        testeResistencia: {
                                          ...act.testeResistencia,
                                          nexImune: Math.max(0, Math.min(100, Number(e.target.value)))
                                        }
                                      })
                                    }
                                  />
                                </label>
                                <label className={styles.checkField}>
                                  <input
                                    type="checkbox"
                                    checked={Boolean(act.aplicaPavor)}
                                    onChange={(e) =>
                                      updateActivity(idx, { aplicaPavor: e.target.checked })
                                    }
                                  />
                                  <span>Aplica Pavor</span>
                                </label>
                              </div>
                            )}
                          </div>

                          <label className={styles.field}>
                            <span>Observação / Descrição Curta</span>
                            <input
                              type="text"
                              placeholder="Texto exibido no card do chat"
                              value={act.descricao || ""}
                              onChange={(e) => updateActivity(idx, { descricao: e.target.value })}
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "detalhes" && (isPerfil || isVocacao) && (
          <div className={styles.sections}>
            {isPerfil && (
              <section className={styles.card}>
                <h4 className={styles.cardTitle}>Identidade Visual</h4>
                <label className={styles.field}>
                  <span>Cor Base do Perfil</span>
                  <input
                    type="color"
                    className={styles.colorInput}
                    value={system.themeColor || "#c52222"}
                    onChange={(e) => void updateField("themeColor", e.target.value)}
                  />
                </label>
              </section>
            )}

            <section
              className={styles.dropZone}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => void handleDrop(e)}
            >
              <div className={styles.dropTitle}>
                <i className="fas fa-download" aria-hidden="true"></i> Arraste Habilidades para
                Conceder
              </div>
              <div className={styles.grantsList}>
                {(system.grants ?? []).map((grant, index) => (
                  <div key={index} className={styles.grantRow}>
                    <span className={styles.grantName}>{grant.name}</span>
                    <span className={styles.muted}>Nível</span>
                    <input
                      type="number"
                      className={styles.grantLvl}
                      value={grant.level}
                      min={1}
                      onChange={(e) => updateGrantLevel(index, Number(e.target.value))}
                    />
                    <button
                      type="button"
                      className={styles.iconBtnDanger}
                      onClick={() => removeGrant(index)}
                      aria-label={`Remover ${grant.name}`}
                    >
                      <i className="fas fa-trash" aria-hidden="true"></i>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ABA EFEITOS (D&D + MIDI-QOL) */}
        {activeTab === "efeitos" && hasEffectsTab && (
          <div className={styles.sections}>
            {(isHabilidade || isEquipamento || isArma) && (
              <section className={styles.card}>
                <h4 className={styles.cardTitle}>Condições &amp; Imunidades no Chat</h4>
                <ConditionMultiPicker
                  selectedIds={itemCondIds}
                  canEdit={item.isOwner}
                  onChange={(nextIds) =>
                    void updatePatch({
                      aplicaCondicoes: nextIds,
                      aplicaCondicao: nextIds[0] ?? ""
                    })
                  }
                />
                {isHabilidade && (
                  <label className={styles.checkField}>
                    <input
                      type="checkbox"
                      checked={Boolean(system.aplicaPavor)}
                      onChange={(e) => void updateField("aplicaPavor", e.target.checked)}
                    />
                    <span>Aplica Pavor</span>
                  </label>
                )}
              </section>
            )}

            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <h4 className={styles.cardTitle}>
                  Efeitos Ativos do Item ({itemEffects.length})
                </h4>
                {item.isOwner && (
                  <button
                    type="button"
                    className={styles.smallAddBtn}
                    onClick={() => void handleCreateEffect()}
                  >
                    <i className="fas fa-plus" aria-hidden="true"></i> Novo Efeito
                  </button>
                )}
              </div>
              {itemEffects.length === 0 ? (
                <p className={styles.muted}>
                  Adicione efeitos ativos para que apareçam no chat com botão de aplicar em 1
                  clique no alvo.
                </p>
              ) : (
                <div className={styles.effectsList}>
                  {itemEffects.map((ef) => (
                    <div
                      key={ef.id}
                      className={`${styles.effectRow} ${ef.disabled ? styles.isDisabled : ""}`}
                    >
                      <img src={ef.img || "icons/svg/aura.svg"} alt="" />
                      <span className={styles.effectName}>{ef.name}</span>
                      <div className={styles.effectActions}>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          onClick={() => void ef.update({ disabled: !ef.disabled })}
                          title={ef.disabled ? "Ativar" : "Desativar"}
                        >
                          <i
                            className={`fas ${ef.disabled ? "fa-eye-slash" : "fa-eye"}`}
                            aria-hidden="true"
                          ></i>
                        </button>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          onClick={() =>
                            void (ef as unknown as { sheet?: { render: (f: boolean) => void } }).sheet?.render(true)
                          }
                          title="Configurar efeito"
                        >
                          <i className="fas fa-edit" aria-hidden="true"></i>
                        </button>
                        <button
                          type="button"
                          className={styles.iconBtnDanger}
                          onClick={() => deleteEffect(ef.id)}
                          title="Remover"
                        >
                          <i className="fas fa-trash" aria-hidden="true"></i>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
