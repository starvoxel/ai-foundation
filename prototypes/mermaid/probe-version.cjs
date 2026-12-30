// Spike: can a CI runner read GitHub's Mermaid version from a rendered page?
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(process.argv[2], { waitUntil: 'domcontentloaded', timeout: 60000 });
  const deadline = Date.now() + 60000;
  let version;
  while (!version && Date.now() < deadline) {
    await page.waitForTimeout(2000);
    for (const frame of page.frames().filter((f) => f !== page.mainFrame())) {
      const text = await frame.evaluate(() => [...document.querySelectorAll('svg')].map((s) => s.textContent).join(' ')).catch(() => '');
      version ??= text.match(/v(\d+\.\d+\.\d+)/)?.[1];
    }
  }
  console.log('frames:', page.frames().map((f) => f.url().split('?')[0]).join(' '));
  console.log(version ? `GitHub Mermaid version: ${version}` : 'could not read the version');
  await browser.close();
  process.exitCode = version ? 0 : 1;
})();
