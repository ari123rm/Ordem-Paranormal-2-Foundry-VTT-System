import styles from "./PoiJournalSheet.module.scss";
import React, { useRef, useEffect } from "react";
import { PoiHeader } from "./poi-journal/PoiHeader";
import { PoiChallenge } from "./poi-journal/PoiChallenge";
import { PoiSkillsTable } from "./poi-journal/PoiSkillsTable";
import { PoiToolsTable, type PoiToolEntry } from "./poi-journal/PoiToolsTable";
import { EnrichedHtml } from "./actor-sheet/EnrichedHtml";

interface PoiSystemData {
  subtitle?: string;
  challenges?: Array<{
    type?: string;
    title?: string;
    subtitle?: string;
    badge?: string;
    description?: string;
    col1Name?: string;
    col2Name?: string;
    tasks?: string[];
    tableTasks?: Array<{ col1: string; col2: string }>;
  }>;
  skillGroups?: Array<{
    skills: string[];
    customLabel?: string;
    checks: Array<{ dt: string | number; info: string }>;
  }>;
  tools?: PoiToolEntry[];
  description?: string;
}

interface PoiSheetInstance {
  savedScrollTop?: number;
}

interface ProseMirrorEl extends HTMLElement {
  document: unknown;
  collaborate: boolean;
  value: string;
}

export const PoiJournalApp: React.FC<{
  page: JournalEntryPage.Implementation;
  isEditable: boolean;
  sheetInstance: PoiSheetInstance;
}> = ({ page, isEditable, sheetInstance }) => {
  const system = page.system as unknown as PoiSystemData;
  const editorRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const updateField = (path: string, value: unknown) =>
    page.update({ [`system.${path}`]: value } as never);

  useEffect(() => {
    if (scrollRef.current && sheetInstance?.savedScrollTop) {
      scrollRef.current.scrollTop = sheetInstance.savedScrollTop;
    }
  }, []);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (sheetInstance) {
      sheetInstance.savedScrollTop = (e.target as HTMLDivElement).scrollTop;
    }
  };

  const addChallenge = () => {
    void updateField("challenges", [
      ...(system.challenges || []),
      { type: "simple", title: "DESAFIO DE ACESSO", subtitle: "PORTA TRANCADA", tasks: [""] }
    ]);
  };
  const removeChallenge = (cIdx: number) => {
    void updateField(
      "challenges",
      (system.challenges || []).filter((_, i) => i !== cIdx)
    );
  };
  const updateChallengeField = (cIdx: number, key: string, val: string) => {
    const chals = foundry.utils.deepClone(system.challenges || []) as Array<Record<string, unknown>>;
    chals[cIdx][key] = val;
    void updateField("challenges", chals);
  };
  const addTask = (cIdx: number) => {
    const chals = foundry.utils.deepClone(system.challenges || []);
    chals[cIdx].tasks = [...(chals[cIdx].tasks || []), "Nova Tarefa"];
    void updateField("challenges", chals);
  };
  const updateTask = (cIdx: number, tIdx: number, val: string) => {
    const chals = foundry.utils.deepClone(system.challenges || []);
    if (!chals[cIdx].tasks) chals[cIdx].tasks = [];
    chals[cIdx].tasks![tIdx] = val;
    void updateField("challenges", chals);
  };
  const removeTask = (cIdx: number, tIdx: number) => {
    const chals = foundry.utils.deepClone(system.challenges || []);
    chals[cIdx].tasks?.splice(tIdx, 1);
    void updateField("challenges", chals);
  };

  const addTableTask = (cIdx: number) => {
    const chals = foundry.utils.deepClone(system.challenges || []);
    if (!chals[cIdx].tableTasks) chals[cIdx].tableTasks = [];
    chals[cIdx].tableTasks!.push({ col1: "", col2: "" });
    void updateField("challenges", chals);
  };
  const updateTableTask = (cIdx: number, tIdx: number, key: string, val: string) => {
    const chals = foundry.utils.deepClone(system.challenges || []);
    if (!chals[cIdx].tableTasks) chals[cIdx].tableTasks = [];
    (chals[cIdx].tableTasks![tIdx] as Record<string, string>)[key] = val;
    void updateField("challenges", chals);
  };
  const removeTableTask = (cIdx: number, tIdx: number) => {
    const chals = foundry.utils.deepClone(system.challenges || []);
    chals[cIdx].tableTasks?.splice(tIdx, 1);
    void updateField("challenges", chals);
  };

  const addSkillGroup = () => {
    void updateField("skillGroups", [
      ...(system.skillGroups || []),
      { skills: [], customLabel: "", checks: [{ dt: "10", info: "" }] }
    ]);
  };
  const removeSkillGroup = (gIdx: number) => {
    void updateField(
      "skillGroups",
      (system.skillGroups || []).filter((_, i) => i !== gIdx)
    );
  };
  const addCheckToGroup = (gIdx: number) => {
    const groups = foundry.utils.deepClone(system.skillGroups || []);
    groups[gIdx].checks.push({ dt: "10", info: "" });
    void updateField("skillGroups", groups);
  };
  const updateCheck = (gIdx: number, cIdx: number, key: string, val: string) => {
    const groups = foundry.utils.deepClone(system.skillGroups || []);
    (groups[gIdx].checks[cIdx] as Record<string, unknown>)[key] = val;
    void updateField("skillGroups", groups);
  };
  const removeCheck = (gIdx: number, cIdx: number) => {
    const groups = foundry.utils.deepClone(system.skillGroups || []);
    groups[gIdx].checks.splice(cIdx, 1);
    void updateField("skillGroups", groups);
  };
  const toggleSkill = (gIdx: number, skill: string) => {
    const groups = foundry.utils.deepClone(system.skillGroups || []);
    const skills = groups[gIdx].skills || [];
    groups[gIdx].skills = skills.includes(skill)
      ? skills.filter((s) => s !== skill)
      : [...skills, skill];
    void updateField("skillGroups", groups);
  };
  const updateGroupLabel = (gIdx: number, val: string) => {
    const groups = foundry.utils.deepClone(system.skillGroups || []);
    groups[gIdx].customLabel = val;
    void updateField("skillGroups", groups);
  };

  const addTool = () => {
    const next: PoiToolEntry[] = [
      ...(system.tools || []),
      {
        equipmentName: "",
        itemUuid: "",
        img: "",
        result: "",
        revealUuid: "",
        revealLabel: ""
      }
    ];
    void updateField("tools", next);
  };

  const updateTool = (index: number, patch: Partial<PoiToolEntry>) => {
    const tools = foundry.utils.deepClone(system.tools || []) as PoiToolEntry[];
    if (!tools[index]) return;
    tools[index] = { ...tools[index], ...patch };
    void updateField("tools", tools);
  };

  const removeTool = (index: number) => {
    void updateField(
      "tools",
      (system.tools || []).filter((_, i) => i !== index)
    );
  };

  const handleDropItemOnTool = (index: number, dataTransfer: DataTransfer) => {
    void (async () => {
      try {
        const raw = dataTransfer.getData("text/plain");
        if (!raw) return;
        const data = JSON.parse(raw) as { type?: string; uuid?: string };
        if (data.type !== "Item" || !data.uuid) return;
        const doc = (await fromUuid(data.uuid)) as { name?: string; img?: string } | null;
        if (!doc) return;
        updateTool(index, {
          equipmentName: doc.name ?? "",
          itemUuid: data.uuid,
          img: doc.img ?? ""
        });
      } catch (err) {
        console.error("[OP2] Erro ao vincular item na ferramenta do POI:", err);
      }
    })();
  };

  const handleDropRevealOnTool = (index: number, dataTransfer: DataTransfer) => {
    void (async () => {
      try {
        const raw = dataTransfer.getData("text/plain");
        if (!raw) return;
        const data = JSON.parse(raw) as { type?: string; uuid?: string };
        if (!data.uuid) return;
        const doc = (await fromUuid(data.uuid)) as { name?: string } | null;
        if (!doc) return;
        updateTool(index, {
          revealUuid: data.uuid,
          revealLabel: doc.name ?? ""
        });
      } catch (err) {
        console.error("[OP2] Erro ao vincular handout/áudio na ferramenta do POI:", err);
      }
    })();
  };

  useEffect(() => {
    const el = editorRef.current as ProseMirrorEl | null;
    if (!el) return;
    el.document = page;
    el.collaborate = false;
    el.value = system.description || "";

    if (!isEditable) {
      el.removeAttribute("toggled");
      el.setAttribute("editable", "false");
    } else {
      el.setAttribute("toggled", "true");
      el.setAttribute("editable", "true");
    }

    const handleChange = (e: Event) => {
      const target = e.target as { value?: string };
      if (target.value !== undefined) void updateField("description", target.value);
    };
    el.addEventListener("change", handleChange);
    return () => el.removeEventListener("change", handleChange);
  }, [isEditable]);

  return (
    <div ref={scrollRef} className={styles.poiContainer} onScroll={handleScroll}>
      <PoiHeader page={page} system={system} isEditable={isEditable} updateField={updateField} />

      <div className={styles.contentWrapper}>
        <PoiChallenge
          challenges={system.challenges}
          isEditable={isEditable}
          addChallenge={addChallenge}
          removeChallenge={removeChallenge}
          addTask={addTask}
          updateTask={updateTask}
          removeTask={removeTask}
          updateChallengeField={updateChallengeField}
          addTableTask={addTableTask}
          updateTableTask={updateTableTask}
          removeTableTask={removeTableTask}
        />

        <PoiSkillsTable
          skillGroups={system.skillGroups}
          isEditable={isEditable}
          addSkillGroup={addSkillGroup}
          removeSkillGroup={removeSkillGroup}
          addCheckToGroup={addCheckToGroup}
          updateCheck={updateCheck}
          removeCheck={removeCheck}
          toggleSkill={toggleSkill}
          updateGroupLabel={updateGroupLabel}
        />

        <PoiToolsTable
          pageName={page.name ?? ""}
          tools={system.tools}
          isEditable={isEditable}
          addTool={addTool}
          updateTool={updateTool}
          removeTool={removeTool}
          onDropItemOnTool={handleDropItemOnTool}
          onDropRevealOnTool={handleDropRevealOnTool}
        />

        <div className={styles.poiDescription}>
          <div className={styles.iconCol}>
            <i className="fas fa-book-open"></i>
          </div>
          <div className={styles.editorCol}>
            {isEditable ? (
              React.createElement("prose-mirror", {
                ref: editorRef,
                name: "system.description"
              })
            ) : (
              <EnrichedHtml content={system.description || ""} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
