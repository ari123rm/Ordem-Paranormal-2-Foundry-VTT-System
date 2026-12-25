import type { CharacterData } from "../data/character-data";
import type { AmeacaData } from "../data/ameaca-data";
import type {
  HabilidadeData,
  PerfilData,
  VocacaoData,
  OcupacaoData,
  ArmaData,
  ProtecaoData,
  EquipamentoData
} from "../data/item-data";
import type { PoiPageData } from "../data/journal-poi-data";
import type { Op2ChatFlags } from "./models";
import type { CombatPhase } from "../rules/constants";

declare module "fvtt-types/configuration" {
  interface DataModelConfig {
    Actor: {
      character: typeof CharacterData;
      ameaca: typeof AmeacaData;
    };
    Item: {
      habilidade: typeof HabilidadeData;
      perfil: typeof PerfilData;
      vocacao: typeof VocacaoData;
      ocupacao: typeof OcupacaoData;
      arma: typeof ArmaData;
      protecao: typeof ProtecaoData;
      equipamento: typeof EquipamentoData;
    };
    JournalEntryPage: {
      poi: typeof PoiPageData;
    };
  }

  interface SettingConfig {
    "ordemparanormal-v2.chatImageMode": "token" | "avatar";
    "ordemparanormal-v2.themeMode": "dark" | "light";
    "ordemparanormal-v2.autoApplyDamage": "manual" | "auto";
    "ordemparanormal-v2.enableAnimations": boolean;
    "ordemparanormal-v2.enableScrollingText": boolean;
    "ordemparanormal-v2.autoCombatPhases": boolean;
  }

  interface FlagConfig {
    ChatMessage: {
      "ordemparanormal-v2": Op2ChatFlags;
    };
    Combat: {
      "ordemparanormal-v2": {
        phase?: CombatPhase;
      };
    };
    ActiveEffect: {
      "ordemparanormal-v2": {
        enteredRound?: number;
        impliedBy?: string;
      };
    };
  }
}
