import { createSessionSchema } from "@/lib/study/validation";
import { getStudyRepository, participantPath } from "@/lib/study/repository";
import { assertOrigin, noStore, parseJson, errorResponse } from "@/lib/study/route-utils";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const input = await parseJson(request, createSessionSchema);
    const repository = await getStudyRepository();
    const session = await repository.createSession(input);
    return noStore(
      {
        session: {
          id: session.id,
          status: session.status,
          participantCode: session.participantCode,
          scenarioVersion: session.scenarioVersion,
          startedAt: session.startedAt,
        },
        participantUrl: participantPath(session.id),
      },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
