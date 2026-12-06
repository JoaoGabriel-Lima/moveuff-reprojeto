import { getStudyRepository, RepositoryError } from "@/lib/study/repository";
import { assertOrigin, errorResponse, noStore, parseJson, requireUuid } from "@/lib/study/route-utils";
import { eventBatchSchema, parseEventItems } from "@/lib/study/validation";
import { redactTelemetryPayload, redactEventTarget } from "@/lib/study/telemetry-redaction";

export const dynamic = "force-dynamic";

export async function POST(request: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  try {
    assertOrigin(request);
    requireUuid(params.sessionId);
    const input = await parseJson(request, eventBatchSchema);
    const { valid, rejected } = parseEventItems(input.events);
    const events = valid.map((event) => {
      if (event.sessionId !== params.sessionId) {
        throw new RepositoryError("O evento não pertence à sessão informada.", 400, "session_mismatch");
      }
      return {
        ...event,
        targetId: redactEventTarget(event.targetId),
        payload: redactTelemetryPayload(event.payload),
      };
    });
    const result = await (await getStudyRepository()).appendEvents(params.sessionId, events);
    return noStore({ ...result, rejected: [...result.rejected, ...rejected] });
  } catch (error) {
    return errorResponse(error);
  }
}
