import { useState } from "react";

type Props = {
  name: string;
  role?: string;
  avatarUrl?: string;
  tone?: "npc" | "learner";
};

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

/** Stable soft hue from a string so initials avatars stay distinct. */
function hueFromName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return hash % 360;
}

export function BubbleProfileCard({
  name,
  role,
  avatarUrl,
  tone = "npc",
}: Props) {
  const [imgFailed, setImgFailed] = useState(false);
  const showPhoto = Boolean(avatarUrl) && !imgFailed;
  const initials = initialsFromName(name);
  const hue = hueFromName(name);

  return (
    <div className={`rp-profile-card rp-profile-card-${tone}`}>
      <div
        className="rp-avatar"
        style={
          showPhoto
            ? undefined
            : {
                background: `linear-gradient(145deg, hsl(${hue} 42% 38%), hsl(${(hue + 28) % 360} 48% 26%))`,
              }
        }
        aria-hidden
      >
        {showPhoto ? (
          <img
            src={avatarUrl}
            alt=""
            className="rp-avatar-img"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <span className="rp-avatar-initials">{initials}</span>
        )}
      </div>
      <div className="rp-profile-meta">
        <span className="rp-profile-name">{name}</span>
        {role ? <span className="rp-profile-role">{role}</span> : null}
      </div>
    </div>
  );
}
