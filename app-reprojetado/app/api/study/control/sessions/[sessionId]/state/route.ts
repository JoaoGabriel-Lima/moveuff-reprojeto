import { getStudyRepository } from "@/lib/study/repository";
import { assertOrigin, errorResponse, noStore, requireUuid } from "@/lib/study/route-utils";

export const dynamic = "force-dynamic";

export async function GET(request: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  try {
    assertOrigin(request);
    requireUuid(params.sessionId);
    const state = await (await getStudyRepository()).getControlState(params.sessionId);
    if (!state) return noStore({ error: "session_not_found", message: "Sessão não encontrada." }, { status: 404 });
    return noStore(state);
  } catch (error) {
    return errorResponse(error);
  }
}
