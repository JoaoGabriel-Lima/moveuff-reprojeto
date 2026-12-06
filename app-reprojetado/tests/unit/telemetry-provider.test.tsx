import { render, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";

const { trackTelemetry } = vi.hoisted(() => ({
  trackTelemetry: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/providers/study-provider", () => ({
  useStudy: () => ({
    sessionId: "00000000-0000-4000-8000-000000000001",
    sessionState: { status: "running", telemetryEnabled: true },
    currentRoute: "/dashboard",
    selectedBikeId: null,
    setSelectedBikeId: vi.fn(),
  }),
}));

vi.mock("@/lib/study/telemetry-client", () => ({
  TelemetryClient: class {
    get clientId() {
      return "00000000-0000-4000-8000-000000000002";
    }

    start() {}
    stop() {}
    async flush() {}
    async flushOnPageHide() {}
    async track(...args: unknown[]) {
      await trackTelemetry(...args);
    }
    async sendHeartbeat() {
      return true;
    }
    async pendingCounts() {
      return { pendingEventCount: 0, pendingPointerChunkCount: 0 };
    }
    async enqueuePointerChunk() {}
  },
  pointerChunkFromSamples: vi.fn(),
}));

import { TelemetryProvider } from "@/providers/telemetry-provider";

describe("TelemetryProvider", () => {
  it("reports the initial visible interface state when the study starts", async () => {
    const view = render(createElement(TelemetryProvider, null, createElement("div", null, "MoveUFF")));

    await waitFor(() => {
      expect(trackTelemetry).toHaveBeenCalledWith(
        "visibility_changed",
        "/dashboard",
        undefined,
        { visibility: "visible" },
      );
    });

    view.unmount();
  });
});
