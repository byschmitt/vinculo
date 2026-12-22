const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

async function verificar(page, perfil) {
  const ficheiro = pathToFileURL(path.resolve(__dirname, "../index.html"));
  ficheiro.hash = perfil;
  await page.goto(ficheiro.href);
  await page.locator("main:not([hidden])").waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  if (page.viewportSize().width < 1024) {
    assert.equal(await page.locator("#desktop-layout").isVisible(), false);
    assert.equal(await page.locator("#profile-avatar").isVisible(), true);
    assert.equal(await page.locator("#profile-photo").isVisible(), false);
    const primeiraAção = await page.locator("#result-cards button").first().boundingBox();
    assert.ok(primeiraAção.y + primeiraAção.height <= page.viewportSize().height, perfil);
    const guia = page.getByRole("button", { name: "Ajude-me a escolher" });
    assert.equal(await guia.getAttribute("aria-expanded"), "false");
    assert.equal(await page.locator("#guide-options").isVisible(), false);
    await page.locator("#result-cards button").first().click();
    await page.locator("#detail[open]").waitFor();
    await page.keyboard.press("Escape");
    await guia.focus();
    await page.keyboard.press("Enter");
    assert.equal(await guia.getAttribute("aria-expanded"), "true");
  }
  const foto = page.locator("#profile-photo");
  const original = await foto.getAttribute("src");
  const intenções = page.locator("#intentions button");
  assert.equal(await intenções.count(), 2);
  const resultados = [];
  for (const escolha of await intenções.all()) {
    await escolha.click();
    const src = await foto.getAttribute("src");
    assert.notEqual(src, original);
    await foto.evaluate(img => img.decode());
    if (page.viewportSize().width < 1024) {
      const miniatura = page.locator("#result-cards img");
      assert.equal(await miniatura.isVisible(), true);
      assert.equal(await miniatura.getAttribute("src"), src);
    }
    const exemplo = await page.locator("#result-cards .offer-example").innerText();
    await page.locator("#result-cards button").click();
    const destino = await page.locator("#detail[open] h2").innerText();
    await page.keyboard.press("Escape");
    resultados.push({ src, exemplo, destino });
  }
  for (const chave of ["src", "exemplo", "destino"]) {
    assert.notEqual(resultados[0][chave], resultados[1][chave], perfil + " / " + chave);
  }
  await page.getByRole("button", { name: "Ver tudo", exact: true }).click();
  assert.equal(await foto.getAttribute("src"), original);
  assert.equal(await page.locator("#result-cards article").count(), 2);
}

async function verificarLayouts(page) {
  const ficheiro = pathToFileURL(path.resolve(__dirname, "../index.html"));
  await page.goto(ficheiro.href);
  const layout = page.getByLabel("Layout no PC");
  assert.equal(await layout.inputValue(), "vitrine");
  await page.locator("#intentions button").first().click();
  const referência = await page.locator("#result-cards h3").innerText();
  const composições = [];
  for (const variante of ["vitrine", "destaque", "colunas"]) {
    await layout.selectOption(variante);
    composições.push(await page.locator("#bio").evaluate(bio => getComputedStyle(bio).gridTemplateAreas));
    assert.equal(await page.locator("#result-cards h3").innerText(), referência);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  }
  assert.equal(new Set(composições).size, 3);
  await page.locator('[data-profile-link="fotografia"]').click();
  await page.locator('body[data-profile="fotografia"]').waitFor();
  assert.equal(await layout.inputValue(), "destaque");
  await page.goBack();
  await page.locator('body[data-profile="loja"]').waitFor();
  assert.equal(await layout.inputValue(), "colunas");
  assert.equal(await page.locator("#result-cards h3").innerText(), referência);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await layout.isVisible(), false);
  assert.equal(await page.locator("#guide-options").isVisible(), true);
  await page.setViewportSize({ width: 1366, height: 900 });
  assert.equal(await layout.inputValue(), "colunas");
}

async function testar() {
  const browser = await chromium.launch();
  try {
    for (const viewport of [{ width: 320, height: 700 }, { width: 390, height: 844 }, { width: 1024, height: 900 }, { width: 1440, height: 900 }]) {
      const page = await browser.newPage({ viewport });
      for (const perfil of ["loja", "fotografia", "consultoria"]) await verificar(page, perfil);
      if (viewport.width >= 1024) await verificarLayouts(page);
      await page.close();
    }
    console.log("Três perfis e seis intenções em quatro larguras. Variantes, histórico e redimensionamento verificados.");
  } finally {
    await browser.close();
  }
}

testar().catch(erro => { console.error(erro); process.exitCode = 1; });
