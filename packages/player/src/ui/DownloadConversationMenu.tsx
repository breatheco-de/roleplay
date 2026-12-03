import { useEffect, useId, useRef, useState } from "react";
import type { RubricResult, TranscriptMessage } from "@breatheco-de/roleplay-core";
import {
  downloadConversation,
  type ConversationExportMeta,
} from "../export/downloadConversation.js";
import { useLocale } from "../i18n/LocaleContext.js";
import { RpIcon, icons } from "./icons.js";

type Props = {
  meta: ConversationExportMeta;
  transcript: TranscriptMessage[];
  result: RubricResult | null;
};

export function DownloadConversationMenu({ meta, transcript, result }: Props) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const disabled = transcript.length === 0;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="rp-download" ref={rootRef}>
      <button
        type="button"
        className="rp-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={t("download.menu")}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
      >
        <RpIcon icon={icons.download} size={16} />
        {t("results.download")}
        <RpIcon icon={icons.chevronDown} size={14} />
      </button>
      {open ? (
        <div className="rp-download-menu" role="menu" id={menuId}>
          <button
            type="button"
            role="menuitem"
            className="rp-download-item"
            onClick={() => {
              downloadConversation("json", meta, transcript, result);
              setOpen(false);
            }}
          >
            {t("download.json")}
          </button>
          <button
            type="button"
            role="menuitem"
            className="rp-download-item"
            onClick={() => {
              downloadConversation("csv", meta, transcript, result);
              setOpen(false);
            }}
          >
            {t("download.transcript")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
