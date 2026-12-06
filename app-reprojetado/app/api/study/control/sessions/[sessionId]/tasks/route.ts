import { TASKS_BY_SCENARIO } from "@/lib/study/domain";
import { getStudyRepository, RepositoryError } from "@/lib/study/repository";
import { assertOrigin, errorResponse, noStore, parseJson, requireUuid } from "@/lib/study/route-utils";
import { taskActionSchema } from "@/lib/study/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  try {
    assertOrigin(request);
    requireUuid(params.sessionId);
    const input = await parseJson(request, taskActionSchema);
    const repository = await getStudyRepository();
    if (input.action === "start") {
      const session = await repository.getSession(params.sessionId);
      if (session && !TASKS_BY_SCENARIO[session.scenarioVersion].includes(input.taskId)) {
        throw new RepositoryError(`A tarefa ${input.taskId} não pertence a este cenário.`, 409, "task_not_in_scenario");
      }
    }
    const task = input.action === "start"
      ? await repository.createTask(params.sessionId, input.taskId)
      : await repository.updateTask(params.sessionId, input.taskId, input.action, input.reason);
    return noStore({ task });
  } catch (error) {
    return errorResponse(error);
  }
}
