import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const telas = [
  "/entrar",
  "/operacao",
  "/frota",
  "/estacoes",
  "/estacoes/station-recharge-1",
  "/bicicleta/PWX2390",
  "/chamados",
  "/relatos",
  "/mensagens",
  "/gestao",
  "/registro",
  "/regras",
  "/preferencias",
];

async function violacoes(page: Page) {
  const resultado = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .exclude(".gm-style")
    .analyze();
  return resultado.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

for (const tela of telas) {
  test(`${tela} segue a WCAG 2.2 AA`, async ({ page }) => {
    await page.goto(tela);
    await page.waitForLoadState("networkidle");
    expect(await violacoes(page)).toEqual([]);
  });
}

const temas = {
  "tema escuro": { theme: "dark" },
  "alto contraste": { contrast: "more" },
  "alto contraste no escuro": { theme: "dark", contrast: "more" },
};

for (const [nome, preferencias] of Object.entries(temas)) {
  test(`/operacao com ${nome} segue a WCAG 2.2 AA`, async ({ page }) => {
    await page.addInitScript((p) => localStorage.setItem("moveuff-prefs", JSON.stringify(p)), preferencias);
    await page.goto("/operacao");
    await page.waitForLoadState("networkidle");
    expect(await violacoes(page)).toEqual([]);
  });
}

test("o primeiro Tab pula a barra lateral", async ({ page }) => {
  await page.goto("/operacao");
  await page.waitForLoadState("networkidle");

  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Pular para o conteúdo" })).toBeFocused();

  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  const focoNoConteudo = await page.evaluate(() => document.getElementById("conteudo")?.contains(document.activeElement));
  expect(focoNoConteudo).toBe(true);
});

test("abrir uma ocorrência leva o foco ao detalhe, e voltar devolve à fila", async ({ page }) => {
  await page.goto("/operacao");
  await page.waitForLoadState("networkidle");

  const linha = page.locator('[data-study-id="panel-bike-PWX2390"]');
  await linha.click();
  await expect(page.getByRole("heading", { name: "PWX2390" })).toBeFocused();

  await page.getByRole("button", { name: "Voltar" }).click();
  await expect(linha).toBeFocused();
});

test("o tamanho do texto aumenta a interface inteira", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("moveuff-prefs", JSON.stringify({ textSize: "larger" })));
  await page.goto("/operacao");

  const fonte = await page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
  expect(fonte).toBe("20px");
});

test("a geração por estação segue a WCAG 2.2 AA, em linhas e no mapa de calor", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("moveuff-scenario", "fleet-demo"));
  await page.goto("/gestao");
  await page.waitForLoadState("networkidle");

  await page.getByRole("radio", { name: "Por estação (% do esperado)" }).click();
  expect(await violacoes(page)).toEqual([]);

  await page.getByRole("radio", { name: "30 dias" }).click();
  expect(await violacoes(page)).toEqual([]);
});

test("Alt+T leva ao aviso e Esc devolve o foco", async ({ page }) => {
  await page.goto("/preferencias");
  await page.waitForLoadState("networkidle");

  const limpar = page.getByRole("button", { name: "Limpar ações" });
  await limpar.click();
  await page.keyboard.press("Alt+KeyT");
  const aviso = page.getByRole("status").filter({ hasText: "Ações limpas" });
  await expect(aviso.getByRole("button", { name: "Fechar aviso" })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(limpar).toBeFocused();
});

test("as setas trocam a opção dentro de um seletor", async ({ page }) => {
  await page.goto("/gestao");
  await page.waitForLoadState("networkidle");

  await page.getByRole("radio", { name: "6 h" }).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await expect(page.getByRole("radio", { name: "24 h" })).toBeChecked();
});

test.describe("em 320 px de largura", () => {
  test.use({ viewport: { width: 320, height: 700 } });
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("moveuff-scenario", "fleet-demo"));
  });

  for (const tela of telas) {
    test(`${tela} cabe na tela sem cortar conteúdo`, async ({ page }) => {
      await page.goto(tela);
      await page.waitForLoadState("networkidle");

      const vazando = await page.evaluate(() => {
        const rolaDeLado = (el: Element) => {
          for (let p = el.parentElement; p && p.tagName !== "MAIN"; p = p.parentElement) {
            if (["auto", "scroll"].includes(getComputedStyle(p).overflowX)) return true;
          }
          return false;
        };
        return [...document.querySelectorAll("#conteudo *")]
          .filter((el) => !el.closest(".gm-style") && !rolaDeLado(el))
          .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
          .map((el) => (el as HTMLElement).innerText?.slice(0, 40) || el.tagName);
      });
      expect(vazando).toEqual([]);
    });
  }
});
