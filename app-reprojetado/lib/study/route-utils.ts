import { NextResponse } from "next/server";
import { z } from "zod";
import { RepositoryError } from "./repository";

export const MAX_JSON_BODY_BYTES = 64 * 1024;

export function noStore<T>(body: T, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "no-store, max-age=0");
  headers.set("Content-Type", "application/json; charset=utf-8");
  return NextResponse.json(body, { ...init, headers });
}

export function errorResponse(error: unknown) {
  if (error instanceof RepositoryError) {
    return noStore({ error: error.code, message: error.message }, { status: error.statusCode });
  }
  return noStore({ error: "internal_error", message: "Não foi possível concluir a operação." }, { status: 503 });
}

export function assertJsonRequest(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new RepositoryError("Content-Type deve ser application/json.", 400, "invalid_content_type");
  }
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_JSON_BODY_BYTES) {
    throw new RepositoryError("Corpo da requisição excede o limite permitido.", 400, "body_too_large");
  }
}

export async function parseJson<T extends z.ZodTypeAny>(request: Request, schema: T): Promise<z.infer<T>> {
  assertJsonRequest(request);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_JSON_BODY_BYTES) {
    throw new RepositoryError("Corpo da requisição excede o limite permitido.", 400, "body_too_large");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new RepositoryError("JSON inválido.", 400, "invalid_json");
  }
  const result = schema.safeParse(parsed);
  if (!result.success) {
    throw new RepositoryError("Dados inválidos.", 400, "validation_error");
  }
  return result.data;
}

export function assertOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const configured = process.env.NEXT_PUBLIC_STUDY_ORIGIN;
  if (origin && configured && origin !== configured) {
    throw new RepositoryError("Origem não permitida.", 400, "origin_not_allowed");
  }
}

export function requireUuid(value: string) {
  if (!z.string().uuid().safeParse(value).success) {
    throw new RepositoryError("Identificador de sessão inválido.", 400, "invalid_session_id");
  }
}
