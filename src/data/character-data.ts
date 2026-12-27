import {
  getPatamarBonus,
  getPatamarForLevel,
  type AttributeKey,
  type SkillKey
} from "../rules/constants";
import { getEffectiveAttributeDie } from "../rules/condition-engine";
import { calculateEncumbrance, type EncumbranceItem } from "../rules/damage-engine";
import type { ActorDerivedCharacter } from "../types/models";

function defineSchema() {
  const fields = foundry.data.fields;

  const scoreField = (initial = 6) =>
    new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial,
      min: 4,
      max: 12
    });

  const skillField = (defaultBase: AttributeKey, defaultSub = "") =>
    new fields.SchemaField({
      value: new fields.NumberField({
        required: true,
        nullable: false,
        integer: true,
        initial: 4,
        min: 4,
        max: 12
      }),
      base: new fields.StringField({ required: true, nullable: false, initial: defaultBase }),
      sub: new fields.StringField({ required: true, nullable: false, initial: defaultSub })
    });

  const resourceField = (initial = 10, includeNonLethal = false) =>
    new fields.SchemaField({
      value: new fields.NumberField({ required: true, nullable: false, integer: true, initial }),
      max: new fields.NumberField({ required: true, nullable: false, integer: true, initial }),
      temp: new fields.NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
      ...(includeNonLethal
        ? {
            nonLethal: new fields.NumberField({
              required: true,
              nullable: false,
              integer: true,
              initial: 0,
              min: 0
            })
          }
        : {})
    });

  const sequelaSchema = () =>
    new fields.SchemaField({
      id: new fields.StringField({ required: true, nullable: false, initial: "" }),
      nome: new fields.StringField({ required: true, nullable: false, initial: "" }),
      efeito: new fields.StringField({ required: true, nullable: false, initial: "" }),
      active: new fields.BooleanField({ required: true, nullable: false, initial: true }),
      attr: new fields.StringField({ required: false, nullable: false, initial: "" }),
      skills: new fields.ArrayField(new fields.StringField({ nullable: false }), { initial: [] }),
      amount: new fields.NumberField({ required: false, nullable: false, integer: true, initial: 0 }),
      kind: new fields.StringField({ required: false, nullable: false, initial: "" })
    });

  return {
    perfil: new fields.StringField({ nullable: false, initial: "" }),
    vocacao: new fields.StringField({ nullable: false, initial: "" }),
    ocupacao: new fields.StringField({ nullable: false, initial: "" }),
    nivel: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 1,
      min: 1,
      max: 10
    }),
    nex: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 5,
      min: 0,
      max: 100
    }),
    patamar: new fields.StringField({ nullable: false, initial: "iniciante" }),
    themeColor: new fields.StringField({ nullable: false, initial: "#c52222" }),
    history: new fields.HTMLField({ initial: "" }),
    pecado: new fields.StringField({ nullable: false, initial: "" }),
    relacoes: new fields.ArrayField(
      new fields.SchemaField({
        name: new fields.StringField({ required: true, nullable: false, initial: "" }),
        score: new fields.NumberField({
          required: true,
          nullable: false,
          integer: true,
          initial: 1,
          min: 1,
          max: 3
        }),
        notes: new fields.StringField({ required: false, nullable: false, initial: "" })
      }),
      { initial: [] }
    ),

    pv: resourceField(10, true),
    pd: resourceField(10, false),
    pa: new fields.SchemaField({
      value: new fields.NumberField({
        required: true,
        nullable: false,
        integer: true,
        initial: 0,
        min: 0
      }),
      max: new fields.NumberField({
        required: true,
        nullable: false,
        integer: true,
        initial: 0,
        min: 0
      })
    }),
    pavor: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 0,
      min: 0,
      max: 12
    }),
    riqueza: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 2,
      min: 1,
      max: 7
    }),
    espacosCompraGastos: new fields.SchemaField({
      I: new fields.NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
      II: new fields.NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
      III: new fields.NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
      IV: new fields.NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
      V: new fields.NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
      VI: new fields.NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 })
    }),
    treinamentos: new fields.SchemaField({
      historicas: new fields.BooleanField({ required: true, nullable: false, initial: false }),
      taticas: new fields.BooleanField({ required: true, nullable: false, initial: false }),
      pesadas: new fields.BooleanField({ required: true, nullable: false, initial: false }),
      vestuarioHistorico: new fields.BooleanField({ required: true, nullable: false, initial: false }),
      vestuarioTatico: new fields.BooleanField({ required: true, nullable: false, initial: false }),
      vestuarioPesado: new fields.BooleanField({ required: true, nullable: false, initial: false })
    }),
    rd: new fields.SchemaField({
      geral: new fields.NumberField({
        required: true,
        nullable: false,
        integer: true,
        initial: 0,
        min: 0
      }),
      porTipo: new fields.ObjectField({ initial: {} }),
      excecaoTipos: new fields.ArrayField(new fields.StringField({ nullable: false }), {
        initial: []
      }),
      excecaoElementos: new fields.ArrayField(new fields.StringField({ nullable: false }), {
        initial: []
      }),
      imunidadesTipos: new fields.ArrayField(new fields.StringField({ nullable: false }), {
        initial: []
      }),
      imunidadesElementos: new fields.ArrayField(new fields.StringField({ nullable: false }), {
        initial: []
      }),
      resistenciasTipos: new fields.ArrayField(new fields.StringField({ nullable: false }), {
        initial: []
      }),
      resistenciasElementos: new fields.ArrayField(new fields.StringField({ nullable: false }), {
        initial: []
      }),
      imuneArmasDeFogo: new fields.BooleanField({ required: true, nullable: false, initial: false })
    }),
    lesaoCount: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 0,
      min: 0
    }),
    traumaCount: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 0,
      min: 0
    }),
    lesoes: new fields.ArrayField(sequelaSchema(), { initial: [] }),
    traumas: new fields.ArrayField(sequelaSchema(), { initial: [] }),
    esconderijo: new fields.ArrayField(
      new fields.SchemaField({
        die: new fields.NumberField({ required: true, nullable: false, integer: true, initial: 6 }),
        value: new fields.NumberField({ required: true, nullable: false, integer: true, initial: 1 })
      }),
      { initial: [] }
    ),
    folego: new fields.SchemaField({
      value: new fields.NumberField({
        required: true,
        nullable: false,
        integer: true,
        initial: 2,
        min: 0
      }),
      max: new fields.NumberField({
        required: true,
        nullable: false,
        integer: true,
        initial: 2,
        min: 0
      })
    }),
    combatState: new fields.SchemaField({
      actionUsed: new fields.BooleanField({ required: true, nullable: false, initial: false }),
      extraActionUsed: new fields.BooleanField({ required: true, nullable: false, initial: false }),
      mirandoTargetId: new fields.StringField({ required: true, nullable: false, initial: "" }),
      fintadoTargetId: new fields.StringField({ required: true, nullable: false, initial: "" })
    }),
    pinnedActions: new fields.ArrayField(new fields.StringField({ nullable: false }), {
      initial: []
    }),

    atributos: new fields.SchemaField({
      fisico: scoreField(6),
      mente: scoreField(6),
      emocao: scoreField(6)
    }),

    pericias: new fields.SchemaField({
      acrobacia: skillField("fisico"),
      aptidao: skillField("mente", "-"),
      atletismo: skillField("fisico"),
      carisma: skillField("emocao"),
      crime: skillField("fisico"),
      disciplina: skillField("emocao"),
      enganacao: skillField("emocao"),
      furtividade: skillField("fisico"),
      inspecionar: skillField("mente"),
      intimidar: skillField("emocao"),
      intuicao: skillField("emocao"),
      luta: skillField("fisico"),
      maquinas: skillField("mente"),
      medicina: skillField("mente"),
      ocultismo: skillField("mente"),
      percepcao: skillField("mente"),
      pontaria: skillField("fisico"),
      sobrevivencia: skillField("mente"),
      tecnologia: skillField("mente"),
      vigor: skillField("fisico")
    })
  };
}

export class CharacterData extends foundry.abstract.TypeDataModel<
  ReturnType<typeof defineSchema>,
  Actor.Implementation
> {
  static defineSchema = defineSchema;

  static override migrateData(source: Record<string, unknown>): Record<string, unknown> {
    if (!source || typeof source !== "object") return super.migrateData(source);
    const pericias = source.pericias as Record<string, unknown> | undefined;
    if (pericias && typeof pericias === "object") {
      if ("pesquisar" in pericias && !("inspecionar" in pericias)) {
        pericias.inspecionar = pericias.pesquisar;
      }
      if ("persuasao" in pericias && !("carisma" in pericias)) {
        pericias.carisma = pericias.persuasao;
      }
      delete pericias.pesquisar;
      delete pericias.persuasao;
    }
    if (typeof source.ocupacao === "string" && source.ocupacao && !source.vocacao) {
      source.vocacao = source.ocupacao;
    }
    return super.migrateData(source);
  }

  override prepareDerivedData(): void {
    const parent = this.parent as Actor.Implementation & { op2Derived?: ActorDerivedCharacter };
    if (!parent) return;

    const activeStatuses = new Set<string>();
    for (const effect of parent.effects.values()) {
      if (effect.disabled) continue;
      for (const s of effect.statuses ?? []) activeStatuses.add(String(s));
    }

    const effectiveAttrs: Record<AttributeKey, number> = {
      fisico: getEffectiveAttributeDie(this.atributos.fisico, activeStatuses, "fisico"),
      mente: getEffectiveAttributeDie(this.atributos.mente, activeStatuses, "mente"),
      emocao: getEffectiveAttributeDie(this.atributos.emocao, activeStatuses, "emocao")
    };

    const skillPenalties: Partial<Record<SkillKey, number>> = {};
    const attrPenalties: Partial<Record<AttributeKey, number>> = {};
    let hasTept = false;

    const allSequelas = [...(this.lesoes ?? []), ...(this.traumas ?? [])];
    for (const seq of allSequelas) {
      if (!seq.active) continue;
      if (seq.kind === "tept" || seq.id === "tept") hasTept = true;
      if (seq.kind === "attr-penalty" && seq.attr) {
        const key = seq.attr as AttributeKey;
        attrPenalties[key] = (attrPenalties[key] ?? 0) + (seq.amount ?? 0);
      }
      if (seq.kind === "skill-penalty" && seq.skills?.length) {
        for (const sk of seq.skills) {
          const key = sk as SkillKey;
          skillPenalties[key] = (skillPenalties[key] ?? 0) + (seq.amount ?? 0);
        }
      }
    }

    // Special case: Cicatriz Assustadora also grants +1 Intimidar (p. 59)
    if (this.lesoes?.some((l) => l.active && l.id === "cicatriz-assustadora")) {
      skillPenalties.intimidar = (skillPenalties.intimidar ?? 0) + 1;
    }

    const encItems: EncumbranceItem[] = [];
    let paMaxFromArmor = 0;
    let rdBonusFromArmor = 0;
    for (const item of parent.items.values()) {
      const sys = item.system as unknown as Record<string, unknown>;
      if (item.type === "arma") {
        encItems.push({
          type: "arma",
          espacos: Number(sys.espacos ?? 1),
          quantidade: Number(sys.quantidade ?? 1),
          equipado: Boolean(sys.equipado),
          empunhadura: (sys.empunhadura as "uma-mao" | "duas-maos") ?? "uma-mao",
          cosmetico: Boolean(sys.cosmetico)
        });
      } else if (item.type === "protecao") {
        const isWorn = Boolean(sys.vestido);
        if (isWorn) {
          paMaxFromArmor += Math.max(0, Number(sys.paBonus ?? 0));
          rdBonusFromArmor += Math.max(0, Number(sys.rdBonus ?? 0));
        }
        encItems.push({
          type: "protecao",
          espacos: Number(sys.espacos ?? 1),
          quantidade: Number(sys.quantidade ?? 1),
          vestido: isWorn,
          cosmetico: Boolean(sys.cosmetico)
        });
      } else if (item.type === "equipamento") {
        encItems.push({
          type: "equipamento",
          espacos: Number(sys.espacos ?? 0.5),
          quantidade: Number(sys.quantidade ?? 1),
          equipado: Boolean(sys.empunhado),
          vestido: Boolean(sys.vestido),
          cosmetico: Boolean(sys.cosmetico)
        });
      }
    }

    const hasMaoComprometida = Boolean(
      this.lesoes?.some((l) => l.active && l.id === "mao-comprometida")
    );
    const encumbrance = calculateEncumbrance(
      encItems,
      effectiveAttrs.fisico,
      hasMaoComprometida
    );
    const patamarEfetivo = getPatamarForLevel(this.nivel);
    const patamarBonus = getPatamarBonus(patamarEfetivo);

    // Fôlego = metade do dado de Vigor (p. 80); Fatigado -2; Exausto = 0 (p. 62)
    let folegoMax = Math.floor(this.pericias.vigor.value / 2);
    if (activeStatuses.has("exausto")) folegoMax = 0;
    else if (activeStatuses.has("fatigado")) folegoMax = Math.max(0, folegoMax - 2);

    parent.op2Derived = {
      effectiveAttrs,
      skillPenalties,
      attrPenalties,
      hasTept,
      patamarEfetivo,
      patamarBonus,
      folegoMax,
      paMaxFromArmor,
      rdBonusFromArmor,
      encumbrance
    };
  }
}
