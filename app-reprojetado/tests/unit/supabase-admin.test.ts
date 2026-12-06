import { afterEach, describe, expect, it, vi } from "vitest";

describe("Supabase admin client", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("always bypasses the Next.js data cache when reading study state", async () => {
    const fetchMock = vi.fn(async (..._args: Parameters<typeof fetch>) =>
      new Response("[]", {
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key");
    vi.stubGlobal("fetch", fetchMock);

    const { createAdminClient } = await import("@/lib/supabase/admin");
    await createAdminClient()
      .from("interaction_events")
      .select("*")
      .eq("session_id", "00000000-0000-4000-8000-000000000000");

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ cache: "no-store" });
  });
});
