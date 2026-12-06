import { describe, expect, it } from "vitest";
import { matchesSearch, normalizeSearch } from "@/lib/moveuff/search";

describe("busca das listas", () => {
  it("ignora maiúsculas, acentos e espaços extras", () => {
    expect(normalizeSearch("  Comunicação   DEGRADADA ")).toBe("comunicacao degradada");
    expect(matchesSearch("comunicacao", ["Comunicação degradada"])).toBe(true);
  });

  it("cada palavra precisa aparecer em algum campo", () => {
    const fields = ["PWX2390", "Bateria baixa"];
    expect(matchesSearch("pwx bateria", fields)).toBe(true);
    expect(matchesSearch("pwx sinal", fields)).toBe(false);
  });

  it("busca vazia aceita tudo e campos ausentes não quebram", () => {
    expect(matchesSearch("", ["qualquer coisa"])).toBe(true);
    expect(matchesSearch("   ", [])).toBe(true);
    expect(matchesSearch("ch-001", ["CH-001", null, undefined])).toBe(true);
  });
});
