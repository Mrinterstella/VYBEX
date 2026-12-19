const { chromium } = require("playwright");

async function measure(browser, name, viewport) {
  const page = await browser.newPage({ viewport });
  const consoleErrors = [];

  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  await page.addInitScript(() => {
    window.__vybexMetrics = { cls: 0, inp: 0, lcp: 0 };

    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) window.__vybexMetrics.cls += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });

    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__vybexMetrics.inp = Math.max(
          window.__vybexMetrics.inp,
          entry.duration
        );
      }
    }).observe({ type: "interaction", buffered: true });

    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__vybexMetrics.lcp = entry.startTime;
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });

  await page.goto("http://localhost:3000/", {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(3000);

  const result = await page.evaluate(() => {
    const navigation = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");

    return {
      viewport: { width: innerWidth, height: innerHeight },
      lcpMs: Math.round(window.__vybexMetrics.lcp),
      cls: Number(window.__vybexMetrics.cls.toFixed(4)),
      inpMs: Math.round(window.__vybexMetrics.inp),
      domContentLoadedMs: Math.round(navigation.domContentLoadedEventEnd),
      loadMs: Math.round(navigation.loadEventEnd),
      resourceCount: resources.length,
      transferBytes: resources.reduce(
        (total, entry) => total + (entry.transferSize || 0),
        0
      ),
    };
  });

  result.consoleErrors = consoleErrors;
  console.log(`${name}=${JSON.stringify(result)}`);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  await measure(browser, "desktop", { width: 1440, height: 900 });
  await measure(browser, "mobile", { width: 390, height: 844 });
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
