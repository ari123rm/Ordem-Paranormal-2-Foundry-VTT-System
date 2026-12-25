import React, { useRef } from "react";
import styles from "./SideNav.module.scss";

export type SheetTab =
  | "principal"
  | "combate"
  | "equipamento"
  | "habilidades"
  | "efeitos"
  | "historico";

interface SideNavProps {
  activeTab: SheetTab;
  setActiveTab: (tab: SheetTab) => void;
  activeEffectsCount?: number;
}

const TABS: readonly { id: SheetTab; label: string; icon: string }[] = [
  { id: "principal", label: "Principal", icon: "fa-id-card" },
  { id: "combate", label: "Combate", icon: "fa-crosshairs" },
  { id: "equipamento", label: "Equipamento", icon: "fa-backpack" },
  { id: "habilidades", label: "Habilidades", icon: "fa-bolt" },
  { id: "efeitos", label: "Efeitos", icon: "fa-sparkles" },
  { id: "historico", label: "Histórico", icon: "fa-scroll" }
];

export const SideNav: React.FC<SideNavProps> = ({
  activeTab,
  setActiveTab,
  activeEffectsCount = 0
}) => {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % TABS.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const targetTab = TABS[nextIdx];
      setActiveTab(targetTab.id);
      buttonRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <nav className={styles.sideNav} role="tablist" aria-label="Seções da ficha">
      {TABS.map((tab, idx) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              buttonRefs.current[idx] = el;
            }}
            id={`op2-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            className={`${styles.navBtn} ${isActive ? styles.active : ""}`}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
          >
            <i className={`fas ${tab.icon}`} aria-hidden="true"></i>
            <span>{tab.label}</span>
            {tab.id === "efeitos" && activeEffectsCount > 0 && (
              <span
                className={styles.badge}
                aria-label={`${activeEffectsCount} efeito(s) ativo(s)`}
              >
                {activeEffectsCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};
