function definePoiSchema() {
  const fields = foundry.data.fields;
  return {
    subtitle: new fields.StringField({ required: false, nullable: false, initial: "" }),

    challenges: new fields.ArrayField(
      new fields.SchemaField({
        type: new fields.StringField({ required: true, nullable: false, initial: "simple" }),
        title: new fields.StringField({
          required: true,
          nullable: false,
          initial: "DESAFIO DE ACESSO"
        }),
        subtitle: new fields.StringField({ required: false, nullable: false, initial: "" }),
        badge: new fields.StringField({ required: false, nullable: false, initial: "" }),
        description: new fields.StringField({ required: false, nullable: false, initial: "" }),
        col1Name: new fields.StringField({ required: false, nullable: false, initial: "" }),
        col2Name: new fields.StringField({ required: false, nullable: false, initial: "" }),
        tasks: new fields.ArrayField(new fields.StringField({ nullable: false }), { initial: [] }),
        tableTasks: new fields.ArrayField(
          new fields.SchemaField({
            col1: new fields.StringField({ required: false, nullable: false, initial: "" }),
            col2: new fields.StringField({ required: false, nullable: false, initial: "" })
          }),
          { initial: [] }
        )
      }),
      { initial: [] }
    ),

    skillGroups: new fields.ArrayField(
      new fields.SchemaField({
        skills: new fields.ArrayField(new fields.StringField({ nullable: false }), { initial: [] }),
        customLabel: new fields.StringField({ required: false, nullable: false, initial: "" }),
        checks: new fields.ArrayField(
          new fields.SchemaField({
            dt: new fields.StringField({ required: true, nullable: false, initial: "8" }),
            info: new fields.StringField({ required: false, nullable: false, initial: "" })
          }),
          { initial: [{ dt: "8", info: "" }] }
        )
      }),
      { initial: [] }
    ),

    tools: new fields.ArrayField(
      new fields.SchemaField({
        equipmentName: new fields.StringField({ required: false, nullable: false, initial: "" }),
        itemUuid: new fields.StringField({ required: false, nullable: false, initial: "" }),
        img: new fields.StringField({ required: false, nullable: false, initial: "" }),
        result: new fields.StringField({ required: false, nullable: false, initial: "" }),
        revealUuid: new fields.StringField({ required: false, nullable: false, initial: "" }),
        revealLabel: new fields.StringField({ required: false, nullable: false, initial: "" })
      }),
      { initial: [] }
    ),

    description: new fields.HTMLField({ initial: "" })
  };
}

export class PoiPageData extends foundry.abstract.TypeDataModel<
  ReturnType<typeof definePoiSchema>,
  JournalEntryPage.Implementation
> {
  static defineSchema = definePoiSchema;
}
