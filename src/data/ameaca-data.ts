import type { AttributeKey } from "../rules/constants";
import { getEffectiveAttributeDie } from "../rules/condition-engine";
import type { ActorDerivedAmeaca } from "../types/models";

function defineSchema() {
  const fields = foundry.data.fields;

  const scoreField = (initial = 8) =>
    new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial,
      min: 4,
      max: 20
    });

  const skillField = (defaultBase: AttributeKey) =>
    new fields.SchemaField({
      value: new fields.NumberField({
        required: true,
        nullable: false,
        integer: true,
        initial: 4,
        min: 4,
        max: 20
      }),
      base: new fields.StringField({ required: true, nullable: false, initial: defaultBase }),
      sub: new fields.StringField({ required: true, nullable: false, initial: "" })
    });

  const resourceField = (initial = 40) =>
    new fields.SchemaField({
      value: new fields.NumberField({ required: true, nullable: false, integer: true, initial }),
      max: new fields.NumberField({ required: true, nullable: false, integer: true, initial }),
      temp: new fields.NumberField({ required: true, nullable: false, integer: true, initial: 0 })
    });

  return {
    elemento: new fields.StringField({ nullable: false, initial: "conhecimento" }),
    tamanho: new fields.StringField({ nullable: false, initial: "Médio" }),
    themeColor: new fields.StringField({ nullable: false, initial: "#d4a017" }),
    descricao: new fields.HTMLField({ initial: "" }),
    taticas: new fields.HTMLField({ initial: "" }),

    pv: resourceField(40),
    pd: resourceField(20),

    fases: new fields.ArrayField(
      new fields.SchemaField({
        nome: new fields.StringField({ required: true, nullable: false, initial: "Fase 1" }),
        pvMax: new fields.NumberField({
          required: true,
          nullable: false,
          integer: true,
          initial: 40,
          min: 1
        }),
        bonusDie: new fields.NumberField({
          required: true,
          nullable: false,
          integer: true,
          initial: 0,
          min: 0
        })
      }),
      { initial: [{ nome: "Fase 1", pvMax: 40, bonusDie: 0 }] }
    ),
    faseAtual: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 0,
      min: 0
    }),
    acoesPorRodada: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 1,
      min: 1
    }),

    atributos: new fields.SchemaField({
      fisico: scoreField(8),
      mente: scoreField(8),
      emocao: scoreField(8)
    }),

    pericias: new fields.SchemaField({
      acrobacia: skillField("fisico"),
      aptidao: skillField("mente"),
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

    presencaAterradora: new fields.SchemaField({
      ativa: new fields.BooleanField({ required: true, nullable: false, initial: false }),
      danoFormula: new fields.StringField({ required: true, nullable: false, initial: "2d8" }),
      dt: new fields.NumberField({ required: true, nullable: false, integer: true, initial: 13 }),
      nexImune: new fields.NumberField({
        required: true,
        nullable: false,
        integer: true,
        initial: 45
      }),
      aplicaPavor: new fields.BooleanField({ required: true, nullable: false, initial: true })
    }),

    acoes: new fields.ArrayField(
      new fields.SchemaField({
        id: new fields.StringField({ required: true, nullable: false, initial: "" }),
        nome: new fields.StringField({ required: true, nullable: false, initial: "Ataque" }),
        fase: new fields.StringField({
          required: true,
          nullable: false,
          initial: "corpo-a-corpo"
        }),
        tipo: new fields.StringField({ required: true, nullable: false, initial: "ataque" }),
        atributo: new fields.StringField({ required: true, nullable: false, initial: "fisico" }),
        pericia: new fields.StringField({ required: true, nullable: false, initial: "luta" }),
        danoMod: new fields.NumberField({
          required: true,
          nullable: false,
          integer: true,
          initial: 0
        }),
        danoFormula: new fields.StringField({ required: true, nullable: false, initial: "" }),
        danoTipo: new fields.StringField({ required: true, nullable: false, initial: "impacto" }),
        danoElemento: new fields.StringField({
          required: true,
          nullable: false,
          initial: "mundano"
        }),
        alcance: new fields.StringField({ required: true, nullable: false, initial: "Curto" }),
        resistenciaPericia: new fields.StringField({
          required: true,
          nullable: false,
          initial: "disciplina"
        }),
        resistenciaDt: new fields.NumberField({
          required: true,
          nullable: false,
          integer: true,
          initial: 10
        }),
        resistenciaEfeito: new fields.StringField({
          required: true,
          nullable: false,
          initial: "metade"
        }),
        aplicaCondicao: new fields.StringField({ required: true, nullable: false, initial: "" }),
        aplicaPavor: new fields.BooleanField({ required: true, nullable: false, initial: false }),
        descricao: new fields.StringField({ required: true, nullable: false, initial: "" })
      }),
      { initial: [] }
    )
  };
}

export class AmeacaData extends foundry.abstract.TypeDataModel<
  ReturnType<typeof defineSchema>,
  Actor.Implementation
> {
  static defineSchema = defineSchema;

  override prepareDerivedData(): void {
    const parent = this.parent as Actor.Implementation & { op2Derived?: ActorDerivedAmeaca };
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

    const currentPhase = this.fases?.[this.faseAtual];
    parent.op2Derived = {
      effectiveAttrs,
      activePhaseBonusDie: currentPhase?.bonusDie ?? 0,
      activePhaseName: currentPhase?.nome ?? `Fase ${this.faseAtual + 1}`
    };
  }
}
