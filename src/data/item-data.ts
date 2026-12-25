function defineActivitySchema() {
  const fields = foundry.data.fields;
  return new fields.SchemaField({
    id: new fields.StringField({ required: true, nullable: false, initial: "" }),
    name: new fields.StringField({ required: true, nullable: false, initial: "Nova Ativação" }),
    tipo: new fields.StringField({ required: true, nullable: false, initial: "dano" }),
    alcance: new fields.StringField({ required: true, nullable: false, initial: "curto" }),
    alvoTipo: new fields.StringField({ required: true, nullable: false, initial: "alvo" }),
    alvoTexto: new fields.StringField({ required: true, nullable: false, initial: "" }),
    areaShape: new fields.StringField({ required: true, nullable: false, initial: "circle" }),
    areaSize: new fields.NumberField({ required: true, nullable: false, initial: 6, min: 1 }),
    areaWidth: new fields.NumberField({ required: true, nullable: false, initial: 1.5, min: 0.5 }),
    areaAngle: new fields.NumberField({
      required: true,
      nullable: false,
      initial: 53.13,
      min: 1,
      max: 360
    }),
    criacaoActorUuid: new fields.StringField({ required: true, nullable: false, initial: "" }),
    criacaoActorName: new fields.StringField({ required: true, nullable: false, initial: "" }),
    criacaoActorImg: new fields.StringField({ required: true, nullable: false, initial: "" }),
    duracaoTipo: new fields.StringField({ required: true, nullable: false, initial: "instantaneo" }),
    duracaoValor: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 1,
      min: 1
    }),
    sustentadoCustoValor: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 1,
      min: 1
    }),
    sustentadoCustoTipo: new fields.StringField({ required: true, nullable: false, initial: "PD" }),
    costs: new fields.ArrayField(
      new fields.SchemaField({
        amount: new fields.NumberField({
          required: true,
          nullable: false,
          integer: true,
          initial: 1,
          min: 1
        }),
        type: new fields.StringField({ required: true, nullable: false, initial: "PD" })
      }),
      { initial: [] }
    ),
    danoFormula: new fields.StringField({ required: true, nullable: false, initial: "" }),
    danoTipo: new fields.StringField({ required: true, nullable: false, initial: "impacto" }),
    danoElemento: new fields.StringField({ required: true, nullable: false, initial: "mundano" }),
    isPerda: new fields.BooleanField({ required: true, nullable: false, initial: false }),
    curaFormula: new fields.StringField({ required: true, nullable: false, initial: "" }),
    curaRecurso: new fields.StringField({ required: true, nullable: false, initial: "pv" }),
    testeResistencia: new fields.SchemaField({
      ativo: new fields.BooleanField({ required: true, nullable: false, initial: false }),
      pericia: new fields.StringField({ required: true, nullable: false, initial: "disciplina" }),
      efeito: new fields.StringField({ required: true, nullable: false, initial: "metade" }),
      dtFixa: new fields.NumberField({
        required: true,
        nullable: false,
        integer: true,
        initial: 0,
        min: 0
      }),
      nexImune: new fields.NumberField({
        required: true,
        nullable: false,
        integer: true,
        initial: 0,
        min: 0,
        max: 100
      })
    }),
    tabelaRolagem: new fields.StringField({ required: true, nullable: false, initial: "" }),
    atributoChave: new fields.StringField({ required: true, nullable: false, initial: "emocao" }),
    aplicaCondicao: new fields.StringField({ required: true, nullable: false, initial: "" }),
    aplicaCondicoes: new fields.ArrayField(new fields.StringField({ nullable: false }), {
      initial: []
    }),
    aplicaPavor: new fields.BooleanField({ required: true, nullable: false, initial: false }),
    descricao: new fields.StringField({ required: true, nullable: false, initial: "" })
  });
}

function defineTargetingDurationFields() {
  const fields = foundry.data.fields;
  return {
    alvoTipo: new fields.StringField({ required: true, nullable: false, initial: "alvo" }),
    alvoTexto: new fields.StringField({ required: true, nullable: false, initial: "" }),
    areaShape: new fields.StringField({ required: true, nullable: false, initial: "circle" }),
    areaSize: new fields.NumberField({ required: true, nullable: false, initial: 6, min: 1 }),
    areaWidth: new fields.NumberField({ required: true, nullable: false, initial: 1.5, min: 0.5 }),
    areaAngle: new fields.NumberField({
      required: true,
      nullable: false,
      initial: 53.13,
      min: 1,
      max: 360
    }),
    criacaoActorUuid: new fields.StringField({ required: true, nullable: false, initial: "" }),
    criacaoActorName: new fields.StringField({ required: true, nullable: false, initial: "" }),
    criacaoActorImg: new fields.StringField({ required: true, nullable: false, initial: "" }),
    duracaoTipo: new fields.StringField({ required: true, nullable: false, initial: "instantaneo" }),
    duracaoValor: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 1,
      min: 1
    }),
    sustentadoCustoValor: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 1,
      min: 1
    }),
    sustentadoCustoTipo: new fields.StringField({ required: true, nullable: false, initial: "PD" }),
    atividades: new fields.ArrayField(defineActivitySchema(), { initial: [] })
  };
}

function defineHabilidadeSchema() {
  const fields = foundry.data.fields;
  return {
    description: new fields.HTMLField({ initial: "" }),
    tipo: new fields.StringField({ required: true, nullable: false, initial: "ativa" }),
    fase: new fields.StringField({ required: true, nullable: false, initial: "geral" }),
    alcance: new fields.StringField({ required: true, nullable: false, initial: "curto" }),
    alvo: new fields.StringField({ required: true, nullable: false, initial: "" }),
    duracao: new fields.StringField({ required: true, nullable: false, initial: "Instantâneo" }),
    sustentadoCusto: new fields.StringField({ required: true, nullable: false, initial: "" }),
    ...defineTargetingDurationFields(),
    atributoChave: new fields.StringField({ required: true, nullable: false, initial: "emocao" }),
    testeResistencia: new fields.SchemaField({
      ativo: new fields.BooleanField({ required: true, nullable: false, initial: false }),
      pericia: new fields.StringField({ required: true, nullable: false, initial: "disciplina" }),
      efeito: new fields.StringField({ required: true, nullable: false, initial: "metade" }),
      dtFixa: new fields.NumberField({
        required: true,
        nullable: false,
        integer: true,
        initial: 0,
        min: 0
      }),
      nexImune: new fields.NumberField({
        required: true,
        nullable: false,
        integer: true,
        initial: 0,
        min: 0,
        max: 100
      })
    }),
    tabelaRolagem: new fields.StringField({ required: true, nullable: false, initial: "" }),
    danoFormula: new fields.StringField({ required: true, nullable: false, initial: "" }),
    danoTipo: new fields.StringField({ required: true, nullable: false, initial: "impacto" }),
    danoElemento: new fields.StringField({ required: true, nullable: false, initial: "mundano" }),
    isPerda: new fields.BooleanField({ required: true, nullable: false, initial: false }),
    curaFormula: new fields.StringField({ required: true, nullable: false, initial: "" }),
    curaRecurso: new fields.StringField({ required: true, nullable: false, initial: "pv" }),
    aplicaCondicao: new fields.StringField({ required: true, nullable: false, initial: "" }),
    aplicaCondicoes: new fields.ArrayField(new fields.StringField({ nullable: false }), {
      initial: []
    }),
    aplicaPavor: new fields.BooleanField({ required: true, nullable: false, initial: false }),
    bonusDie: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 0,
      min: 0
    }),
    stepMod: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 0
    }),
    costs: new fields.ArrayField(
      new fields.SchemaField({
        amount: new fields.NumberField({
          required: true,
          nullable: false,
          integer: true,
          initial: 1,
          min: 1
        }),
        type: new fields.StringField({ required: true, nullable: false, initial: "PD" })
      }),
      { initial: [] }
    ),
    isFavorite: new fields.BooleanField({ required: true, nullable: false, initial: false }),
    uses: new fields.SchemaField({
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
    })
  };
}

function defineArmaSchema() {
  const fields = foundry.data.fields;
  return {
    description: new fields.HTMLField({ initial: "" }),
    treinamento: new fields.StringField({ required: true, nullable: false, initial: "simples" }),
    proposito: new fields.StringField({
      required: true,
      nullable: false,
      initial: "corpo-a-corpo"
    }),
    empunhadura: new fields.StringField({ required: true, nullable: false, initial: "uma-mao" }),
    pericia: new fields.StringField({ required: true, nullable: false, initial: "" }),
    alcance: new fields.StringField({ required: true, nullable: false, initial: "curto" }),
    preco: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 1,
      min: 0,
      max: 6
    }),
    espacos: new fields.NumberField({ required: true, nullable: false, initial: 1, min: 0 }),
    quantidade: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 1,
      min: 0
    }),
    danoMod: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 0
    }),
    danoTipo: new fields.StringField({ required: true, nullable: false, initial: "impacto" }),
    danoElemento: new fields.StringField({ required: true, nullable: false, initial: "mundano" }),
    naoLetal: new fields.BooleanField({ required: true, nullable: false, initial: false }),
    tracos: new fields.ArrayField(new fields.StringField({ nullable: false }), { initial: [] }),
    municao: new fields.SchemaField({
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
      }),
      tipo: new fields.StringField({ required: true, nullable: false, initial: "" })
    }),
    equipado: new fields.BooleanField({ required: true, nullable: false, initial: true }),
    isFavorite: new fields.BooleanField({ required: true, nullable: false, initial: false }),
    cosmetico: new fields.BooleanField({ required: true, nullable: false, initial: false }),
    aplicaCondicao: new fields.StringField({ required: true, nullable: false, initial: "" }),
    aplicaCondicoes: new fields.ArrayField(new fields.StringField({ nullable: false }), {
      initial: []
    }),
    ...defineTargetingDurationFields()
  };
}

function defineProtecaoSchema() {
  const fields = foundry.data.fields;
  return {
    description: new fields.HTMLField({ initial: "" }),
    treinamento: new fields.StringField({ required: true, nullable: false, initial: "simples" }),
    preco: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 1,
      min: 0,
      max: 6
    }),
    espacos: new fields.NumberField({ required: true, nullable: false, initial: 1, min: 0 }),
    quantidade: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 1,
      min: 0
    }),
    paBonus: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 1,
      min: 0
    }),
    rdBonus: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 0,
      min: 0
    }),
    rdTipos: new fields.ArrayField(new fields.StringField({ nullable: false }), { initial: [] }),
    vestido: new fields.BooleanField({ required: true, nullable: false, initial: false }),
    cosmetico: new fields.BooleanField({ required: true, nullable: false, initial: false })
  };
}

function defineEquipamentoSchema() {
  const fields = foundry.data.fields;
  return {
    description: new fields.HTMLField({ initial: "" }),
    categoria: new fields.StringField({ required: true, nullable: false, initial: "geral" }),
    preco: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 1,
      min: 0,
      max: 6
    }),
    espacos: new fields.NumberField({ required: true, nullable: false, initial: 0.5, min: 0 }),
    quantidade: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 1,
      min: 0
    }),
    uses: new fields.SchemaField({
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
    curaFormula: new fields.StringField({ required: true, nullable: false, initial: "" }),
    curaRecurso: new fields.StringField({ required: true, nullable: false, initial: "pv" }),
    danoFormula: new fields.StringField({ required: true, nullable: false, initial: "" }),
    danoTipo: new fields.StringField({ required: true, nullable: false, initial: "impacto" }),
    danoElemento: new fields.StringField({ required: true, nullable: false, initial: "mundano" }),
    aplicaCondicao: new fields.StringField({ required: true, nullable: false, initial: "" }),
    aplicaCondicoes: new fields.ArrayField(new fields.StringField({ nullable: false }), {
      initial: []
    }),
    bonusDie: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 0,
      min: 0
    }),
    stepMod: new fields.NumberField({
      required: true,
      nullable: false,
      integer: true,
      initial: 0
    }),
    empunhado: new fields.BooleanField({ required: true, nullable: false, initial: false }),
    vestido: new fields.BooleanField({ required: true, nullable: false, initial: false }),
    isFavorite: new fields.BooleanField({ required: true, nullable: false, initial: false }),
    cosmetico: new fields.BooleanField({ required: true, nullable: false, initial: false }),
    alcance: new fields.StringField({ required: true, nullable: false, initial: "curto" }),
    ...defineTargetingDurationFields()
  };
}

function definePerfilSchema() {
  const fields = foundry.data.fields;
  return {
    description: new fields.HTMLField({ initial: "" }),
    themeColor: new fields.StringField({ required: true, nullable: false, initial: "#c52222" }),
    grants: new fields.ArrayField(
      new fields.SchemaField({
        level: new fields.NumberField({
          required: true,
          nullable: false,
          integer: true,
          initial: 1,
          min: 1
        }),
        uuid: new fields.StringField({ required: true, nullable: false, initial: "" }),
        name: new fields.StringField({ required: true, nullable: false, initial: "" })
      }),
      { initial: [] }
    )
  };
}

function defineVocacaoSchema() {
  const fields = foundry.data.fields;
  return {
    description: new fields.HTMLField({ initial: "" }),
    grants: new fields.ArrayField(
      new fields.SchemaField({
        level: new fields.NumberField({
          required: true,
          nullable: false,
          integer: true,
          initial: 1,
          min: 1
        }),
        uuid: new fields.StringField({ required: true, nullable: false, initial: "" }),
        name: new fields.StringField({ required: true, nullable: false, initial: "" })
      }),
      { initial: [] }
    )
  };
}

function defineOcupacaoSchema() {
  const fields = foundry.data.fields;
  return {
    description: new fields.HTMLField({ initial: "" })
  };
}

export class HabilidadeData extends foundry.abstract.TypeDataModel<
  ReturnType<typeof defineHabilidadeSchema>,
  Item.Implementation
> {
  static defineSchema = defineHabilidadeSchema;
}

export class ArmaData extends foundry.abstract.TypeDataModel<
  ReturnType<typeof defineArmaSchema>,
  Item.Implementation
> {
  static defineSchema = defineArmaSchema;
}

export class ProtecaoData extends foundry.abstract.TypeDataModel<
  ReturnType<typeof defineProtecaoSchema>,
  Item.Implementation
> {
  static defineSchema = defineProtecaoSchema;
}

export class EquipamentoData extends foundry.abstract.TypeDataModel<
  ReturnType<typeof defineEquipamentoSchema>,
  Item.Implementation
> {
  static defineSchema = defineEquipamentoSchema;
}

export class PerfilData extends foundry.abstract.TypeDataModel<
  ReturnType<typeof definePerfilSchema>,
  Item.Implementation
> {
  static defineSchema = definePerfilSchema;
}

export class VocacaoData extends foundry.abstract.TypeDataModel<
  ReturnType<typeof defineVocacaoSchema>,
  Item.Implementation
> {
  static defineSchema = defineVocacaoSchema;
}

export class OcupacaoData extends foundry.abstract.TypeDataModel<
  ReturnType<typeof defineOcupacaoSchema>,
  Item.Implementation
> {
  static defineSchema = defineOcupacaoSchema;
}
