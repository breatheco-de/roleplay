import { Icon, type IconProps } from "@iconify/react";
import type { ReactNode } from "react";

/** Fluent flat for expressive labels; Lucide for chrome controls. */
export const icons = {
  goals: "fluent-emoji-flat:bullseye",
  constraints: "fluent-emoji-flat:prohibited",
  evaluates: "fluent-emoji-flat:clipboard",
  checkpoints: "fluent-emoji-flat:check-mark-button",
  yourMove: "fluent-emoji-flat:backhand-index-pointing-right",
  howToNail: "fluent-emoji-flat:glowing-star",
  avoid: "fluent-emoji-flat:no-entry",
  chat: "fluent-emoji-flat:speech-balloon",
  voice: "fluent-emoji-flat:telephone-receiver",
  passed: "fluent-emoji-flat:party-popper",
  practice: "fluent-emoji-flat:flexed-biceps",
  warning: "fluent-emoji-flat:warning",
  locked: "fluent-emoji-flat:locked",
  micCheck: "fluent-emoji-flat:microphone",
  lightBulb: "fluent-emoji-flat:light-bulb",
  thinking: "fluent-emoji-flat:thinking-face",
  listening: "fluent-emoji-flat:ear",
  speaking: "fluent-emoji-flat:speaking-head",
  mutedState: "fluent-emoji-flat:muted-speaker",
  errorState: "fluent-emoji-flat:cross-mark",
  idle: "fluent-emoji-flat:zzz",
  hourglass: "fluent-emoji-flat:hourglass-not-done",

  mic: "lucide:mic",
  micOff: "lucide:mic-off",
  settings: "lucide:settings",
  phoneOff: "lucide:phone-off",
  send: "lucide:send",
  x: "lucide:x",
  refresh: "lucide:refresh-cw",
  chevronRight: "lucide:chevron-right",
  chevronDown: "lucide:chevron-down",
  download: "lucide:download",
  messageSquare: "lucide:message-square",
  check: "lucide:check",
  speaker: "lucide:volume-2",
  captions: "lucide:captions",
  changeExercise: "lucide:arrow-left-right",
} as const;

export type RpIconName = (typeof icons)[keyof typeof icons];

type RpIconProps = {
  icon: RpIconName | string;
  size?: number | string;
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
} & Omit<IconProps, "icon">;

/** Thin Iconify wrapper with player defaults. */
export function RpIcon({
  icon,
  size = 18,
  className = "rp-icon",
  "aria-hidden": ariaHidden = true,
  ...rest
}: RpIconProps) {
  return (
    <Icon
      icon={icon}
      width={size}
      height={size}
      className={className}
      aria-hidden={ariaHidden}
      {...rest}
    />
  );
}

type LabelProps = {
  icon: RpIconName | string;
  children: ReactNode;
  className?: string;
  iconSize?: number;
};

/** Section / reminder label with a leading Fluent emoji. */
export function LabelWithIcon({ icon, children, className = "rp-reminder-label", iconSize = 16 }: LabelProps) {
  return (
    <div className={`${className} rp-label-with-icon`}>
      <RpIcon icon={icon} size={iconSize} />
      <span>{children}</span>
    </div>
  );
}
