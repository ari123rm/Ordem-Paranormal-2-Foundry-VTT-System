import { CharacterData } from "./data/character-data";
import { AmeacaData } from "./data/ameaca-data";
import {
  ArmaData,
  EquipamentoData,
  HabilidadeData,
  OcupacaoData,
  PerfilData,
  ProtecaoData,
  VocacaoData
} from "./data/item-data";
import { PoiPageData } from "./data/journal-poi-data";
import { injectStyles } from "./injectStyles";
import { SYSTEM_ID } from "./rules/constants";
import { registerSystemSettings } from "./settings";
import { initSockets } from "./integrations/socket";
import { registerModuleCompat, registerTrackableAttributes } from "./integrations/module-compat";
import {
  registerConditionHooks,
  registerStatusEffects
} from "./automation/condition-service";
import { registerDamageSocketHandlers } from "./automation/damage-service";
import { registerCanvasSocketHandlers } from "./automation/canvas-service";
import { registerProfileHooks } from "./automation/profile-service";
import { registerChatHooks } from "./automation/chat-actions";
import { registerCombatPhaseHooks } from "./combat/combat-phases";
import { CharacterSheet } from "./sheets/character-sheet";
import { AmeacaSheet } from "./sheets/ameaca-sheet";
import { ItemSheet } from "./sheets/item-sheet";
import { PoiJournalSheet } from "./sheets/poi-journal-sheet";

Hooks.once("init", () => {
  registerSystemSettings();
  injectStyles();
  registerStatusEffects();
  registerTrackableAttributes();

  // DataModels
  CONFIG.Actor.dataModels.character = CharacterData;
  CONFIG.Actor.dataModels.ameaca = AmeacaData;

  CONFIG.Item.dataModels.habilidade = HabilidadeData;
  CONFIG.Item.dataModels.perfil = PerfilData;
  CONFIG.Item.dataModels.vocacao = VocacaoData;
  CONFIG.Item.dataModels.ocupacao = OcupacaoData;
  CONFIG.Item.dataModels.arma = ArmaData;
  CONFIG.Item.dataModels.protecao = ProtecaoData;
  CONFIG.Item.dataModels.equipamento = EquipamentoData;

  CONFIG.JournalEntryPage.dataModels.poi = PoiPageData;

  // Document Sheets
  const docSheetConfig = foundry.applications.apps.DocumentSheetConfig;
  docSheetConfig.registerSheet(Actor, SYSTEM_ID, CharacterSheet, {
    types: ["character"],
    makeDefault: true
  });
  docSheetConfig.registerSheet(Actor, SYSTEM_ID, AmeacaSheet, {
    types: ["ameaca"],
    makeDefault: true
  });
  docSheetConfig.registerSheet(Item, SYSTEM_ID, ItemSheet, {
    types: ["habilidade", "perfil", "vocacao", "ocupacao", "arma", "protecao", "equipamento"],
    makeDefault: true
  });
  docSheetConfig.registerSheet(JournalEntryPage, SYSTEM_ID, PoiJournalSheet, {
    types: ["poi"],
    makeDefault: true
  });

  // Register Hooks & Handlers
  registerConditionHooks();
  registerDamageSocketHandlers();
  registerCanvasSocketHandlers();
  registerProfileHooks();
  registerChatHooks();
  registerCombatPhaseHooks();
});

Hooks.once("ready", () => {
  initSockets();
  registerModuleCompat();
  console.log("[OP2] Ordem Paranormal II (Playtest Gamma v1.0) inicializado com sucesso!");
});
