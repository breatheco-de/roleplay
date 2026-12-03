"use client";

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  RoleplayPlayer,
  RpIcon,
  buildAuthCallbackUrl,
  buildHostedLoginUrl,
  consumeCallbackToken,
  resolveAuthSession,
  retryAuthProfile,
  type ResolvedAuthSession,
} from "@breatheco-de/roleplay-player";
import "@breatheco-de/roleplay-player/styles.css";
import {
  detectBrowserLocale,
  mergeRoleplayConfig,
  resolveSessionLocale,
  type SupportedLocale,
} from "@breatheco-de/roleplay-core";
import baseConfig from "../roleplay.config";
import {
  DEV_PACKAGES,
  getDevPackage,
  isLocalHost,
} from "../lib/devPackages";

const PICKER_COPY = {
  en: {
    eyebrow: "Roleplay",
    title: "Choose exercise",
    lead: "Pick a roleplay package to load.",
    backTo: (title: string) => `Back to ${title}`,
    resume: "Resume current",
  },
  es: {
    eyebrow: "Roleplay",
    title: "Elige un ejercicio",
    lead: "Elige un paquete de roleplay para cargar.",
    backTo: (title: string) => `Volver a ${title}`,
    resume: "Continuar actual",
  },
} as const;

const AUTH_COPY = {
  en: {
    brand: "4Geeks",
    title: "Sign in to practice",
    lead: "Redirecting you to 4Geeks login. After you sign in, you will return to this exercise.",
    cta: "Continue to 4Geeks",
    profileTitle: "Almost there",
    profileLead: "You are signed in, but we could not load your profile. Try again.",
    retry: "Retry",
  },
  es: {
    brand: "4Geeks",
    title: "Inicia sesión para practicar",
    lead: "Te estamos llevando al inicio de sesión de 4Geeks. Cuando entres, volverás a este ejercicio.",
    cta: "Continuar a 4Geeks",
    profileTitle: "Casi listo",
    profileLead: "Ya iniciaste sesión, pero no pudimos cargar tu perfil. Inténtalo de nuevo.",
    retry: "Reintentar",
  },
} as const;

type AuthPhase =
  | "loading"
  | "authenticated"
  | "loginRequired"
  | "profileRetry"
  | "anonymousLocal";

export default function EmbedPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const queryUserId = searchParams.get("userId") ?? undefined;
  const displayName = searchParams.get("displayName") ?? undefined;
  const packageParam = searchParams.get("package");

  const [hostReady, setHostReady] = useState(false);
  const [local, setLocal] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);
  /** Exercise left via “Change exercise”; used for a resume option on the picker. */
  const [resumeId, setResumeId] = useState<string | null>(null);

  const [authPhase, setAuthPhase] = useState<AuthPhase>("loading");
  const [authSession, setAuthSession] = useState<ResolvedAuthSession | null>(null);
  const [pendingToken, setPendingToken] = useState<{
    token: string;
    tokenType: string;
  } | null>(null);
  const [profileRetrying, setProfileRetrying] = useState(false);

  const breathecodeApiUrl = useMemo(
    () =>
      searchParams.get("bcApi") ??
      process.env.NEXT_PUBLIC_BREATHECODE_API_URL ??
      "https://breathecode.herokuapp.com",
    [searchParams],
  );

  useEffect(() => {
    setLocal(isLocalHost(window.location.hostname));
    setHostReady(true);
  }, []);

  useEffect(() => {
    if (!hostReady) return;
    let cancelled = false;

    const run = async () => {
      const fromCallback = consumeCallbackToken();
      // Prefer stripped callback token; fall back to remaining query (host/iframe).
      const explicit =
        fromCallback?.trim() ||
        new URLSearchParams(window.location.search).get("token")?.trim() ||
        null;

      // Sync Next router if replaceState already cleaned the URL.
      if (fromCallback) {
        const cleaned = new URLSearchParams(window.location.search);
        const qs = cleaned.toString();
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      }

      const result = await resolveAuthSession({
        apiBaseUrl: breathecodeApiUrl,
        explicitToken: explicit,
      });
      if (cancelled) return;

      if (result.status === "ok") {
        setAuthSession(result.session);
        setPendingToken(null);
        setAuthPhase("authenticated");
        return;
      }

      if (result.status === "profileMissing") {
        setPendingToken({ token: result.token, tokenType: result.tokenType });
        setAuthSession(null);
        setAuthPhase("profileRetry");
        return;
      }

      if (isLocalHost(window.location.hostname)) {
        setAuthSession(null);
        setPendingToken(null);
        setAuthPhase("anonymousLocal");
        return;
      }

      setAuthSession(null);
      setPendingToken(null);
      setAuthPhase("loginRequired");
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [hostReady, breathecodeApiUrl, pathname, router]);

  const goToHostedLogin = useCallback(() => {
    // Prefer the live address bar so deep-link querystrings survive login
    // even if Next searchParams lag behind replaceState / hydration.
    const callback = buildAuthCallbackUrl(
      window.location.origin,
      window.location.pathname,
      window.location.search.startsWith("?")
        ? window.location.search.slice(1)
        : window.location.search,
    );
    window.location.assign(buildHostedLoginUrl(breathecodeApiUrl, callback));
  }, [breathecodeApiUrl]);

  // Unauthenticated deep links → hosted login with the same path + QS as callback.
  useEffect(() => {
    if (authPhase !== "loginRequired") return;
    goToHostedLogin();
  }, [authPhase, goToHostedLogin]);

  const retryProfile = useCallback(async () => {
    if (!pendingToken) return;
    setProfileRetrying(true);
    try {
      const result = await retryAuthProfile(
        breathecodeApiUrl,
        pendingToken.token,
        pendingToken.tokenType,
      );
      if (result.status === "ok") {
        setAuthSession(result.session);
        setPendingToken(null);
        setAuthPhase("authenticated");
      } else if (result.status === "profileMissing") {
        setPendingToken({ token: result.token, tokenType: result.tokenType });
        setAuthPhase("profileRetry");
      } else {
        setPendingToken(null);
        setAuthPhase(local ? "anonymousLocal" : "loginRequired");
      }
    } finally {
      setProfileRetrying(false);
    }
  }, [pendingToken, breathecodeApiUrl, local]);

  const qsEntry = getDevPackage(packageParam);

  const activeEntry = useMemo(() => {
    if (qsEntry) return qsEntry;
    if (!hostReady) return null;
    if (pickedId) return getDevPackage(pickedId) ?? null;
    return null;
  }, [qsEntry, hostReady, pickedId]);

  const resumeEntry = useMemo(() => getDevPackage(resumeId) ?? null, [resumeId]);

  const config = useMemo(() => {
    const format = searchParams.get("format");
    const mode = searchParams.get("mode");
    const modeFromQuery =
      mode === "assessment" || mode === "practice" ? mode : undefined;
    const localeRaw = searchParams.get("locale") ?? searchParams.get("lang");
    const localeFromQuery =
      localeRaw === "es" || localeRaw === "en"
        ? localeRaw
        : localeRaw?.toLowerCase().startsWith("es")
          ? "es"
          : localeRaw?.toLowerCase().startsWith("en")
            ? "en"
            : undefined;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const requireLogin = !local;
    // Host `?mode=` locks by default. Learner sync adds modeUnlocked=1 so a refresh
    // restores the choice without trapping them on a pinned mode.
    const modeUnlocked = searchParams.get("modeUnlocked") === "1";
    return mergeRoleplayConfig(baseConfig, {
      apiBaseUrl: origin,
      format: format === "chat" || format === "voice" ? format : undefined,
      session: modeFromQuery
        ? { mode: modeFromQuery, modeLocked: !modeUnlocked }
        : undefined,
      // Querystring locale pins language for the host embed.
      ...(localeFromQuery
        ? { locale: localeFromQuery, localeLocked: true }
        : {}),
      auth: {
        token: authSession?.token,
        userId: authSession?.userId ?? queryUserId,
        requireLogin,
        breathecodeApiUrl,
      },
    });
  }, [searchParams, authSession, queryUserId, local, breathecodeApiUrl]);

  const selectPackage = useCallback(
    (id: string) => {
      setPickedId(id);
      setResumeId(null);
      const next = new URLSearchParams(searchParams.toString());
      next.set("package", id);
      router.replace(`${pathname}?${next.toString()}`);
    },
    [pathname, router, searchParams],
  );

  const changeExercise = useCallback(() => {
    const currentId = activeEntry?.id ?? packageParam ?? pickedId;
    if (currentId) setResumeId(currentId);
    setPickedId(null);
    const next = new URLSearchParams(searchParams.toString());
    next.delete("package");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }, [activeEntry?.id, packageParam, pathname, pickedId, router, searchParams]);

  // Unlocked Settings preferences stay in player localStorage only.
  // Host `?locale=` / `?lang=` pins + locks; writing that from Settings would trap learners.
  const syncLocaleInUrl = useCallback((_locale: SupportedLocale) => {}, []);

  const patchSearchParams = useCallback(
    (mutate: (next: URLSearchParams) => void) => {
      const next = new URLSearchParams(searchParams.toString());
      mutate(next);
      const qs = next.toString();
      const href = qs ? `${pathname}?${qs}` : pathname;
      const current = searchParams.toString();
      if (qs === current) return;
      router.replace(href, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const syncFormatInUrl = useCallback(
    (format: "chat" | "voice") => {
      patchSearchParams((next) => {
        next.set("format", format);
      });
    },
    [patchSearchParams],
  );

  const syncModeInUrl = useCallback(
    (mode: "practice" | "assessment") => {
      patchSearchParams((next) => {
        next.set("mode", mode);
        // Learner chose this — restore on refresh, but keep the switch unlocked.
        next.set("modeUnlocked", "1");
      });
    },
    [patchSearchParams],
  );

  const pickerLocale = resolveSessionLocale({
    localeLocked: config.localeLocked,
    queryLocale: searchParams.get("locale") ?? searchParams.get("lang"),
    configLocale: config.locale,
    browserLocale: detectBrowserLocale(),
  });
  const pickerCopy = PICKER_COPY[pickerLocale];
  const authCopy = AUTH_COPY[pickerLocale];

  if (!hostReady || authPhase === "loading") {
    return <div style={{ height: "100vh", width: "100%", background: "#0b0d12" }} />;
  }

  if (authPhase === "loginRequired") {
    return (
      <div style={shellStyle}>
        <main style={menuStyle}>
          <p style={eyebrowStyle}>{authCopy.brand}</p>
          <h1 style={headingStyle}>{authCopy.title}</h1>
          <p style={leadStyle}>{authCopy.lead}</p>
          <button type="button" style={primaryButtonStyle} onClick={goToHostedLogin}>
            {authCopy.cta}
          </button>
        </main>
      </div>
    );
  }

  if (authPhase === "profileRetry") {
    return (
      <div style={shellStyle}>
        <main style={menuStyle}>
          <p style={eyebrowStyle}>{authCopy.brand}</p>
          <h1 style={headingStyle}>{authCopy.profileTitle}</h1>
          <p style={leadStyle}>{authCopy.profileLead}</p>
          <button
            type="button"
            style={primaryButtonStyle}
            onClick={() => void retryProfile()}
            disabled={profileRetrying}
          >
            {profileRetrying ? "…" : authCopy.retry}
          </button>
        </main>
      </div>
    );
  }

  if (!activeEntry) {
    return (
      <div style={shellStyle}>
        <main style={menuStyle}>
          <p style={eyebrowStyle}>{pickerCopy.eyebrow}</p>
          <h1 style={headingStyle}>{pickerCopy.title}</h1>
          <p style={leadStyle}>{pickerCopy.lead}</p>
          <ul style={listStyle}>
            {resumeEntry ? (
              <li key={`resume-${resumeEntry.id}`}>
                <button
                  type="button"
                  style={resumeButtonStyle}
                  onClick={() => selectPackage(resumeEntry.id)}
                >
                  <span style={resumeIconWrapStyle} aria-hidden>
                    <RpIcon icon="lucide:arrow-left" size={18} />
                  </span>
                  <span style={resumeTextStyle}>
                    <span style={cardTitleStyle}>{pickerCopy.backTo(resumeEntry.title)}</span>
                    <span style={cardMetaStyle}>
                      {pickerCopy.resume} · {resumeEntry.methodologySlug.toUpperCase()} ·{" "}
                      {resumeEntry.skillDomain}
                    </span>
                  </span>
                </button>
              </li>
            ) : null}
            {DEV_PACKAGES.filter((entry) => entry.id !== resumeEntry?.id).map((entry) => (
              <li key={entry.id}>
                <button type="button" style={cardButtonStyle} onClick={() => selectPackage(entry.id)}>
                  <span style={cardTitleStyle}>{entry.title}</span>
                  <span style={cardMetaStyle}>
                    {entry.methodologySlug.toUpperCase()} · {entry.skillDomain}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </main>
      </div>
    );
  }

  const pkg = activeEntry.package;
  const resolvedDisplayName = displayName?.trim() || authSession?.displayName;

  return (
    <div style={{ height: "100vh", width: "100%", position: "relative" }}>
      <RoleplayPlayer
        key={pkg.id}
        config={config}
        package={pkg}
        format={config.format}
        mode={config.session.modeLocked ? config.session.mode : undefined}
        token={config.auth.token}
        userId={config.auth.userId}
        displayName={resolvedDisplayName}
        apiBaseUrl={config.apiBaseUrl || (typeof window !== "undefined" ? window.location.origin : "")}
        hostMode="postMessage"
        onChangeExercise={changeExercise}
        onLocaleChange={syncLocaleInUrl}
        onFormatChange={syncFormatInUrl}
        onModeChange={config.session.modeLocked ? undefined : syncModeInUrl}
      />
    </div>
  );
}

const shellStyle: CSSProperties = {
  boxSizing: "border-box",
  minHeight: "100vh",
  width: "100%",
  background: "radial-gradient(1200px 600px at 20% -10%, #1a2336 0%, #0b0d12 55%)",
  color: "#e8ecf4",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "2rem 1.25rem",
  fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif",
};

const menuStyle: CSSProperties = {
  width: "min(520px, 100%)",
  display: "flex",
  flexDirection: "column",
  gap: "0.85rem",
};

const eyebrowStyle: CSSProperties = {
  margin: 0,
  fontSize: "0.75rem",
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: "#9aa3b5",
};

const headingStyle: CSSProperties = {
  margin: 0,
  fontSize: "1.75rem",
  fontWeight: 650,
};

const leadStyle: CSSProperties = {
  margin: "0 0 0.5rem",
  color: "#9aa3b5",
  lineHeight: 1.45,
};

const primaryButtonStyle: CSSProperties = {
  appearance: "none",
  cursor: "pointer",
  border: "none",
  borderRadius: 10,
  padding: "0.85rem 1.15rem",
  background: "#e8ecf4",
  color: "#0b0d12",
  fontWeight: 650,
  fontSize: "0.98rem",
  width: "fit-content",
};

const listStyle: CSSProperties = {
  listStyle: "none",
  margin: 0,
  padding: 0,
  display: "flex",
  flexDirection: "column",
  gap: "0.65rem",
};

const cardButtonStyle: CSSProperties = {
  width: "100%",
  textAlign: "left",
  appearance: "none",
  cursor: "pointer",
  border: "1px solid #2a3140",
  borderRadius: 12,
  padding: "0.95rem 1.05rem",
  background: "#14181f",
  color: "#e8ecf4",
  display: "flex",
  flexDirection: "column",
  gap: "0.35rem",
};

const resumeButtonStyle: CSSProperties = {
  ...cardButtonStyle,
  flexDirection: "row",
  alignItems: "center",
  gap: "0.75rem",
  border: "1px solid #3d4f6f",
  background: "#1a2233",
};

const resumeIconWrapStyle: CSSProperties = {
  flexShrink: 0,
  width: "2rem",
  height: "2rem",
  borderRadius: 8,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  border: "1px solid #3d4f6f",
  background: "rgba(61, 79, 111, 0.35)",
  color: "#c5d0e6",
};

const resumeTextStyle: CSSProperties = {
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  gap: "0.35rem",
};

const cardTitleStyle: CSSProperties = {
  fontWeight: 600,
  fontSize: "0.98rem",
};

const cardMetaStyle: CSSProperties = {
  fontSize: "0.8rem",
  color: "#9aa3b5",
};
