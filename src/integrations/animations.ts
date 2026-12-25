import type { ElementType } from "../rules/constants";
import { getSystemSetting } from "../settings";
import { getActiveTokenForActor } from "./foundry-helpers";

interface SequenceChain {
  effect: () => SequenceEffect;
  play: () => Promise<void>;
}

interface SequenceEffect {
  file: (path: string) => SequenceEffect;
  atLocation: (target: unknown) => SequenceEffect;
  stretchTo: (target: unknown) => SequenceEffect;
  scaleToObject: (scale: number) => SequenceEffect;
  tint: (color: string) => SequenceEffect;
  fadeIn: (ms: number) => SequenceEffect;
  fadeOut: (ms: number) => SequenceEffect;
  play?: () => Promise<void>;
}

type SequenceCtor = new () => SequenceChain;

interface AutoAnimGlobal {
  playAnimation?: (sourceToken: unknown, targets: unknown[], item: unknown) => Promise<void>;
}

const ELEMENT_VFX_FILES: Record<ElementType, string> = {
  mundano: "jb2a.impact.004.orange",
  sangue: "jb2a.impact.004.dark_red",
  morte: "jb2a.impact.004.grey",
  conhecimento: "jb2a.impact.004.yellow",
  energia: "jb2a.impact.004.purple",
  medo: "jb2a.impact.004.blue"
};

export function showScrollingText(
  actor: Actor.Implementation,
  text: string,
  color = "#ff5252"
): void {
  if (!getSystemSetting("enableScrollingText", true)) return;
  const iface = canvas?.interface as unknown as {
    createScrollingText?: (
      origin: { x: number; y: number },
      content: string,
      options?: Record<string, unknown>
    ) => void;
  };
  if (!iface?.createScrollingText) return;

  const tokens = actor.getActiveTokens?.(true, false);
  const token = tokens && tokens.length > 0 ? tokens[0] : null;
  if (!token) return;

  const center = (token as unknown as { center?: { x: number; y: number } }).center;
  if (!center) return;

  iface.createScrollingText(center, text, {
    anchor: CONST.TEXT_ANCHOR_POINTS?.TOP ?? 1,
    direction: CONST.TEXT_ANCHOR_POINTS?.TOP ?? 1,
    fontSize: 28,
    fill: color,
    stroke: "#000000",
    strokeThickness: 4,
    jitter: 0.25,
    duration: 1600
  });
}

export async function playCombatAnimation(params: {
  sourceActor: Actor.Implementation;
  targetActors: Actor.Implementation[];
  item?: Item.Implementation | null;
  element?: ElementType;
  isRanged?: boolean;
  isCrit?: boolean;
}): Promise<void> {
  if (!getSystemSetting("enableAnimations", true)) return;

  const sourceToken = getActiveTokenForActor(params.sourceActor);
  const targetTokens = params.targetActors
    .map((t) => getActiveTokenForActor(t))
    .filter((t) => Boolean(t));

  // 1. Prefer Automated Animations if installed & item provided
  const aa = (globalThis as unknown as { AutomatedAnimations?: AutoAnimGlobal }).AutomatedAnimations;
  if (aa?.playAnimation && params.item && sourceToken) {
    try {
      await aa.playAnimation(sourceToken, targetTokens, params.item);
      return;
    } catch {
      // Fall through to Sequencer
    }
  }

  // 2. Fallback to Sequencer + JB2A if available
  const Sequence = (globalThis as unknown as { Sequence?: SequenceCtor }).Sequence;
  const jb2aActive =
    Boolean(game.modules?.get("JB2A_DnD5e")?.active) ||
    Boolean(game.modules?.get("jb2a_patreon")?.active);
  if (!Sequence || !jb2aActive) return;

  const element: ElementType = params.element ?? "mundano";
  const impactFile = ELEMENT_VFX_FILES[element] ?? ELEMENT_VFX_FILES.mundano;

  try {
    const seq = new Sequence();
    if (params.isRanged && sourceToken && targetTokens.length > 0) {
      for (const tt of targetTokens) {
        seq.effect().file("jb2a.bullet.01.orange.15ft").atLocation(sourceToken).stretchTo(tt);
        seq
          .effect()
          .file(impactFile)
          .atLocation(tt)
          .scaleToObject(params.isCrit ? 2.1 : 1.4);
      }
    } else if (targetTokens.length > 0) {
      for (const tt of targetTokens) {
        seq
          .effect()
          .file(impactFile)
          .atLocation(tt)
          .scaleToObject(params.isCrit ? 2.2 : 1.5);
      }
    } else if (sourceToken) {
      seq.effect().file(impactFile).atLocation(sourceToken).scaleToObject(1.4);
    }
    await seq.play();
  } catch {
    // VFX errors should never disrupt gameplay
  }
}

export async function playHitFlash(
  actor: Actor.Implementation,
  element: ElementType = "mundano",
  isHeal = false
): Promise<void> {
  if (!getSystemSetting("enableAnimations", true)) return;
  const Sequence = (globalThis as unknown as { Sequence?: SequenceCtor }).Sequence;
  const jb2aActive =
    Boolean(game.modules?.get("JB2A_DnD5e")?.active) ||
    Boolean(game.modules?.get("jb2a_patreon")?.active);
  if (!Sequence || !jb2aActive) return;

  const token = getActiveTokenForActor(actor);
  if (!token) return;

  try {
    const seq = new Sequence();
    const file = isHeal
      ? "jb2a.healing_generic.200px.green"
      : ELEMENT_VFX_FILES[element] ?? ELEMENT_VFX_FILES.mundano;
    seq.effect().file(file).atLocation(token).scaleToObject(1.5).fadeIn(100).fadeOut(300);
    await seq.play();
  } catch {
    // Safe no-op
  }
}
