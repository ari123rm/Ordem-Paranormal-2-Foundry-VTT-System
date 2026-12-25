export const SYSTEM_ID = "ordemparanormal-v2" as const;

export const DICE_STEPS = [4, 6, 8, 10, 12] as const;
export const ALL_DICE = [4, 6, 8, 10, 12, 20] as const;

export type DieStep = (typeof DICE_STEPS)[number];
export type AnyDie = (typeof ALL_DICE)[number];
export type PavorDie = 0 | 4 | 6 | 8 | 10 | 12;

export function shiftDieStep(die: number, delta: number): number {
  if (die >= 20) {
    if (delta >= 0) return 20;
    const reducedIndex = DICE_STEPS.length + delta;
    return DICE_STEPS[Math.max(0, Math.min(DICE_STEPS.length - 1, reducedIndex))];
  }
  let idx = DICE_STEPS.indexOf(die as DieStep);
  if (idx === -1) {
    // Snap to closest valid step
    idx = DICE_STEPS.reduce(
      (bestIdx, current, i) =>
        Math.abs(current - die) < Math.abs(DICE_STEPS[bestIdx] - die) ? i : bestIdx,
      0
    );
  }
  const nextIdx = Math.max(0, Math.min(DICE_STEPS.length - 1, idx + delta));
  return DICE_STEPS[nextIdx];
}

export function shiftPavorDie(current: PavorDie, delta: number): PavorDie {
  const sequence: PavorDie[] = [0, 4, 6, 8, 10, 12];
  const idx = sequence.indexOf(current);
  const safeIdx = idx === -1 ? 0 : idx;
  const nextIdx = Math.max(0, Math.min(sequence.length - 1, safeIdx + delta));
  return sequence[nextIdx];
}

export const ATTRIBUTES = ["fisico", "mente", "emocao"] as const;
export type AttributeKey = (typeof ATTRIBUTES)[number];

export const ATTRIBUTE_LABELS: Record<AttributeKey, string> = {
  fisico: "Físico",
  mente: "Mente",
  emocao: "Emoção"
};

export interface SkillDefinition {
  key: SkillKey;
  label: string;
  defaultBase: AttributeKey;
  hasSub?: boolean;
}

export const APTIDAO_VARIANTES = [
  "-",
  "Artes",
  "Atualidades",
  "Burocracia",
  "Erudição",
  "Exatas",
  "Humanas",
  "Tática"
] as const;

export const SKILL_KEYS = [
  "acrobacia",
  "aptidao",
  "atletismo",
  "carisma",
  "crime",
  "disciplina",
  "enganacao",
  "furtividade",
  "inspecionar",
  "intimidar",
  "intuicao",
  "luta",
  "maquinas",
  "medicina",
  "ocultismo",
  "percepcao",
  "pontaria",
  "sobrevivencia",
  "tecnologia",
  "vigor"
] as const;

export type SkillKey = (typeof SKILL_KEYS)[number];

export const SKILLS: readonly SkillDefinition[] = [
  { key: "acrobacia", label: "Acrobacia", defaultBase: "fisico" },
  { key: "aptidao", label: "Aptidão", defaultBase: "mente", hasSub: true },
  { key: "atletismo", label: "Atletismo", defaultBase: "fisico" },
  { key: "carisma", label: "Carisma", defaultBase: "emocao" },
  { key: "crime", label: "Crime", defaultBase: "fisico" },
  { key: "disciplina", label: "Disciplina", defaultBase: "emocao" },
  { key: "enganacao", label: "Enganação", defaultBase: "emocao" },
  { key: "furtividade", label: "Furtividade", defaultBase: "fisico" },
  { key: "inspecionar", label: "Inspecionar", defaultBase: "mente" },
  { key: "intimidar", label: "Intimidar", defaultBase: "emocao" },
  { key: "intuicao", label: "Intuição", defaultBase: "emocao" },
  { key: "luta", label: "Luta", defaultBase: "fisico" },
  { key: "maquinas", label: "Máquinas", defaultBase: "mente" },
  { key: "medicina", label: "Medicina", defaultBase: "mente" },
  { key: "ocultismo", label: "Ocultismo", defaultBase: "mente" },
  { key: "percepcao", label: "Percepção", defaultBase: "mente" },
  { key: "pontaria", label: "Pontaria", defaultBase: "fisico" },
  { key: "sobrevivencia", label: "Sobrevivência", defaultBase: "mente" },
  { key: "tecnologia", label: "Tecnologia", defaultBase: "mente" },
  { key: "vigor", label: "Vigor", defaultBase: "fisico" }
] as const;

export const SKILL_MAP: Record<SkillKey, SkillDefinition> = SKILLS.reduce(
  (acc, s) => {
    acc[s.key] = s;
    return acc;
  },
  {} as Record<SkillKey, SkillDefinition>
);

export const DAMAGE_TYPES = [
  "absorcao",
  "corte",
  "eletricidade",
  "emocional",
  "fogo",
  "frio",
  "hemorragia",
  "impacto",
  "perfuracao",
  "quimico",
  "radiacao"
] as const;

export type DamageType = (typeof DAMAGE_TYPES)[number];

export const DAMAGE_TYPE_LABELS: Record<DamageType, string> = {
  absorcao: "Absorção",
  corte: "Corte",
  eletricidade: "Eletricidade",
  emocional: "Emocional",
  fogo: "Fogo",
  frio: "Frio",
  hemorragia: "Hemorragia",
  impacto: "Impacto",
  perfuracao: "Perfuração",
  quimico: "Químico",
  radiacao: "Radiação"
};

export const ELEMENTS = ["mundano", "sangue", "morte", "conhecimento", "energia", "medo"] as const;
export type ElementType = (typeof ELEMENTS)[number];
export type ParanormalElement = Exclude<ElementType, "mundano">;

export const ELEMENT_LABELS: Record<ElementType, string> = {
  mundano: "Mundano",
  sangue: "Sangue",
  morte: "Morte",
  conhecimento: "Conhecimento",
  energia: "Energia",
  medo: "Medo"
};

export const ELEMENT_COLORS: Record<ElementType, string> = {
  mundano: "#9e9e9e",
  sangue: "#c62828",
  morte: "#616161",
  conhecimento: "#d4a017",
  energia: "#8e24aa",
  medo: "#cfd8dc"
};

export const ELEMENTAL_OPPRESSION: Record<
  Exclude<ParanormalElement, "medo">,
  Exclude<ParanormalElement, "medo">
> = {
  sangue: "conhecimento",
  conhecimento: "energia",
  energia: "morte",
  morte: "sangue"
};

export const PATAMARES = ["iniciante", "veterano", "elite", "lenda"] as const;
export type Patamar = (typeof PATAMARES)[number];

export const PATAMAR_LABELS: Record<Patamar, string> = {
  iniciante: "Iniciante",
  veterano: "Veterano",
  elite: "Elite",
  lenda: "Lenda"
};

export const PATAMAR_BONUS: Record<Patamar, number> = {
  iniciante: 0,
  veterano: 1,
  elite: 2,
  lenda: 3
};

export function getPatamarForLevel(nivel: number): Patamar {
  if (nivel >= 9) return "lenda";
  if (nivel >= 6) return "elite";
  if (nivel >= 3) return "veterano";
  return "iniciante";
}

export function getPatamarBonus(patamar: Patamar): number {
  return PATAMAR_BONUS[patamar] ?? 0;
}

export const COMBAT_PHASES = ["geral", "distancia", "corpo-a-corpo"] as const;
export type CombatPhase = (typeof COMBAT_PHASES)[number];

export const COMBAT_PHASE_LABELS: Record<CombatPhase, string> = {
  geral: "Fase Geral",
  distancia: "Ataques à Distância",
  "corpo-a-corpo": "Ataques Corpo a Corpo"
};

export const WEAPON_TRAIT_KEYS = [
  "adaptavel",
  "agil",
  "alongada",
  "arremessavel",
  "certeira",
  "cruel",
  "desbalanceada",
  "disparo",
  "dupla",
  "fogo",
  "funcional",
  "pequena",
  "pungente",
  "rajada",
  "recarga-livre"
] as const;

export type WeaponTraitKey = (typeof WEAPON_TRAIT_KEYS)[number];

export interface WeaponTraitInfo {
  key: WeaponTraitKey;
  label: string;
  description: string;
}

export const WEAPON_TRAITS: Record<WeaponTraitKey, WeaponTraitInfo> = {
  adaptavel: {
    key: "adaptavel",
    label: "Adaptável",
    description: "Pode ser usada com uma ou duas mãos. Com duas mãos, causa +1 de dano."
  },
  agil: {
    key: "agil",
    label: "Ágil",
    description: "Privilegia agilidade em vez de força bruta (gatilho para outros efeitos)."
  },
  alongada: {
    key: "alongada",
    label: "Alongada",
    description:
      "+1 passo no primeiro ataque contra um inimigo que ainda não o atacou em corpo a corpo na cena."
  },
  arremessavel: {
    key: "arremessavel",
    label: "Arremessável",
    description: "Pode ser arremessada com um ataque à distância."
  },
  certeira: {
    key: "certeira",
    label: "Certeira",
    description: "Sucesso crítico com dois ou mais resultados 5+ (em vez de 6+)."
  },
  cruel: {
    key: "cruel",
    label: "Cruel",
    description: "Em um sucesso crítico, causa +1d6 de dano adicional."
  },
  desbalanceada: {
    key: "desbalanceada",
    label: "Desbalanceada",
    description: "Sofre -1 passo no teste de ataque."
  },
  disparo: {
    key: "disparo",
    label: "Disparo",
    description: "Consome 1 munição por ataque. Recarregar gasta uma ação."
  },
  dupla: {
    key: "dupla",
    label: "Dupla",
    description: "Possui duas extremidades utilizáveis para ataque (gatilho para outros efeitos)."
  },
  fogo: {
    key: "fogo",
    label: "Fogo",
    description: "Arma de pólvora (sujeita a resistências/imunidades contra armas de fogo)."
  },
  funcional: {
    key: "funcional",
    label: "Funcional",
    description: "+1 passo em testes de manobras de combate."
  },
  pequena: {
    key: "pequena",
    label: "Pequena",
    description: "+d6 para ocultar e pode ser usada mesmo agarrando ou agarrado."
  },
  pungente: {
    key: "pungente",
    label: "Pungente",
    description: "Ignora 5 pontos da redução de dano do alvo."
  },
  rajada: {
    key: "rajada",
    label: "Rajada",
    description:
      "Gasta 10 munições para rolar d4s extras: 2+ soma ao dano, mas qualquer 1 faz o ataque errar."
  },
  "recarga-livre": {
    key: "recarga-livre",
    label: "Recarga Livre",
    description: "Recarregar a munição desta arma é uma ação livre."
  }
};

export interface WealthCategoryInfo {
  level: number;
  name: string;
  slots: {
    I: number;
    II: number;
    III: number;
    IV: number;
    V: number;
    VI: number;
  };
  description: string;
}

export const WEALTH_CATEGORIES: readonly WealthCategoryInfo[] = [
  {
    level: 1,
    name: "Pé-rapado",
    slots: { I: 2, II: 0, III: 0, IV: 0, V: 0, VI: 0 },
    description: "Acesso a comida e roupas simples; locomove-se a pé."
  },
  {
    level: 2,
    name: "Humilde",
    slots: { I: 4, II: 2, III: 0, IV: 0, V: 0, VI: 0 },
    description: "Categoria inicial. Pouco dinheiro; usa transporte coletivo."
  },
  {
    level: 3,
    name: "Classe Média",
    slots: { I: 6, II: 3, III: 1, IV: 0, V: 0, VI: 0 },
    description: "Renda estável; usa carro por aplicativo."
  },
  {
    level: 4,
    name: "Confortável",
    slots: { I: 8, II: 3, III: 2, IV: 1, V: 0, VI: 0 },
    description: "Carreira consolidada; possui veículo próprio."
  },
  {
    level: 5,
    name: "Abastado",
    slots: { I: 10, II: 3, III: 3, IV: 2, V: 1, VI: 0 },
    description: "Patrimônio acumulado; carro de luxo."
  },
  {
    level: 6,
    name: "Rico",
    slots: { I: -1, II: 3, III: 3, IV: 3, V: 2, VI: 1 },
    description: "Espaços I ilimitados; fortuna extraordinária."
  },
  {
    level: 7,
    name: "Magnata",
    slots: { I: -1, II: 3, III: 3, IV: 3, V: 3, VI: 2 },
    description: "Espaços I ilimitados; privilégios extremos."
  }
] as const;

export interface ObjectStatRow {
  label: string;
  dtShort: number | null; // null = acerto automático
  dtLong: number;
  rd: number;
  pv: number;
  examples: string;
}

export const OBJECT_STATS_TABLE: readonly ObjectStatRow[] = [
  {
    label: "Minúsculo",
    dtShort: 10,
    dtLong: 13,
    rd: 0,
    pv: 2,
    examples: "celular, corda, livro, quadro"
  },
  {
    label: "Minúsculo resistente",
    dtShort: 10,
    dtLong: 13,
    rd: 5,
    pv: 5,
    examples: "estatueta, panela, revólver"
  },
  {
    label: "Pequeno",
    dtShort: 10,
    dtLong: 13,
    rd: 0,
    pv: 10,
    examples: "cadeira, caixote, computador"
  },
  {
    label: "Pequeno resistente",
    dtShort: 10,
    dtLong: 13,
    rd: 5,
    pv: 10,
    examples: "cofre de hotel, corrente, espada"
  },
  {
    label: "Médio",
    dtShort: 7,
    dtLong: 10,
    rd: 5,
    pv: 20,
    examples: "porta de madeira, bicicleta"
  },
  {
    label: "Médio resistente",
    dtShort: 7,
    dtLong: 10,
    rd: 10,
    pv: 20,
    examples: "porta de ferro, motocicleta"
  },
  { label: "Grande", dtShort: 7, dtLong: 10, rd: 5, pv: 50, examples: "portão de madeira" },
  {
    label: "Grande resistente",
    dtShort: 7,
    dtLong: 10,
    rd: 10,
    pv: 50,
    examples: "portão de ferro, carro"
  },
  { label: "Enorme", dtShort: null, dtLong: 7, rd: 5, pv: 100, examples: "casebre" },
  { label: "Enorme resistente", dtShort: null, dtLong: 7, rd: 10, pv: 100, examples: "van" },
  { label: "Colossal", dtShort: null, dtLong: 7, rd: 5, pv: 200, examples: "celeiro" },
  { label: "Colossal resistente", dtShort: null, dtLong: 7, rd: 10, pv: 200, examples: "ônibus" }
] as const;

export interface ConditionDefinition {
  id: string;
  name: string;
  img: string;
  effectType?: string;
  description: string;
  isTactical?: boolean;
  isImmunity?: boolean;
}

export function collectConditionIds(
  single?: string | null,
  list?: readonly string[] | null
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (id?: string | null) => {
    const clean = String(id ?? "").trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push(clean);
  };
  if (list?.length) {
    for (const id of list) add(id);
  }
  add(single);
  return out;
}

export const CONDITIONS_CATALOG: readonly ConditionDefinition[] = [
  {
    id: "agarrado",
    name: "Agarrado",
    img: "icons/svg/net.svg",
    effectType: "Movimento",
    description:
      "Não pode usar movimentar-se, sofre -1 passo em ataques e só ataca desarmado ou com armas pequenas."
  },
  {
    id: "alquebrado",
    name: "Alquebrado",
    img: "icons/svg/daze.svg",
    description: "Sempre que perde PD, perde +1 PD."
  },
  {
    id: "atordoado",
    name: "Atordoado",
    img: "icons/svg/stoned.svg",
    effectType: "Atordoamento",
    description: "Não pode fazer ações."
  },
  {
    id: "caido",
    name: "Caído",
    img: "icons/svg/falling.svg",
    description:
      "Sofre -1 passo em ataques corpo a corpo. Ataques corpo a corpo contra você recebem +1 passo."
  },
  {
    id: "cego",
    name: "Cego",
    img: "icons/svg/blind.svg",
    effectType: "Sentidos",
    description: "Sofre -2 passos em testes de ataque, Acrobacia, Atletismo e Percepção."
  },
  {
    id: "confuso",
    name: "Confuso",
    img: "icons/svg/hazard.svg",
    effectType: "Mental",
    description: "No início de cada rodada, role 1d6 na tabela de ações de Confuso."
  },
  {
    id: "debilitado-fisico",
    name: "Debilitado (Físico)",
    img: "icons/svg/downgrade.svg",
    description: "Reduz Físico em 2 passos."
  },
  {
    id: "debilitado-mente",
    name: "Debilitado (Mente)",
    img: "icons/svg/downgrade.svg",
    description: "Reduz Mente em 2 passos."
  },
  {
    id: "debilitado-emocao",
    name: "Debilitado (Emoção)",
    img: "icons/svg/downgrade.svg",
    description: "Reduz Emoção em 2 passos."
  },
  {
    id: "distraido",
    name: "Distraído",
    img: "icons/svg/unconscious.svg",
    effectType: "Mental",
    description:
      "Não pode fazer ações e sofre -2 passos em Percepção. Anulado por ações hostis ou se perder o foco."
  },
  {
    id: "doente",
    name: "Doente",
    img: "icons/svg/biohazard.svg",
    effectType: "Metabolismo",
    description: "O efeito varia de acordo com a doença."
  },
  {
    id: "dominado",
    name: "Dominado",
    img: "icons/svg/statue.svg",
    effectType: "Mental",
    description: "Suas ações são ditadas pela fonte da condição."
  },
  {
    id: "enfraquecido-fisico",
    name: "Enfraquecido (Físico)",
    img: "icons/svg/down.svg",
    description: "Reduz Físico em 1 passo. Acumular novamente torna-se Debilitado (Físico)."
  },
  {
    id: "enfraquecido-mente",
    name: "Enfraquecido (Mente)",
    img: "icons/svg/down.svg",
    description: "Reduz Mente em 1 passo. Acumular novamente torna-se Debilitado (Mente)."
  },
  {
    id: "enfraquecido-emocao",
    name: "Enfraquecido (Emoção)",
    img: "icons/svg/down.svg",
    description: "Reduz Emoção em 1 passo. Acumular novamente torna-se Debilitado (Emoção)."
  },
  {
    id: "envenenado",
    name: "Envenenado",
    img: "icons/svg/poison.svg",
    effectType: "Metabolismo",
    description: "O efeito varia de acordo com o veneno."
  },
  {
    id: "exausto",
    name: "Exausto",
    img: "icons/svg/sleep.svg",
    effectType: "Metabolismo",
    description:
      "Físico debilitado (-2 passos) e dados de fôlego reduzidos a 0. Fatigado/Exausto novamente = Inconsciente."
  },
  {
    id: "fatigado",
    name: "Fatigado",
    img: "icons/svg/clockwork.svg",
    effectType: "Metabolismo",
    description:
      "Físico enfraquecido (-1 passo) e -2 dados de fôlego. Fatigado novamente = Exausto."
  },
  {
    id: "fustigado",
    name: "Fustigado",
    img: "icons/svg/fire.svg",
    description: "No fim de cada rodada, sofre 1d6 pontos de dano (ou o dano definido pela fonte)."
  },
  {
    id: "inconsciente",
    name: "Inconsciente",
    img: "icons/svg/skull.svg",
    description: "Fica caído, indefeso e não pode fazer ações. Acorda ao recuperar 1 PV."
  },
  {
    id: "indefeso",
    name: "Indefeso",
    img: "icons/svg/target.svg",
    description: "Ataques contra o personagem recebem +d10."
  },
  {
    id: "influenciado",
    name: "Influenciado",
    img: "icons/svg/angel.svg",
    effectType: "Mental",
    description: "Disposição melhora em duas categorias contra a fonte da condição."
  },
  {
    id: "invisivel",
    name: "Invisível",
    img: "icons/svg/invisible.svg",
    description: "Outros seres sofrem -2 passos em testes de ataque e Percepção contra você."
  },
  {
    id: "lento",
    name: "Lento",
    img: "icons/svg/anchor.svg",
    effectType: "Movimento",
    description: "Sofre -2 passos em testes de Acrobacia, Atletismo e Luta."
  },
  {
    id: "moribundo",
    name: "Moribundo",
    img: "icons/svg/blood.svg",
    description:
      "Não pode agir; no fim de cada rodada (exceto a que entrou), faz novo teste de lesão."
  },
  {
    id: "ofuscado",
    name: "Ofuscado",
    img: "icons/svg/sun.svg",
    effectType: "Sentidos",
    description: "Sofre -1 passo em testes de ataque e Percepção."
  },
  {
    id: "paralisado",
    name: "Paralisado",
    img: "icons/svg/frozen.svg",
    effectType: "Movimento",
    description: "Fica indefeso e só pode realizar ações puramente mentais."
  },
  {
    id: "surdo",
    name: "Surdo",
    img: "icons/svg/deaf.svg",
    effectType: "Sentidos",
    description: "Sofre -2 passos em testes de Percepção."
  },
  // Marcadores táticos de combate (Playtest Gamma p. 66, 68-69)
  {
    id: "mirando",
    name: "Mirando",
    img: "icons/svg/eye.svg",
    description: "Na próxima rodada, recebe +d6 em ataques à distância contra o alvo mirado.",
    isTactical: true
  },
  {
    id: "defendendo",
    name: "Defendendo-se",
    img: "icons/svg/shield.svg",
    description: "Até o fim da rodada, pode testar Acrobacia+d6 (ou Luta+d6 corpo a corpo) oposto.",
    isTactical: true
  },
  {
    id: "fintado",
    name: "Vantagem de Finta",
    img: "icons/svg/combat.svg",
    description: "Recebe +2 passos no próximo ataque contra o alvo fintado.",
    isTactical: true
  },
  {
    id: "cobertura-leve",
    name: "Cobertura Leve",
    img: "icons/svg/castle.svg",
    description: "A DT para atingi-lo aumenta em +3.",
    isTactical: true
  },
  {
    id: "cobertura-total",
    name: "Cobertura Total",
    img: "icons/svg/door-closed.svg",
    description: "Não pode ser alvo de ataques.",
    isTactical: true
  },
  {
    id: "ocultacao-leve",
    name: "Ocultação Leve",
    img: "icons/svg/aura.svg",
    description: "Inimigos sofrem -1 passo em ataques contra você.",
    isTactical: true
  },
  {
    id: "ocultacao-total",
    name: "Ocultação Total",
    img: "icons/svg/mystery-man.svg",
    description: "Inimigos sofrem -2 passos em ataques contra você.",
    isTactical: true
  },
  {
    id: "sustentando",
    name: "Sustentando",
    img: "icons/magic/lightning/orb-ball-purple.webp",
    effectType: "Sustentação",
    description:
      "Mantém um efeito sustentado ativo (máximo 1 por vez). No início de cada rodada, deve gastar 1 PV ou 1 PD (conforme o efeito) como ação livre para mantê-lo, ou o efeito termina. Termina automaticamente ao morrer.",
    isTactical: true
  },
  // Imunidades por tipo de dano (mundano/geral) e elemento paranormal
  {
    id: "imune-dano-absorcao",
    name: "Imune: Absorção",
    img: "icons/magic/life/heart-area-circle-red-green.webp",
    effectType: "Imunidade",
    description: "Imune a dano de Absorção (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-dano-corte",
    name: "Imune: Corte",
    img: "icons/skills/melee/shield-block-gray-orange.webp",
    effectType: "Imunidade",
    description: "Imune a dano de Corte (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-dano-eletricidade",
    name: "Imune: Eletricidade",
    img: "icons/magic/lightning/barrier-shield-crackling-orb-pink.webp",
    effectType: "Imunidade",
    description: "Imune a dano de Eletricidade (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-dano-emocional",
    name: "Imune: Emocional",
    img: "icons/magic/defensive/shield-barrier-flaming-diamond-purple-orange.webp",
    effectType: "Imunidade",
    description: "Imune a dano Emocional / PD (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-dano-fogo",
    name: "Imune: Fogo",
    img: "icons/magic/fire/barrier-shield-explosion-yellow.webp",
    effectType: "Imunidade",
    description: "Imune a dano de Fogo (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-dano-frio",
    name: "Imune: Frio",
    img: "icons/magic/water/barrier-ice-shield.webp",
    effectType: "Imunidade",
    description: "Imune a dano de Frio (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-dano-hemorragia",
    name: "Imune: Hemorragia",
    img: "icons/magic/unholy/projectile-helix-blood-red.webp",
    effectType: "Imunidade",
    description: "Imune a dano de Hemorragia (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-dano-impacto",
    name: "Imune: Impacto",
    img: "icons/magic/defensive/shield-barrier-glowing-triangle-blue-yellow.webp",
    effectType: "Imunidade",
    description: "Imune a dano de Impacto (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-dano-perfuracao",
    name: "Imune: Perfuração",
    img: "icons/skills/melee/shield-block-bash-blue.webp",
    effectType: "Imunidade",
    description: "Imune a dano de Perfuração (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-dano-quimico",
    name: "Imune: Químico",
    img: "icons/consumables/potions/bottle-bulb-corked-green.webp",
    effectType: "Imunidade",
    description: "Imune a dano Químico (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-dano-radiacao",
    name: "Imune: Radiação",
    img: "icons/magic/light/beam-rays-yellow-blue-large.webp",
    effectType: "Imunidade",
    description: "Imune a dano de Radiação (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-elem-sangue",
    name: "Imune: Sangue",
    img: "icons/magic/unholy/projectile-helix-blood-red.webp",
    effectType: "Imunidade Paranormal",
    description: "Imune a dano do elemento Sangue (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-elem-morte",
    name: "Imune: Morte",
    img: "icons/magic/death/skull-trio-badge-purple.webp",
    effectType: "Imunidade Paranormal",
    description: "Imune a dano do elemento Morte (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-elem-conhecimento",
    name: "Imune: Conhecimento",
    img: "icons/magic/symbols/star-solid-gold.webp",
    effectType: "Imunidade Paranormal",
    description: "Imune a dano do elemento Conhecimento (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-elem-energia",
    name: "Imune: Energia",
    img: "icons/magic/lightning/orb-ball-purple.webp",
    effectType: "Imunidade Paranormal",
    description: "Imune a dano do elemento Energia (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-elem-medo",
    name: "Imune: Medo",
    img: "icons/magic/defensive/barrier-shield-dome-blue-purple.webp",
    effectType: "Imunidade Paranormal",
    description: "Imune a dano do elemento Medo (exceto perda direta).",
    isImmunity: true
  },
  {
    id: "imune-armas-de-fogo",
    name: "Imune: Armas de Fogo",
    img: "icons/magic/defensive/shield-barrier-deflect-gold.webp",
    effectType: "Imunidade",
    description: "Imune a dano causado por armas de fogo (exceto perda direta).",
    isImmunity: true
  }
] as const;

export const CONDITION_MAP: Record<string, ConditionDefinition> = CONDITIONS_CATALOG.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<string, ConditionDefinition>
);

export interface RuleTableEntry {
  min: number;
  max: number;
  id: string;
  name: string;
  description: string;
  effect?: {
    kind:
      | "none"
      | "death"
      | "slow-death"
      | "condition"
      | "pv-delta"
      | "pd-delta"
      | "max-pv-delta"
      | "max-pd-delta"
      | "pavor-step"
      | "roll-pv-loss"
      | "roll-pd-loss"
      | "attr-penalty"
      | "skill-penalty"
      | "tept";
    conditionId?: string;
    amount?: number;
    formula?: string;
    attr?: AttributeKey;
    skills?: SkillKey[];
    persistent?: boolean;
  };
}

export const CRITICAL_FAILURE_TABLE: readonly RuleTableEntry[] = [
  {
    min: 1,
    max: 1,
    id: "vexame",
    name: "Vexame",
    description: "Descreva a ação de forma vergonhosa. Sem efeito mecânico adicional.",
    effect: { kind: "none" }
  },
  {
    min: 2,
    max: 2,
    id: "contusao",
    name: "Contusão",
    description: "Fica com o Físico enfraquecido (-1 passo).",
    effect: { kind: "condition", conditionId: "enfraquecido-fisico" }
  },
  {
    min: 3,
    max: 3,
    id: "desatencao",
    name: "Desatenção",
    description: "Fica com a Mente enfraquecida (-1 passo).",
    effect: { kind: "condition", conditionId: "enfraquecido-mente" }
  },
  {
    min: 4,
    max: 4,
    id: "irritacao",
    name: "Irritação",
    description: "Fica com a Emoção enfraquecida (-1 passo).",
    effect: { kind: "condition", conditionId: "enfraquecido-emocao" }
  },
  {
    min: 5,
    max: 5,
    id: "acidente",
    name: "Acidente",
    description: "Perde 1d4 PV.",
    effect: { kind: "roll-pv-loss", formula: "1d4" }
  },
  {
    min: 6,
    max: 6,
    id: "frustracao",
    name: "Frustração",
    description: "Perde 1d4 PD.",
    effect: { kind: "roll-pd-loss", formula: "1d4" }
  },
  {
    min: 7,
    max: 7,
    id: "perda",
    name: "Perda",
    description: "Um item carregado ou espaço de compra disponível se perde.",
    effect: { kind: "none" }
  },
  {
    min: 8,
    max: 8,
    id: "nada",
    name: "Sem Efeito Adicional",
    description: "Nenhum efeito adicional além da falha normal.",
    effect: { kind: "none" }
  }
] as const;

export const INJURY_TABLE: readonly RuleTableEntry[] = [
  {
    min: 1,
    max: 4,
    id: "morte-subita",
    name: "Morte Súbita",
    description: "Você morre! Hora de criar um personagem novo.",
    effect: { kind: "death" }
  },
  {
    min: 5,
    max: 10,
    id: "morte-lenta",
    name: "Morte Lenta",
    description:
      "Recupera 1 PV e acorda por adrenalina para um último ato na próxima rodada; ao fim dela, morre.",
    effect: { kind: "slow-death", amount: 1 }
  },
  {
    min: 11,
    max: 11,
    id: "laceracao-profunda",
    name: "Laceração Profunda",
    description: "Reduz PV máximos em 2. Acumulável até ser curada.",
    effect: { kind: "max-pv-delta", amount: -2, persistent: true }
  },
  {
    min: 12,
    max: 12,
    id: "olho-comprometido",
    name: "Olho Comprometido",
    description: "Sofre -1 em Percepção e Pontaria.",
    effect: { kind: "skill-penalty", skills: ["percepcao", "pontaria"], amount: -1, persistent: true }
  },
  {
    min: 13,
    max: 13,
    id: "mao-comprometida",
    name: "Mão Comprometida",
    description:
      "Perde o uso de uma mão/braço. Só empunha 1 item; -1 passo em tarefas de duas mãos.",
    effect: { kind: "none", persistent: true }
  },
  {
    min: 14,
    max: 14,
    id: "perna-comprometida",
    name: "Perna Comprometida",
    description: "Sofre -2 passos em movimentar-se e perseguição a pé.",
    effect: { kind: "none", persistent: true }
  },
  {
    min: 15,
    max: 15,
    id: "tendao-comprometido",
    name: "Tendão Comprometido",
    description: "Sofre -2 em Acrobacia.",
    effect: { kind: "skill-penalty", skills: ["acrobacia"], amount: -2, persistent: true }
  },
  {
    min: 16,
    max: 16,
    id: "musculo-comprometido",
    name: "Músculo Comprometido",
    description: "Sofre -2 em Atletismo.",
    effect: { kind: "skill-penalty", skills: ["atletismo"], amount: -2, persistent: true }
  },
  {
    min: 17,
    max: 17,
    id: "orgao-interno",
    name: "Órgão Interno Comprometido",
    description: "Sofre -2 em Vigor.",
    effect: { kind: "skill-penalty", skills: ["vigor"], amount: -2, persistent: true }
  },
  {
    min: 18,
    max: 18,
    id: "orgao-sensorial",
    name: "Órgão Sensorial Comprometido",
    description: "Sofre -2 em Percepção.",
    effect: { kind: "skill-penalty", skills: ["percepcao"], amount: -2, persistent: true }
  },
  {
    min: 19,
    max: 19,
    id: "cicatriz-assustadora",
    name: "Cicatriz Assustadora",
    description: "Sofre -2 em Carisma (Persuasão), mas recebe +1 em Intimidar.",
    effect: { kind: "skill-penalty", skills: ["carisma"], amount: -2, persistent: true }
  },
  {
    min: 20,
    max: 99,
    id: "surto-adrenalina",
    name: "Surto de Adrenalina",
    description: "Sem sequelas! Recupera 1 PV imediatamente.",
    effect: { kind: "pv-delta", amount: 1 }
  }
] as const;

export const TRAUMA_TABLE: readonly RuleTableEntry[] = [
  {
    min: 1,
    max: 5,
    id: "colapso-total",
    name: "Colapso Total",
    description: "Sua mente sucumbe ao horror. Seu corpo vira uma casca oca…",
    effect: { kind: "death" }
  },
  {
    min: 6,
    max: 6,
    id: "tept",
    name: "Transtorno de Estresse Pós-Traumático",
    description: "Sempre que sofre dano emocional, sofre +1 de dano.",
    effect: { kind: "tept", amount: 1, persistent: true }
  },
  {
    min: 7,
    max: 7,
    id: "degradacao-cognitiva",
    name: "Degradação Cognitiva",
    description: "Sofre -1 em testes de Mente.",
    effect: { kind: "attr-penalty", attr: "mente", amount: -1, persistent: true }
  },
  {
    min: 8,
    max: 8,
    id: "macula-psiquica",
    name: "Mácula Psíquica",
    description: "Sofre -1 em testes de Emoção.",
    effect: { kind: "attr-penalty", attr: "emocao", amount: -1, persistent: true }
  },
  {
    min: 9,
    max: 9,
    id: "chaga-da-alma",
    name: "Chaga da Alma",
    description: "Reduz PD máximos em 2 até ser curado.",
    effect: { kind: "max-pd-delta", amount: -2, persistent: true }
  },
  {
    min: 10,
    max: 10,
    id: "retracao-defensiva",
    name: "Retração Defensiva",
    description: "Sofre -2 em Carisma (Persuasão) e Intuição.",
    effect: { kind: "skill-penalty", skills: ["carisma", "intuicao"], amount: -2, persistent: true }
  },
  {
    min: 11,
    max: 13,
    id: "onda-de-medo",
    name: "Onda de Medo",
    description: "Recebe um dado de pavor (d6, ou aumenta 1 passo) até o fim da cena.",
    effect: { kind: "pavor-step", amount: 1 }
  },
  {
    min: 14,
    max: 15,
    id: "surto-psicotico",
    name: "Surto Psicótico",
    description: "Deve gastar a próxima ação atacando um ser aleatório na cena.",
    effect: { kind: "none" }
  },
  {
    min: 16,
    max: 17,
    id: "confusao",
    name: "Confusão",
    description: "Fica confuso.",
    effect: { kind: "condition", conditionId: "confuso" }
  },
  {
    min: 18,
    max: 19,
    id: "estupor-catatonico",
    name: "Estupor Catatônico",
    description: "Perde a próxima ação.",
    effect: { kind: "none" }
  },
  {
    min: 20,
    max: 99,
    id: "injecao-de-animo",
    name: "Injeção de Ânimo",
    description: "Sem sequelas! Recupera 1 PD imediatamente.",
    effect: { kind: "pd-delta", amount: 1 }
  }
] as const;

export const CONFUSED_TABLE: readonly RuleTableEntry[] = [
  {
    min: 1,
    max: 1,
    id: "murmurar",
    name: "Murmúrios Desconexos",
    description: "Fica parado murmurando palavras desconexas."
  },
  {
    min: 2,
    max: 2,
    id: "ajudar-inimigo",
    name: "Ação Desorientada",
    description: "Ajuda um inimigo (ou atrapalha um aliado se não houver inimigos)."
  },
  {
    min: 3,
    max: 3,
    id: "derrubar-item",
    name: "Larga Objeto",
    description: "Derruba um objeto empunhado, vestido ou carregado."
  },
  {
    min: 4,
    max: 4,
    id: "mover-aleatorio",
    name: "Movimento Aleatório",
    description: "Se movimenta em uma direção aleatória."
  },
  {
    min: 5,
    max: 5,
    id: "atacar-proximo",
    name: "Ataque Aleatório",
    description: "Ataca um ser próximo aleatório (ou a si mesmo se estiver sozinho)."
  },
  {
    min: 6,
    max: 6,
    id: "recuperar",
    name: "Lucidez",
    description: "A condição Confuso termina e você pode agir normalmente!"
  }
] as const;

export const PURSUER_ACTIONS_TABLE: readonly RuleTableEntry[] = [
  {
    min: 1,
    max: 1,
    id: "dois-numeros",
    name: "Escolha do Mestre",
    description: "O mestre fala dois números; descarte todos os dados de esconderijo iguais."
  },
  {
    min: 2,
    max: 2,
    id: "aproximacao",
    name: "Aproximação Perigosa",
    description:
      "Chega muito perto de um alvo. Ficar parado: perde 2d6 PD (ou Presença Perturbadora). Sair: perde todos os dados menos 1 (se só tinha 1, é descoberto)."
  },
  {
    min: 3,
    max: 3,
    id: "procurar-todos-2passos",
    name: "Procura Intensa (+2 passos)",
    description: "Procura todos rolando Percepção com +2 passos."
  },
  {
    min: 4,
    max: 4,
    id: "procurar-todos-1passo-1dado",
    name: "Procura Dupla (+1 passo, +1 dado)",
    description: "Procura todos rolando 2 dados com +1 passo."
  },
  {
    min: 5,
    max: 5,
    id: "procurar-todos-2dados",
    name: "Procura Ampla (+2 dados)",
    description: "Procura todos rolando 3 dados de Percepção."
  },
  {
    min: 6,
    max: 6,
    id: "procurar-todos-1passo",
    name: "Procura Focada (+1 passo)",
    description: "Procura todos rolando Percepção com +1 passo."
  },
  {
    min: 7,
    max: 7,
    id: "procurar-todos-1dado",
    name: "Procura Rápida (+1 dado)",
    description: "Procura todos rolando 2 dados de Percepção."
  },
  {
    min: 8,
    max: 8,
    id: "procurar-um-severo",
    name: "Caçada Severa (1 alvo)",
    description:
      "Procura 1 alvo com +3 passos (se maior dado d12), +2 passos/+1 dado (d10) ou +1 passo/+2 dados (d8 ou menor)."
  },
  {
    min: 9,
    max: 9,
    id: "procurar-um-medio",
    name: "Caçada Direta (1 alvo)",
    description:
      "Procura 1 alvo com +2 passos (se maior dado d12), +1 passo/+1 dado (d10) ou +2 dados (d8 ou menor)."
  },
  {
    min: 10,
    max: 10,
    id: "pausa",
    name: "Pausa",
    description: "O algoz para por um momento e não procura nesta rodada."
  }
] as const;

export const MENTAL_OVERLOAD_TABLE = {
  normal: { label: "Normal", damages: [null, null, null, "1", "1d4"] },
  desagradavel: { label: "Desagradável", damages: [null, null, "1", "1d4", "1d6"] },
  perturbador: { label: "Perturbador", damages: [null, "1", "1d4", "1d6", "2d4"] },
  abominavel: { label: "Abominável", damages: ["1d4", "1d6", "10", "2d4", "2d8"] }
} as const;

export type OverloadEnvironment = keyof typeof MENTAL_OVERLOAD_TABLE;

export const MANEUVERS = [
  { key: "agarrar", label: "Agarrar", description: "Exige soco/mão livre. Deixa o alvo Agarrado." },
  {
    key: "derrubar",
    label: "Derrubar",
    description: "Deixa o alvo Caído. Margem 5+: causa dano de impacto igual a RB."
  },
  {
    key: "desarmar",
    label: "Desarmar",
    description: "Derruba item empunhado. Margem 5+: pega ou arremessa longe."
  },
  {
    key: "empurrar",
    label: "Empurrar",
    description: "Empurra o alvo para trás. Margem 5+: deixa o alvo Caído."
  },
  {
    key: "quebrar",
    label: "Quebrar",
    description: "Causa o dano do ataque em um objeto empunhado ou vestido."
  }
] as const;

export type ManeuverKey = (typeof MANEUVERS)[number]["key"];

/* ============================================================================
 * ALCANCE, ALVO, ÁREA, DURAÇÃO & ATIVAÇÕES (Playtest Gamma p. 55–56 + D&D 5e)
 * ========================================================================== */

export const ALCANCES = ["pessoal", "curto", "longo", "ilimitado"] as const;
export type AlcanceKey = (typeof ALCANCES)[number];

export interface AlcanceInfo {
  label: string;
  shortLabel: string;
  description: string;
}

export const ALCANCE_INFO: Record<AlcanceKey, AlcanceInfo> = {
  pessoal: {
    label: "Pessoal",
    shortLabel: "Pessoal",
    description:
      "Afeta somente você e/ou objetos carregados, ou área que se origina a partir de você."
  },
  curto: {
    label: "Curto (~20m)",
    shortLabel: "Curto",
    description: "Alcança alvos a aproximadamente 20 metros ou na mesma zona."
  },
  longo: {
    label: "Longo (~100m)",
    shortLabel: "Longo",
    description: "Alcança alvos a aproximadamente 100 metros ou em qualquer zona da cena."
  },
  ilimitado: {
    label: "Ilimitado",
    shortLabel: "Ilimitado",
    description:
      "Alcança qualquer lugar no mundo (normalmente exige conhecer ou já ter estado no local)."
  }
};

export function normalizeAlcanceKey(raw?: string | null): AlcanceKey {
  const val = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (val.startsWith("pess") || val.startsWith("toq") || val === "self") return "pessoal";
  if (val.startsWith("long") || val.includes("100")) return "longo";
  if (val.startsWith("ilim") || val.startsWith("ext") || val.startsWith("glo")) return "ilimitado";
  return "curto";
}

export const ALVO_TIPOS = ["pessoal", "alvo", "area", "criacao"] as const;
export type AlvoTipo = (typeof ALVO_TIPOS)[number];

export const ALVO_TIPO_LABELS: Record<AlvoTipo, string> = {
  pessoal: "Pessoal (Você)",
  alvo: "Alvo (Seres / Objetos)",
  area: "Área (Template no Mapa)",
  criacao: "Criação / Invocação"
};

export const AREA_SHAPES = ["circle", "cone", "ray", "rect"] as const;
export type AreaShape = (typeof AREA_SHAPES)[number];

export interface AreaShapeInfo {
  label: string;
  defaultSize: number;
  hasWidth?: boolean;
  hasAngle?: boolean;
}

export const AREA_SHAPE_INFO: Record<AreaShape, AreaShapeInfo> = {
  circle: { label: "Círculo / Esfera", defaultSize: 6 },
  cone: { label: "Cone", defaultSize: 6, hasAngle: true },
  ray: { label: "Linha / Raio", defaultSize: 12, hasWidth: true },
  rect: { label: "Quadrado / Retângulo", defaultSize: 6 }
};

export const DURACAO_TIPOS = [
  "instantaneo",
  "rodadas",
  "sustentado",
  "cena",
  "ciclo-curto",
  "ciclo-longo",
  "permanente",
  "descarregar"
] as const;
export type DuracaoTipo = (typeof DURACAO_TIPOS)[number];

export const DURACAO_TIPO_LABELS: Record<DuracaoTipo, string> = {
  instantaneo: "Instantâneo",
  rodadas: "Rodadas",
  sustentado: "Sustentado",
  cena: "Cena",
  "ciclo-curto": "Ciclo Curto (até interlúdio)",
  "ciclo-longo": "Ciclo Longo (até hiato)",
  permanente: "Permanente",
  descarregar: "Descarregar"
};

export function normalizeDuracaoTipo(raw?: string | null): DuracaoTipo {
  const val = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (val.startsWith("sust")) return "sustentado";
  if (val.includes("rodada") || val.includes("turno")) return "rodadas";
  if (val.startsWith("cena")) return "cena";
  if (val.includes("curto") || val.includes("interl")) return "ciclo-curto";
  if (val.includes("longo") || val.includes("hiato")) return "ciclo-longo";
  if (val.startsWith("perm")) return "permanente";
  if (val.startsWith("desc")) return "descarregar";
  return "instantaneo";
}

export function formatDuracaoLabel(
  tipo: DuracaoTipo,
  valor = 1,
  custoValor = 1,
  custoTipo = "PD"
): string {
  switch (tipo) {
    case "rodadas":
      return `${Math.max(1, valor)} rodada${Math.max(1, valor) === 1 ? "" : "s"}`;
    case "sustentado":
      return `Sustentado (${Math.max(1, custoValor)} ${custoTipo}/rod.)`;
    case "cena":
      return "Cena";
    case "ciclo-curto":
      return "Ciclo Curto";
    case "ciclo-longo":
      return "Ciclo Longo";
    case "permanente":
      return "Permanente";
    case "descarregar":
      return "Descarregar";
    default:
      return "Instantâneo";
  }
}

export const ACTIVITY_TIPOS = [
  "ataque",
  "dano",
  "cura",
  "resistencia",
  "efeito",
  "criacao"
] as const;
export type ActivityTipo = (typeof ACTIVITY_TIPOS)[number];

export const ACTIVITY_TIPO_INFO: Record<ActivityTipo, { label: string; icon: string }> = {
  ataque: { label: "Ataque", icon: "fa-crosshairs" },
  dano: { label: "Dano", icon: "fa-burst" },
  cura: { label: "Cura", icon: "fa-heart" },
  resistencia: { label: "Resistência", icon: "fa-shield-alt" },
  efeito: { label: "Efeito / Utilidade", icon: "fa-sparkles" },
  criacao: { label: "Criação / Invocação", icon: "fa-dragon" }
};

export const AUTO_ROLL_TABLES = [
  "",
  "algoz",
  "falha-critica",
  "confuso",
  "lesao",
  "trauma"
] as const;
export type AutoRollTableKey = (typeof AUTO_ROLL_TABLES)[number];

export const AUTO_ROLL_TABLE_LABELS: Record<AutoRollTableKey, string> = {
  "": "Nenhuma",
  algoz: "Ações do Algoz (Perseguição · 1d10)",
  "falha-critica": "Falhas Críticas (1d8)",
  confuso: "Ações de Confuso (1d6)",
  lesao: "Tabela de Lesões (1d20)",
  trauma: "Tabela de Traumas (1d20)"
};
