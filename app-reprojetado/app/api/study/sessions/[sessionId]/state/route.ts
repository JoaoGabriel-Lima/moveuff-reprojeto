import { getStudyRepository } from "@/lib/study/repository";
import { assertOrigin, errorResponse, noStore, requireUuid } from "@/lib/study/route-utils";

export const dynamic = "force-dynamic";

export async function GET(request: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  try {
    assertOrigin(request);
    requireUuid(params.sessionId);
    return noStore(await (await getStudyRepository()).getParticipantState(params.sessionId));
  } catch (error) {
    return errorResponse(error);
  }
}
