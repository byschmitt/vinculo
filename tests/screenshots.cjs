const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const assert = require("node:assert/strict");

async function capture() {
  const browser = await chromium.launch();
  try {
    for (const [file, route, width, height, guided] of [
      ["loja", "index", 1440, 900, false],
      ["editor", "editor", 1440, 1000, false],
      ["sugestao", "index", 390, 844, true],
    ]) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
      const requests = [];
      page.on("request", req => { if (!req.url().startsWith("file:")) requests.push(req.url()); });
      await page.goto(pathToFileURL(path.resolve(__dirname, "../" + route + ".html")).href);
      if (guided) {
        await page.locator("#guide-toggle").click();
        await page.locator("#intentions button").first().click();
        await page.evaluate(() => window.scrollTo(0, 0));
      }
      for (const frame of page.frames()) {
        await frame.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all([...document.images].filter(img => img.src).map(img => img.decode()));
        });
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      assert.deepEqual(requests, []);
      await page.screenshot({ path: path.resolve(__dirname, "../docs/" + file + ".jpg"),
        quality: 90, fullPage: true, animations: "disabled" });
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

capture().catch(error => { console.error(error); process.exitCode = 1; });
