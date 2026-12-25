import React, { useEffect, useState } from "react";
import { enrichHtmlSafe } from "../../../integrations/foundry-helpers";

export const EnrichedHtml: React.FC<{ content: string }> = ({ content }) => {
  const [enriched, setEnriched] = useState("");

  useEffect(() => {
    let active = true;
    void enrichHtmlSafe(content || "").then((html) => {
      if (active) setEnriched(html);
    });
    return () => {
      active = false;
    };
  }, [content]);

  return <div className="editor-content" dangerouslySetInnerHTML={{ __html: enriched }} />;
};
