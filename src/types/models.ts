import {
  type ActivityTipo,
  type AlcanceKey,
  type AlvoTipo,
  type AreaShape,
  type AttributeKey,
  type AutoRollTableKey,
  type DamageType,
  type DuracaoTipo,
  type ElementType,
  type PavorDie,
  type SkillKey,
  type WeaponTraitKey,
  type CombatPhase
} from "../rules/constants";

export interface ResourceData {
  value: number;
  max: number;
  temp: number;
  nonLethal?: number;
}

export interface SkillData {
  value: number;
  base: AttributeKey;
  sub: string;
}

export interface RelationData {
  name: string;
  score: number;
  notes: string;
}

export interface SequelaData {
  id: string;
  nome: string;
  efeito: string;
  active: boolean;
  attr?: string;
  skills?: string[];
  amount?: number;
  kind?: string;
}

export interface EsconderijoDie {
  die: number;
  value: number;
}

export interface RdConfig {
  geral: number;
  porTipo: Partial<Record<DamageType, number>>;
  excecaoTipos: DamageType[];
  excecaoElementos: ElementType[];
  imunidadesTipos: DamageType[];
  imunidadesElementos: ElementType[];
  resistenciasTipos: DamageType[];
  resistenciasElementos: ElementType[];
  imuneArmasDeFogo: boolean;
}

export interface CharacterSystemData {
  perfil: string;
  vocacao: string;
  ocupacao: string;
  nivel: number;
  nex: number;
  patamar: string;
  themeColor: string;
  history: string;
  pecado: string;
  relacoes: RelationData[];
  pv: ResourceData;
  pd: ResourceData;
  pa: { value: number; max: number };
  pavor: PavorDie;
  riqueza: number;
  espacosCompraGastos: {
    I: number;
    II: number;
    III: number;
    IV: number;
    V: number;
    VI: number;
  };
  treinamentos: {
    historicas: boolean;
    taticas: boolean;
    pesadas: boolean;
    vestuarioHistorico: boolean;
    vestuarioTatico: boolean;
    vestuarioPesado: boolean;
  };
  rd: RdConfig;
  lesaoCount: number;
  traumaCount: number;
  lesoes: SequelaData[];
  traumas: SequelaData[];
  esconderijo: EsconderijoDie[];
  folego: { value: number; max: number };
  combatState: {
    actionUsed: boolean;
    extraActionUsed: boolean;
    mirandoTargetId: string;
    fintadoTargetId: string;
  };
  pinnedActions?: string[];
  atributos: Record<AttributeKey, number>;
  pericias: Record<SkillKey, SkillData>;
}

export interface ThreatPhase {
  nome: string;
  pvMax: number;
  bonusDie: number;
}

export interface ThreatAction {
  id: string;
  nome: string;
  fase: CombatPhase;
  tipo: "ataque" | "resistencia" | "especial";
  atributo: AttributeKey;
  pericia: SkillKey;
  danoMod: number;
  danoFormula: string;
  danoTipo: DamageType;
  danoElemento: ElementType;
  alcance: string;
  resistenciaPericia: string;
  resistenciaDt: number;
  resistenciaEfeito: "evita" | "parcial" | "metade" | "";
  aplicaCondicao: string;
  aplicaPavor: boolean;
  descricao: string;
}

export interface AmeacaSystemData {
  elemento: ElementType;
  tamanho: string;
  themeColor: string;
  descricao: string;
  taticas: string;
  pv: { value: number; max: number; temp: number };
  pd: { value: number; max: number; temp: number };
  fases: ThreatPhase[];
  faseAtual: number;
  acoesPorRodada: number;
  atributos: Record<AttributeKey, number>;
  pericias: Record<SkillKey, SkillData>;
  rd: RdConfig;
  presencaAterradora: {
    ativa: boolean;
    danoFormula: string;
    dt: number;
    nexImune: number;
    aplicaPavor: boolean;
  };
  acoes: ThreatAction[];
}

export interface ItemCost {
  amount: number;
  type: "PD" | "PV";
}

export interface ItemActivity {
  id: string;
  name: string;
  tipo: ActivityTipo;
  alcance: AlcanceKey;
  alvoTipo: AlvoTipo;
  alvoTexto: string;
  areaShape: AreaShape;
  areaSize: number;
  areaWidth: number;
  areaAngle: number;
  criacaoActorUuid: string;
  criacaoActorName: string;
  criacaoActorImg: string;
  duracaoTipo: DuracaoTipo;
  duracaoValor: number;
  sustentadoCustoValor: number;
  sustentadoCustoTipo: "PD" | "PV";
  costs: ItemCost[];
  danoFormula: string;
  danoTipo: DamageType;
  danoElemento: ElementType;
  isPerda: boolean;
  curaFormula: string;
  curaRecurso: "pv" | "pd";
  testeResistencia: {
    ativo: boolean;
    pericia: SkillKey;
    efeito: "evita" | "parcial" | "metade";
    dtFixa?: number;
    nexImune?: number;
  };
  tabelaRolagem?: AutoRollTableKey | string;
  atributoChave: AttributeKey;
  aplicaCondicao: string;
  aplicaCondicoes: string[];
  aplicaPavor: boolean;
  descricao: string;
}

export interface TargetingDurationFields {
  alvoTipo: AlvoTipo;
  alvoTexto: string;
  areaShape: AreaShape;
  areaSize: number;
  areaWidth: number;
  areaAngle: number;
  criacaoActorUuid: string;
  criacaoActorName: string;
  criacaoActorImg: string;
  duracaoTipo: DuracaoTipo;
  duracaoValor: number;
  sustentadoCustoValor: number;
  sustentadoCustoTipo: "PD" | "PV";
  atividades: ItemActivity[];
}

export interface HabilidadeSystemData extends TargetingDurationFields {
  description: string;
  tipo: "ativa" | "passiva" | "engatilhada";
  fase: CombatPhase | "livre" | "reacao";
  alcance: string;
  alvo: string;
  duracao: string;
  sustentadoCusto: string;
  atributoChave: AttributeKey;
  testeResistencia: {
    ativo: boolean;
    pericia: SkillKey;
    efeito: "evita" | "parcial" | "metade";
    dtFixa?: number;
    nexImune?: number;
  };
  tabelaRolagem?: AutoRollTableKey | string;
  danoFormula: string;
  danoTipo: DamageType;
  danoElemento: ElementType;
  isPerda: boolean;
  curaFormula: string;
  curaRecurso: "pv" | "pd";
  aplicaCondicao: string;
  aplicaCondicoes: string[];
  aplicaPavor: boolean;
  bonusDie: number;
  stepMod: number;
  costs: ItemCost[];
  isFavorite: boolean;
  uses: { value: number; max: number };
}

export interface ArmaSystemData extends TargetingDurationFields {
  description: string;
  treinamento: "simples" | "historicas" | "taticas" | "pesadas";
  proposito: "corpo-a-corpo" | "distancia";
  empunhadura: "uma-mao" | "duas-maos";
  pericia: SkillKey | "";
  alcance: AlcanceKey | string;
  preco: number;
  espacos: number;
  quantidade: number;
  danoMod: number;
  danoTipo: DamageType;
  danoElemento: ElementType;
  naoLetal: boolean;
  tracos: WeaponTraitKey[];
  municao: { value: number; max: number; tipo: string };
  equipado: boolean;
  isFavorite: boolean;
  cosmetico: boolean;
  aplicaCondicao: string;
  aplicaCondicoes: string[];
}

export interface ProtecaoSystemData {
  description: string;
  treinamento: "simples" | "historicas" | "taticas" | "pesadas";
  preco: number;
  espacos: number;
  quantidade: number;
  paBonus: number;
  rdBonus: number;
  rdTipos: DamageType[];
  vestido: boolean;
  cosmetico: boolean;
}

export interface EquipamentoSystemData extends TargetingDurationFields {
  description: string;
  categoria: "geral" | "medicamento" | "municao" | "ferramenta" | "paranormal";
  alcance: string;
  preco: number;
  espacos: number;
  quantidade: number;
  uses: { value: number; max: number };
  curaFormula: string;
  curaRecurso: "pv" | "pd";
  danoFormula: string;
  danoTipo: DamageType;
  danoElemento: ElementType;
  aplicaCondicao: string;
  aplicaCondicoes: string[];
  bonusDie: number;
  stepMod: number;
  empunhado: boolean;
  vestido: boolean;
  isFavorite: boolean;
  cosmetico: boolean;
}

export interface PerfilGrant {
  level: number;
  uuid: string;
  name: string;
}

export interface PerfilSystemData {
  description: string;
  themeColor: string;
  grants: PerfilGrant[];
}

export interface VocacaoSystemData {
  description: string;
  grants: PerfilGrant[];
}

export interface OcupacaoSystemData {
  description: string;
}

export interface RollDialogResult {
  selectedAttrKey: AttributeKey;
  finalAttrValue: number;
  finalSkillValue: number | null;
  bonusDice: number[];
  stepMod: number;
  numericMod: number;
  pavorMode: "normal" | "controlar" | "abracar";
  dt: number | null;
  range?: "short" | "long";
  adaptableTwoHanded?: boolean;
  invertLethality?: boolean;
  useRajada?: boolean;
  useAlongada?: boolean;
  targetCover?: "none" | "leve" | "total";
  targetConcealment?: "none" | "leve" | "total";
}

export interface ActorDerivedCharacter {
  effectiveAttrs: Record<AttributeKey, number>;
  skillPenalties: Partial<Record<SkillKey, number>>;
  attrPenalties: Partial<Record<AttributeKey, number>>;
  hasTept: boolean;
  patamarEfetivo: string;
  patamarBonus: number;
  folegoMax: number;
  paMaxFromArmor: number;
  rdBonusFromArmor: number;
  encumbrance: {
    usedSpaces: number;
    normalLimit: number;
    maxLimit: number;
    isOverloaded: boolean;
    isOverMax: boolean;
    handsUsed: number;
    handsMax: number;
    wornUsed: number;
    wornMax: number;
  };
}

export interface ActorDerivedAmeaca {
  effectiveAttrs: Record<AttributeKey, number>;
  activePhaseBonusDie: number;
  activePhaseName: string;
}

export interface DamageUndoSnapshot {
  targetUuid: string;
  resourceKey: "pv" | "pd";
  oldValue: number;
  oldTemp: number;
  oldNonLethal: number;
  oldPa: number;
  paSpent?: number;
  applied: boolean;
}

export interface ChatDamagePayload {
  amount: number;
  damageType: DamageType;
  element: ElementType;
  isLoss?: boolean;
  isFirearm?: boolean;
  isPungente?: boolean;
  isNonLethal?: boolean;
  targetUuids: string[];
  label: string;
  sourceActorUuid?: string;
}

export interface TemplateChatPayload {
  shape: AreaShape;
  size: number;
  width?: number;
  angle?: number;
  label: string;
  color?: string;
  casterUuid?: string;
}

export interface SummonChatPayload {
  actorUuid: string;
  actorName: string;
  actorImg: string;
  casterUuid?: string;
  label: string;
}

export interface EffectDurationMeta {
  duracaoTipo: DuracaoTipo;
  duracaoValor?: number;
  sustentadoCustoValor?: number;
  sustentadoCustoTipo?: "PD" | "PV";
  sourceActorUuid?: string;
  abilityName?: string;
}

export interface SustainedUpkeepPayload {
  actorUuid: string;
  abilityName: string;
  costAmount: number;
  costType: "PD" | "PV";
}

export interface Op2ChatFlags {
  kind?: "test" | "attack" | "maneuver" | "ability" | "damage" | "save" | "lesao" | "trauma" | "fumble" | "pursuer" | "info";
  damage?: ChatDamagePayload;
  undoSnapshots?: DamageUndoSnapshot[];
  template?: TemplateChatPayload;
  summon?: SummonChatPayload;
  effectDuration?: EffectDurationMeta;
  sustainedUpkeep?: SustainedUpkeepPayload;
  save?: {
    pericia: SkillKey;
    dt: number;
    efeito: "evita" | "parcial" | "metade";
    damageAmount?: number;
    damageType?: DamageType;
    damageElement?: ElementType;
    isLoss?: boolean;
    nexImune?: number;
    aplicaCondicao?: string;
    aplicaCondicoes?: string[];
    aplicaPavor?: boolean;
    label: string;
  };
  attack?: {
    attackerUuid: string;
    attackTotal: number;
    attackRa: number;
    attackType: "melee" | "ranged";
    targetUuids: string[];
  };
  maneuver?: {
    maneuverKey: string;
    attackerUuid: string;
    attackTotal: number;
    attackRa: number;
    rb: number;
    targetUuids: string[];
  };
  conditionToApply?: string;
  conditionsToApply?: string[];
  itemEffects?: Array<{
    name: string;
    img: string;
    description?: string;
    effectData: Record<string, unknown>;
  }>;
  heal?: {
    amount: number;
    resource: "pv" | "pd";
    targetUuids: string[];
    label: string;
  };
  lesao?: {
    actorUuid: string;
    dt: number;
    nonLethalBonus: boolean;
  };
  trauma?: {
    actorUuid: string;
    dt: number;
  };
}

export type Op2ActorSystem = CharacterSystemData & AmeacaSystemData;
export type Op2ItemSystem = HabilidadeSystemData &
  ArmaSystemData &
  ProtecaoSystemData &
  EquipamentoSystemData &
  PerfilSystemData &
  VocacaoSystemData &
  OcupacaoSystemData;

export type Op2ActorLike = Actor.Implementation & {
  op2Derived?: ActorDerivedCharacter & ActorDerivedAmeaca;
};

export type Op2ItemLike = Item.Implementation;

export function getActorSystem(actor: Actor.Implementation): Op2ActorSystem {
  return actor.system as unknown as Op2ActorSystem;
}

export function getActorSourceSystem(actor: Actor.Implementation): Op2ActorSystem {
  return (actor as unknown as { _source: { system: Op2ActorSystem } })._source.system;
}

export function getItemSystem(item: Item.Implementation): Op2ItemSystem {
  return item.system as unknown as Op2ItemSystem;
}

export function callOp2Hook(name: string, payload: unknown): void {
  (Hooks.callAll as (hook: string, ...args: unknown[]) => boolean)(name, payload);
}
