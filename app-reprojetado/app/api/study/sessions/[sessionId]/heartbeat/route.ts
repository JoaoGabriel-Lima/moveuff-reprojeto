import { getStudyRepository } from "@/lib/study/repository";
import { assertOrigin, errorResponse, noStore, parseJson, requireUuid } from "@/lib/study/route-utils";
import { heartbeatSchema } from "@/lib/study/event-schema";

export const dynamic = "force-dynamic";

export async function POST(request: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  try {
    assertOrigin(request);
    requireUuid(params.sessionId);
    const heartbeat = await parseJson(request, heartbeatSchema);
    return noStore({ presence: await (await getStudyRepository()).upsertPresence(params.sessionId, heartbeat) });
  } catch (error) {
    return errorResponse(error);
  }
}
