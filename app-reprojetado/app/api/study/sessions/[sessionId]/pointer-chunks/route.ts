import { getStudyRepository, RepositoryError } from "@/lib/study/repository";
import { assertOrigin, errorResponse, noStore, parseJson, requireUuid } from "@/lib/study/route-utils";
import { parsePointerItems, pointerBatchSchema } from "@/lib/study/validation";
import { redactEventTarget } from "@/lib/study/telemetry-redaction";

export const dynamic = "force-dynamic";

export async function POST(request: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  try {
    assertOrigin(request);
    requireUuid(params.sessionId);
    const input = await parseJson(request, pointerBatchSchema);
    const { valid, rejected } = parsePointerItems(input.chunks);
    const chunks = valid.map((chunk) => {
      if (chunk.sessionId !== params.sessionId) {
        throw new RepositoryError("O bloco não pertence à sessão informada.", 400, "session_mismatch");
      }
      return {
        ...chunk,
        samples: chunk.samples.map((sample) => ({
          ...sample,
          targetId: redactEventTarget(sample.targetId),
        })),
      };
    });
    const result = await (await getStudyRepository()).appendPointerChunks(params.sessionId, chunks);
    return noStore({ ...result, rejected: [...result.rejected, ...rejected] });
  } catch (error) {
    return errorResponse(error);
  }
}
