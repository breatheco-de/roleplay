import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { TranscriptMessage } from "@breatheco-de/roleplay-core";
import { useLocale } from "../i18n/LocaleContext.js";
import { BubbleProfileCard } from "./BubbleProfileCard.js";
import { RpIcon, icons } from "./icons.js";

type Props = {
  messages: TranscriptMessage[];
  busy: boolean;
  placeholder?: string;
  /** Short coaching cue shown on the first transcript message. */
  learnerCue?: string;
  /** Learner display name (from BreatheCode token / host). */
  learnerName?: string;
  /** Optional learner role label (e.g. "Account Executive"). */
  learnerRole?: string;
  /** Learner avatar URL when available. */
  learnerAvatarUrl?: string;
  /** NPC character name. */
  npcName?: string;
  /** NPC role label (e.g. "VP Operations", "Client"). */
  npcRole?: string;
  /** Optional NPC avatar URL. */
  npcAvatarUrl?: string;
  /** Quiet help control under the message input (e.g. hint CTA). */
  composerHelp?: ReactNode;
  onSend: (text: string) => void;
  onEnd: () => void;
};

export function ChatScene({
  messages,
  busy,
  placeholder,
  learnerCue,
  learnerName,
  learnerRole,
  learnerAvatarUrl,
  npcName = "Counterpart",
  npcRole,
  npcAvatarUrl,
  composerHelp,
  onSend,
  onEnd,
}: Props) {
  const { t } = useLocale();
  const resolvedPlaceholder = placeholder ?? t("chat.placeholder");
  const resolvedLearnerName = learnerName ?? t("common.you");
  const [text, setText] = useState("");
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const keepFocusRef = useRef(false);

  useLayoutEffect(() => {
    const log = logRef.current;
    if (!log) return;
    log.scrollTop = log.scrollHeight;
  }, [messages, busy]);

  // Restore focus after React commits (busy/messages updates). Native
  // `disabled` on the submit control would blur the document otherwise.
  useLayoutEffect(() => {
    if (!keepFocusRef.current) return;
    inputRef.current?.focus();
  }, [busy, messages]);

  const submit = () => {
    if (!text.trim() || busy) return;
    keepFocusRef.current = true;
    onSend(text.trim());
    setText("");
    inputRef.current?.focus();
  };

  return (
    <div className="rp-chat" style={{ position: "relative", width: "100%", flex: 1 }}>
      <div className="rp-chat-log" ref={logRef}>
        {messages.length === 0 ? (
          <p className="rp-chat-empty rp-label-with-icon">
            <RpIcon icon={icons.chat} size={16} />
            <span>{t("chat.waiting")}</span>
          </p>
        ) : null}
        {messages.map((m, index) => {
          const isLearner = m.role === "learner";
          return (
            <div
              key={m.id}
              className={`rp-bubble ${isLearner ? "rp-bubble-learner" : "rp-bubble-npc"}`}
            >
              <BubbleProfileCard
                name={isLearner ? resolvedLearnerName : npcName}
                role={isLearner ? learnerRole : npcRole}
                avatarUrl={isLearner ? learnerAvatarUrl : npcAvatarUrl}
                tone={isLearner ? "learner" : "npc"}
              />
              <div className="rp-bubble-text">{m.text}</div>
              {index === 0 && learnerCue ? (
                <p className="rp-bubble-cue" role="status">
                  <RpIcon icon={icons.yourMove} size={14} />
                  <span>{learnerCue}</span>
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
      <form
        className="rp-composer"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="rp-composer-fields">
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => {
              // Allow intentional focus moves (End, hints) after the current turn.
              if (!busy) keepFocusRef.current = false;
            }}
            placeholder={busy ? t("chat.waiting") : resolvedPlaceholder}
            aria-label={t("chat.placeholder")}
          />
          {composerHelp}
        </div>
        <button
          type="submit"
          className="rp-btn rp-btn-primary"
          aria-disabled={busy || undefined}
          // Avoid native `disabled` — it blurs focus when the Send button was activated.
        >
          <RpIcon icon={icons.send} size={16} />
          {t("chat.send")}
        </button>
        <button type="button" className="rp-btn rp-btn-danger" onClick={onEnd}>
          <RpIcon icon={icons.phoneOff} size={16} />
          {t("voice.end")}
        </button>
      </form>
    </div>
  );
}
