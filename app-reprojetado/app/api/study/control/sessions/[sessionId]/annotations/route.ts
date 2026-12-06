import { getStudyRepository } from "@/lib/study/repository";
import { assertOrigin, errorResponse, noStore, parseJson, requireUuid } from "@/lib/study/route-utils";
import { annotationSchema } from "@/lib/study/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  try {
    assertOrigin(request);
    requireUuid(params.sessionId);
    const input = await parseJson(request, annotationSchema);
    const annotation = await (await getStudyRepository()).addAnnotation(params.sessionId, input.kind, input.note);
    return noStore({ annotation }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
