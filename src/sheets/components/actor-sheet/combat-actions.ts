import { MANEUVERS, type ManeuverKey } from "../../../rules/constants";
import { applyCondition } from "../../../automation/condition-service";
import {
  postCombatActionCard,
  rollHideTest,
  rollManeuver,
  rollTest
} from "../../../automation/roll-service";
import { ExtendedTestDialog } from "./ExtendedTestDialog";
import { getActorSystem, type Op2ActorLike } from "../../../types/models";

export interface CombatActionDef {
  id: string;
  category: "geral" | "manobra";
  label: string;
  icon: string;
  shortSummary: string;
  description: string;
  conditionId?: string;
  maneuverKey?: ManeuverKey;
  executeLabel: string;
  execute: (actor: Op2ActorLike) => Promise<void> | void;
}

const MANEUVER_ICONS: Record<ManeuverKey, string> = {
  agarrar: "fa-hand-rock",
  derrubar: "fa-person-falling",
  desarmar: "fa-hand-sparkles",
  empurrar: "fa-arrows-alt-h",
  quebrar: "fa-hammer"
};

const MANEUVER_CONDITIONS: Partial<Record<ManeuverKey, string>> = {
  agarrar: "agarrado",
  derrubar: "caido"
};

export const COMBAT_ACTIONS_CATALOG: readonly CombatActionDef[] = [
  {
    id: "mirar",
    category: "geral",
    label: "Mirar",
    icon: "fa-crosshairs",
    shortSummary: "+d6 em ataques à distância",
    description:
      "Você gasta sua ação para mirar cuidadosamente em um alvo. Na próxima rodada, recebe +d6 em testes de ataque à distância contra o alvo mirado.",
    conditionId: "mirando",
    executeLabel: "Aplicar Mirando",
    execute: async (actor) => {
      await applyCondition(actor, "mirando", { rounds: 1 });
      await postCombatActionCard(actor, {
        title: "Mirar",
        subtitle: "Ação Geral • 1 rodada",
        description:
          "Na próxima rodada, recebe +d6 em testes de ataque à distância contra o alvo mirado.",
        conditionId: "mirando"
      });
    }
  },
  {
    id: "defender",
    category: "geral",
    label: "Defender-se",
    icon: "fa-shield-alt",
    shortSummary: "Teste oposto de esquiva/bloqueio",
    description:
      "Você assume postura defensiva até o fim da rodada. Quando for atacado, pode fazer um teste oposto de Acrobacia + d6 (ou Luta + d6 contra corpo a corpo).",
    conditionId: "defendendo",
    executeLabel: "Entrar em Defesa",
    execute: async (actor) => {
      await applyCondition(actor, "defendendo", { rounds: 1 });
      await postCombatActionCard(actor, {
        title: "Defender-se",
        subtitle: "Ação Geral • Até o fim da rodada",
        description:
          "Pode testar Acrobacia + d6 (ou Luta + d6 em corpo a corpo) oposto contra ataques.",
        conditionId: "defendendo"
      });
    }
  },
  {
    id: "fintar",
    category: "geral",
    label: "Fintar",
    icon: "fa-theater-masks",
    shortSummary: "Enganação → +2 passos no ataque",
    description:
      "Você engana o oponente com um movimento falso usando Enganação (Emoção). Se vencer o teste oposto, recebe +2 passos no seu próximo ataque contra o alvo.",
    conditionId: "fintado",
    executeLabel: "Rolar Fintar",
    execute: async (actor) => {
      const sys = getActorSystem(actor);
      await rollTest(actor, {
        skillName: "Fintar (Enganação)",
        skillKey: "enganacao",
        baseAttrKey: "emocao",
        skillValue: sys.pericias.enganacao.value
      });
    }
  },
  {
    id: "atrapalhar",
    category: "geral",
    label: "Atrapalhar",
    icon: "fa-bullhorn",
    shortSummary: "Intimidar para distrair alvo",
    description:
      "Você usa Intimidar (Emoção) para desestabilizar ou chamar a atenção de um inimigo, atrapalhando sua próxima ação ou protegendo um aliado.",
    executeLabel: "Rolar Atrapalhar",
    execute: async (actor) => {
      const sys = getActorSystem(actor);
      await rollTest(actor, {
        skillName: "Atrapalhar (Intimidar)",
        skillKey: "intimidar",
        baseAttrKey: "emocao",
        skillValue: sys.pericias.intimidar.value
      });
    }
  },
  {
    id: "esconderijo",
    category: "geral",
    label: "Esconderijo",
    icon: "fa-eye-slash",
    shortSummary: "Furtividade → dados guardados",
    description:
      "Rola Físico + Furtividade para criar sua reserva de dados de Esconderijo. Em um sucesso crítico, adiciona +1 dado extra igual a um dos dados rolados.",
    executeLabel: "Rolar Esconderijo",
    execute: async (actor) => {
      await rollHideTest(actor);
    }
  },
  {
    id: "teste-estendido",
    category: "geral",
    label: "Teste Estendido",
    icon: "fa-hourglass-half",
    shortSummary: "Desafio de múltiplos testes",
    description:
      "Abre o assistente de Teste Estendido para acompanhar sucessos acumulados e falhas em uma cena de investigação, perseguição ou sobrevivência.",
    executeLabel: "Abrir Assistente",
    execute: (actor) => {
      ExtendedTestDialog.open(actor);
    }
  },
  ...MANEUVERS.map<CombatActionDef>((m) => ({
    id: `manobra-${m.key}`,
    category: "manobra",
    label: m.label,
    icon: MANEUVER_ICONS[m.key] ?? "fa-fist-raised",
    shortSummary: "Manobra (Luta oposto)",
    description: m.description,
    conditionId: MANEUVER_CONDITIONS[m.key],
    maneuverKey: m.key,
    executeLabel: `Executar ${m.label}`,
    execute: async (actor) => {
      await rollManeuver(actor, m.key);
    }
  }))
];

export const COMBAT_ACTION_MAP: Record<string, CombatActionDef> = COMBAT_ACTIONS_CATALOG.reduce(
  (acc, action) => {
    acc[action.id] = action;
    return acc;
  },
  {} as Record<string, CombatActionDef>
);
