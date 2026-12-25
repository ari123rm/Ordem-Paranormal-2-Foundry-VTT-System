import { SYSTEM_ID } from "./rules/constants";

export function getSystemSetting<T>(key: string, fallback: T): T {
  try {
    const val = game.settings?.get(SYSTEM_ID as "core", key as never);
    return (val === undefined ? fallback : val) as T;
  } catch {
    return fallback;
  }
}

export const registerSystemSettings = (): void => {
  const settings = game.settings;
  if (!settings) return;

  settings.register(SYSTEM_ID, "chatImageMode", {
    name: "OP2.Settings.chatImageMode.name",
    hint: "OP2.Settings.chatImageMode.hint",
    scope: "client",
    config: true,
    type: String,
    choices: {
      token: "Token",
      avatar: "Avatar (Perfil)"
    },
    default: "token"
  });

  settings.register(SYSTEM_ID, "themeMode", {
    name: "OP2.Settings.themeMode.name",
    hint: "OP2.Settings.themeMode.hint",
    scope: "client",
    config: true,
    type: String,
    choices: {
      dark: "Modo Escuro",
      light: "Modo Claro"
    },
    default: "dark",
    onChange: () => window.location.reload()
  });

  settings.register(SYSTEM_ID, "autoApplyDamage", {
    name: "OP2.Settings.autoApplyDamage.name",
    hint: "OP2.Settings.autoApplyDamage.hint",
    scope: "world",
    config: true,
    type: String,
    choices: {
      manual: "Manual (Botões no Chat)",
      auto: "Automático em Alvos Selecionados"
    },
    default: "manual"
  });

  settings.register(SYSTEM_ID, "enableAnimations", {
    name: "OP2.Settings.enableAnimations.name",
    hint: "OP2.Settings.enableAnimations.hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true
  });

  settings.register(SYSTEM_ID, "enableScrollingText", {
    name: "OP2.Settings.enableScrollingText.name",
    hint: "OP2.Settings.enableScrollingText.hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true
  });

  settings.register(SYSTEM_ID, "autoCombatPhases", {
    name: "OP2.Settings.autoCombatPhases.name",
    hint: "OP2.Settings.autoCombatPhases.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });
};
