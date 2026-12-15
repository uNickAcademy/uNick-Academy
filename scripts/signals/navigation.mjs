/** Verify the shared navigation throughout the static games area. */
import assert from "node:assert/strict";
const { chromium } = await import(
  process.env.SIGNALS_PLAYWRIGHT_MODULE || "playwright"
);
const AxeBuilder = (
  await import(process.env.SIGNALS_AXE_MODULE || "@axe-core/playwright")
).default;
const origin = process.env.GAMES_BASE_URL || "http://127.0.0.1:8788";
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 320, height: 800 } });
const p = await c.newPage();
const check = async (step) => {
  await p.locator("header .academy-home").waitFor();
  assert.equal(
    await p.locator("header .academy-home").getAttribute("href"),
    "/",
  );
  assert.equal(await p.locator("header .brand").getAttribute("href"), "/");
  await p.waitForFunction(
    () => document.querySelector("header .brand img")?.naturalWidth > 0,
  );
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    step + " overflows",
  );
};
try {
  await p.goto(origin + "/games/library");
  await p.getByRole("heading", { name: "Find your kind of play." }).waitFor();
  await check("chooser");
  await p.locator(".game.memory").click();
  await p.getByRole("button", { name: /Create a game/ }).waitFor();
  await check("Memory home");
  await p.getByRole("button", { name: /Create a game/ }).click();
  await p.locator('[data-topic="family"]').waitFor();
  await check("topic picker");
  await p.locator('[data-topic="family"]').click();
  await p.getByRole("button", { name: "Next" }).click();
  await check("name form");
  await p.getByLabel("Your name", { exact: true }).fill("Navigation check");
  await p.getByRole("button", { name: /Play on this device/ }).click();
  await p.getByRole("button", { name: /Everyone ready/ }).waitFor();
  await check("Memory lobby");
  await p.getByRole("button", { name: /Everyone ready/ }).click();
  await p.locator('[data-card="0"]').waitFor();
  await check("Memory board");
  const deck = await p.evaluate(
    () => JSON.parse(localStorage.getItem("unick-memory-v2:local")).room.deck,
  );
  for (const id of new Set(deck)) {
    for (const index of deck.flatMap((v, i) => (v === id ? [i] : [])))
      await p.locator(`[data-card="${index}"]`).click();
  }
  await p.getByRole("heading", { name: "Look at those memories." }).waitFor();
  await check("Memory results");
  const a = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.equal(a.violations.length, 0, JSON.stringify(a.violations));
  await p.locator("header .all-games-link").click();
  await p.getByRole("heading", { name: "Find your kind of play." }).waitFor();
  await p.locator(".game.signals").click();
  await p.getByRole("button", { name: /Create a mission/ }).waitFor();
  await check("Signals home");
  await p.getByRole("button", { name: /Create a mission/ }).click();
  await check("Signals name form");
  if (!origin.includes("127.0.0.1") && !origin.includes("localhost")) {
    await p.locator("header .academy-home").click();
    await p.waitForURL((url) => !url.pathname.startsWith("/games"));
    assert(["/", "/pl", "/en"].includes(new URL(p.url()).pathname));
    assert((await p.title()).includes("uNick"));
  }
  console.log(
    "PASS: logo and main-website home link on chooser, Memory home/picker/form/lobby/board/results, Signals home/form; 320px layout and Memory results accessibility.",
  );
} finally {
  await b.close();
}
