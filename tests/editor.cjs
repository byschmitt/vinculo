const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const blocos = ["perfil", "orientacao", "ofertas"];
const originais = {
  loja: [[0, 0, 5, 8], [5, 0, 7, 3], [5, 3, 7, 5]],
  fotografia: [[0, 0, 12, 5], [0, 5, 5, 3], [5, 5, 7, 5]],
  consultoria: [[0, 0, 4, 7], [4, 0, 4, 4], [8, 0, 4, 6]]
};
const ofertas = {
  loja: ["Caneca de grés", "Jarra alta"],
  fotografia: ["Retrato essencial", "Reportagem de marca"],
  consultoria: ["Sessão de preços", "Mapa de ofertas"]
};

function bloco(page, chave) {
  return page.locator(`#editor-grid [data-block="${chave}"]`);
}

async function verificarGrelha(page, composição) {
  for (const [índice, chave] of blocos.entries()) {
    const coordenadas = await bloco(page, chave).evaluate(el => ["--x", "--y", "--w", "--h"]
      .map(prop => parseFloat(el.style.getPropertyValue(prop))));
    assert.deepEqual(coordenadas, composição[índice], chave);
  }
}

async function arrastar(page, chave, alça, colunas, linhas) {
  const alvo = bloco(page, chave).locator(`[data-handle="${alça}"]`);
  await alvo.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await alvo.boundingBox();
  const { passoX, passoY } = await page.locator("#editor-grid").evaluate(grelha => {
    const estilo = getComputedStyle(grelha);
    return {
      passoX: parseFloat(estilo.gridTemplateColumns) + (parseFloat(estilo.columnGap) || 0),
      passoY: parseFloat(estilo.gridTemplateRows) + (parseFloat(estilo.rowGap) || 0)
    };
  });
  assert.ok(passoX > 0 && passoY > 0, "A grelha precisa de passos medíveis");
  const meioX = x + width / 2;
  const meioY = y + height / 2;
  await page.mouse.move(meioX, meioY);
  await page.mouse.down();
  await page.mouse.move(meioX + colunas * passoX, meioY + linhas * passoY, { steps: 8 });
  await page.mouse.up();
}

async function verificarPrévia(page, perfil, ordem) {
  const iframe = await page.locator("#mobile-preview").elementHandle();
  const prévia = await iframe.contentFrame();
  await prévia.waitForFunction(({ perfil, ordem }) =>
    document.body?.dataset.preview === "mobile" && document.body.dataset.profile === perfil &&
    [...document.querySelectorAll("#bio > [data-bio-block]")].map(el => el.dataset.bioBlock).join() === ordem.join(),
  { perfil, ordem });
  assert.deepEqual(await prévia.locator("#result-cards h3").allTextContents(), ofertas[perfil]);
  return prévia;
}

async function testar() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.setDefaultTimeout(5000);
    const erros = [];
    page.on("pageerror", erro => erros.push(erro.message));
    await page.goto(pathToFileURL(path.resolve(__dirname, "../index.html")).href);
    assert.deepEqual(await page.locator("#result-cards h3").allTextContents(), ofertas.loja);
    await page.getByRole("link", { name: "Editar bio" }).click();
    const escolher = page.locator("#editor-profile");
    const guardar = page.locator("#editor-save");
    assert.equal(await escolher.inputValue(), "loja");
    assert.equal(await guardar.isDisabled(), true);
    await verificarGrelha(page, originais.loja);
    const prévia = await verificarPrévia(page, "loja", blocos);
    let navegações = 0;
    const registarNavegação = frame => { if (frame === prévia) navegações++; };
    page.on("framenavigated", registarNavegação);

    await arrastar(page, "perfil", "move", 0, 4);
    await verificarGrelha(page, [[0, 4, 5, 8], [5, 0, 7, 3], [5, 3, 7, 5]]);
    await verificarPrévia(page, "loja", ["orientacao", "ofertas", "perfil"]);

    await arrastar(page, "ofertas", "resize", -1, 1);
    await verificarGrelha(page, [[0, 4, 5, 8], [5, 0, 7, 3], [5, 3, 6, 6]]);

    await bloco(page, "perfil").locator('[data-handle="move"]').press("ArrowUp");
    assert.equal(await verificarPrévia(page, "loja", ["orientacao", "perfil", "ofertas"]), prévia);
    await bloco(page, "perfil").locator('[data-handle="resize"]').press("ArrowLeft");
    const lojaEditada = [[0, 3, 4, 8], [5, 0, 7, 3], [5, 3, 6, 6]];
    await verificarGrelha(page, lojaEditada);
    await bloco(page, "perfil").locator('[data-handle="move"]').press("ArrowLeft");
    await verificarGrelha(page, lojaEditada);
    assert.match(await page.locator("#editor-status").innerText(), /limite da grelha/);
    assert.equal(navegações, 0, "Os ajustes não devem recarregar a prévia");
    page.off("framenavigated", registarNavegação);

    await guardar.click();
    await page.reload();
    await verificarGrelha(page, lojaEditada);
    await verificarPrévia(page, "loja", ["orientacao", "perfil", "ofertas"]);
    assert.equal(await guardar.isDisabled(), true);

    await escolher.selectOption("fotografia");
    await verificarGrelha(page, originais.fotografia);
    await verificarPrévia(page, "fotografia", blocos);
    await bloco(page, "orientacao").locator('[data-handle="move"]').press("ArrowDown");
    const fotografiaEditada = [[0, 0, 12, 5], [0, 6, 5, 3], [5, 5, 7, 5]];
    await verificarGrelha(page, fotografiaEditada);
    await verificarPrévia(page, "fotografia", ["perfil", "ofertas", "orientacao"]);
    await guardar.click();

    await page.evaluate(() => localStorage.setItem("vinculo:layout:consultoria", "{"));
    await escolher.selectOption("consultoria");
    await verificarGrelha(page, originais.consultoria);
    await verificarPrévia(page, "consultoria", blocos);
    assert.equal(await guardar.isDisabled(), true);
    await escolher.selectOption("loja");
    await verificarGrelha(page, lojaEditada);
    await escolher.selectOption("fotografia");
    await verificarGrelha(page, fotografiaEditada);
    await escolher.selectOption("loja");
    await page.locator("#editor-public").click();

    const bio = page.locator("#bio");
    await page.locator('body[data-profile="loja"] #bio[data-layout="personalizado"]').waitFor();
    assert.deepEqual(await bio.locator('[data-bio-block="ofertas"]').evaluate(el => {
      const estilo = getComputedStyle(el);
      return [estilo.gridColumnStart, estilo.gridColumnEnd, estilo.gridRowStart, estilo.gridRowEnd];
    }), ["6", "span 6", "4", "span 6"]);
    assert.deepEqual(await page.locator("#result-cards h3").allTextContents(), ofertas.loja);

    await page.setViewportSize({ width: 390, height: 844 });
    const ordemMóvel = await bio.locator(":scope > [data-bio-block]").evaluateAll(elementos => elementos
      .map(el => ({ bloco: el.dataset.bioBlock, y: el.getBoundingClientRect().top }))
      .sort((a, b) => a.y - b.y).map(el => el.bloco));
    assert.deepEqual(ordemMóvel, ["orientacao", "perfil", "ofertas"]);
    assert.equal(await page.locator("#desktop-layout").isVisible(), false);
    await page.locator("#result-cards button").first().click();
    await page.locator("#detail[open]").waitFor();
    await page.keyboard.press("Escape");

    await page.locator('[data-profile-link="fotografia"]').click();
    await page.locator('body[data-profile="fotografia"] #bio[data-layout="personalizado"]').waitFor();
    assert.deepEqual(await page.locator("#result-cards h3").allTextContents(), ofertas.fotografia);
    await page.locator('[data-profile-link="consultoria"]').click();
    await page.locator('body[data-profile="consultoria"] #bio[data-layout="colunas"]').waitFor();
    assert.deepEqual(await page.locator("#result-cards h3").allTextContents(), ofertas.consultoria);
    await page.getByRole("link", { name: "Editar bio" }).click();
    assert.equal(await escolher.inputValue(), "consultoria");
    await verificarGrelha(page, originais.consultoria);
    const reset = page.locator("#editor-reset");
    assert.equal(await reset.isDisabled(), true);
    await escolher.selectOption("loja");
    await reset.click();
    await verificarGrelha(page, originais.loja);
    await verificarPrévia(page, "loja", blocos);
    assert.equal(await guardar.isEnabled(), true);
    await page.reload();
    await verificarGrelha(page, lojaEditada);
    await reset.click();
    await guardar.click();
    assert.equal(await page.evaluate(() => localStorage.getItem("vinculo:layout:loja")), null);
    await page.reload();
    await verificarGrelha(page, originais.loja);
    await escolher.selectOption("fotografia");
    await verificarGrelha(page, fotografiaEditada);
    await escolher.selectOption("loja");
    await page.locator("#editor-public").click();
    assert.equal(await page.locator("#bio").getAttribute("data-layout"), "vitrine");
    await page.getByRole("button", { name: "Sobre", exact: true }).click();
    assert.match(await page.locator("dialog[open]").innerText(), /Alan Schmitt/i);
    await page.keyboard.press("Escape");
    assert.deepEqual(erros, []);
    console.log("Editor, rato, teclado, prévia sem recarga, bio pública, persistência e recuperação por perfil verificados.");
  } finally {
    await browser.close();
  }
}

testar().catch(erro => { console.error(erro); process.exitCode = 1; });
