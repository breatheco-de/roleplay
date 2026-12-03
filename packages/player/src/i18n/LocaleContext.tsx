"use client";

import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import type { SupportedLocale } from "@breatheco-de/roleplay-core";
import { t, type MessageKey } from "./t.js";

type LocaleContextValue = {
  locale: SupportedLocale;
  localeLocked: boolean;
  setLocale: (locale: SupportedLocale) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider(props: {
  locale: SupportedLocale;
  localeLocked: boolean;
  setLocale: (locale: SupportedLocale) => void;
  children: ReactNode;
}) {
  const value = useMemo<LocaleContextValue>(
    () => ({
      locale: props.locale,
      localeLocked: props.localeLocked,
      setLocale: props.setLocale,
      t: (key, vars) => t(props.locale, key, vars),
    }),
    [props.locale, props.localeLocked, props.setLocale],
  );
  return (
    <LocaleContext.Provider value={value}>{props.children}</LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    return {
      locale: "en",
      localeLocked: false,
      setLocale: () => {},
      t: (key, vars) => t("en", key, vars),
    };
  }
  return ctx;
}
