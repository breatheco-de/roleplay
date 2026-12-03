"use client";

import { Suspense, type ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div style={{ color: "#9aa3b5", padding: 24 }}>Loading…</div>}>{children}</Suspense>;
}
