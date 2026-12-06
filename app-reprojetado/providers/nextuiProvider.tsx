"use client";

import { PreferencesProvider } from "@/components/moveuff/preferences-provider";
import { StudyProvider } from "./study-provider";
import { TelemetryProvider } from "./telemetry-provider";

export function Providers({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <PreferencesProvider>
      <StudyProvider>
        <TelemetryProvider>{children}</TelemetryProvider>
      </StudyProvider>
    </PreferencesProvider>
  );
}
