import { getStudyRepository } from "@/lib/study/repository";
import { assertOrigin, errorResponse, noStore, parseJson, requireUuid } from "@/lib/study/route-utils";
import { sessionActionSchema } from "@/lib/study/validation";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  try {
    assertOrigin(request);
    requireUuid(params.sessionId);
    const { action } = await parseJson(request, sessionActionSchema);
    const session = await (await getStudyRepository()).updateSession(params.sessionId, action);
    return noStore({ session });
  } catch (error) {
    return errorResponse(error);
  }
}
