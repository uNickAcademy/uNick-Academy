import { mkdir } from "node:fs/promises";
await mkdir(new URL("../../docs/signals/review/", import.meta.url), {
  recursive: true,
});
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const { chromium } = await import(
  process.env.SIGNALS_PLAYWRIGHT_MODULE || "playwright"
);
const AxeBuilder = (
  await import(process.env.SIGNALS_AXE_MODULE || "@axe-core/playwright")
).default;
const browser = await chromium.launch({ headless: true });
const contexts = await Promise.all([
  browser.newContext({ viewport: { width: 1440, height: 1100 } }),
  browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  }),
]);
const pages = await Promise.all(contexts.map((c) => c.newPage()));
const [host, guest] = pages;
const errors = [];
const responses = [[], []];
pages.forEach((p, i) => {
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", async (r) => {
    if (
      r.url().includes("/api/command") ||
      r.url().includes("/rest/v1/rpc/signals_command")
    )
      try {
        responses[i].push(await r.json());
      } catch {}
  });
});
const base =
  process.env.SIGNALS_BASE_URL || "http://127.0.0.1:8788/games/signals/";
let code;
const shot = async (page, name) =>
  page.screenshot({
    path: fileURLToPath(
      new URL("../../docs/signals/review/" + name + ".png", import.meta.url),
    ),
    fullPage: true,
  });
const axe = async (page, name) => {
  assert.equal(
    await page.locator(".site-header .academy-home").getAttribute("href"),
    "/",
  );
  assert.equal(
    await page.locator(".site-header .brand").getAttribute("href"),
    "/",
  );
  const r = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.equal(
    r.violations.length,
    0,
    name +
      ": " +
      JSON.stringify(
        r.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
      ),
  );
};
const visibleRoom = (index) =>
  responses[index].filter((r) => r.room?.status === "playing").at(-1)?.room;
try {
  await host.goto(base);
  await host.getByRole("button", { name: /Create a mission/ }).waitFor();
  await host.waitForFunction(() =>
    [...document.querySelectorAll(".brand img,.agent-image")].every(
      (i) => i.complete && i.naturalWidth > 0,
    ),
  );
  await shot(host, "home");
  await axe(host, "home");
  await host.setViewportSize({ width: 320, height: 740 });
  assert(
    await host.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await host.setViewportSize({ width: 1440, height: 1100 });
  await host.getByRole("button", { name: /How to play/ }).click();
  await host.getByRole("dialog").waitFor();
  await axe(host, "rules");
  await host.getByRole("button", { name: "Ready to connect" }).click();
  await host.getByRole("button", { name: /Create a mission/ }).click();
  await host.getByLabel("Your name", { exact: true }).fill("Alex");
  await host.getByRole("button", { name: /Create my room/ }).click();
  await host.locator(".invite-code").waitFor();
  code = (await host.locator(".invite-code").innerText()).trim();
  await shot(host, "lobby");
  await axe(host, "lobby");
  await guest.goto(base + "?room=" + code);
  await guest.getByLabel("Your name", { exact: true }).fill("Sam");
  await guest.getByRole("button", { name: /Join the room/ }).click();
  await host.locator(".player-name").filter({ hasText: /Sam/ }).waitFor();
  await host.getByRole("button", { name: /Review our words/ }).click();
  await host
    .getByRole("heading", { name: "Meet your mission words." })
    .waitFor();
  await guest
    .getByRole("heading", { name: "Meet your mission words." })
    .waitFor();
  assert.equal(await host.locator("[data-review]").count(), 25);
  assert.equal(await guest.locator("[data-review]").count(), 25);
  assert.equal(await host.locator(".review-key-label").count(), 0);
  assert.equal(await host.locator(".key-g,.key-d,[data-card]").count(), 0);
  const preflight = responses[0]
    .filter((r) => r.room?.status === "briefing")
    .at(-1)?.room;
  assert(preflight);
  assert.equal(preflight.myKey, null);
  assert(!("reviewKeys" in preflight));
  assert(!("keys" in preflight));
  const preparedWords = preflight.board.map((w) => w.id).sort();
  await host.locator("[data-review] summary").first().click();
  const openIndex = await host
    .locator("[data-review][open]")
    .first()
    .getAttribute("data-review");
  await shot(host, "vocabulary-before-mission");
  await axe(host, "vocabulary before mission");
  await guest.setViewportSize({ width: 320, height: 740 });
  assert(
    await guest.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await axe(guest, "mobile vocabulary");
  await guest.setViewportSize({ width: 390, height: 844 });
  await host.getByRole("button", { name: /I’m ready to play/ }).click();
  await host
    .getByText("Ready · waiting for your partner", { exact: true })
    .waitFor();
  assert.equal(
    await host.locator(`[data-review="${openIndex}"][open]`).count(),
    1,
  );
  await guest.reload();
  await guest
    .getByRole("heading", { name: "Meet your mission words." })
    .waitFor();
  await guest.getByRole("button", { name: /I’m ready to play/ }).click();
  await host.locator('[data-card="0"]').waitFor();
  await guest.locator('[data-card="0"]').waitFor();
  assert.equal(await host.locator("[data-card]").count(), 25);
  assert.equal(await host.locator(".key-g").count(), 9);
  assert.equal(await host.locator(".key-d").count(), 3);
  assert.equal(await guest.locator(".key-g").count(), 0);
  assert.equal(await guest.locator("[data-review]").count(), 0);
  await shot(host, "private-key");
  await axe(host, "private key");
  let state = visibleRoom(0);
  assert(state);
  assert.deepEqual(state.board.map((w) => w.id).sort(), preparedWords);
  assert(!("keys" in state));
  assert(!("reviewKeys" in state));
  assert(state.board.every((w) => !w.senses));
  await guest.locator('[data-card="0"]').click();
  assert.equal(
    await guest.getByRole("button", { name: "Confirm this word" }).count(),
    0,
  );
  const forbidden = state.board[0].word;
  await host.getByLabel("Your clue", { exact: true }).fill(forbidden);
  await host.getByRole("button", { name: /Send my clue/ }).click();
  await host
    .getByRole("alert")
    .filter({ hasText: /repeats a word/ })
    .waitFor();
  await host.getByLabel("Your clue", { exact: true }).fill("harmony");
  await host.getByRole("button", { name: /Send my clue/ }).click();
  await guest
    .locator(".mission-state")
    .filter({ hasText: /Your turn to make the connection/ })
    .waitFor();
  const first = state.myKey.indexOf("g");
  await guest.locator(`[data-card="${first}"]`).click();
  await guest.getByRole("button", { name: "Confirm this word" }).click();
  await guest.locator(`[data-card="${first}"].found`).waitFor();
  await host.locator(`[data-card="${first}"].found`).waitFor();
  assert(
    await guest.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await shot(guest, "guess-mobile");
  await axe(guest, "mobile guessing");
  await guest.getByRole("button", { name: "End my turn", exact: true }).click();
  await guest.getByLabel("Your clue", { exact: true }).waitFor();
  // Each browser sees only its own key. Use both authorised perspectives to solve.
  for (let t = 0; t < 6; t++) {
    const latest = [...responses[0], ...responses[1]]
      .filter((r) => r.room?.status === "playing")
      .map((r) => r.room)
      .sort((a, b) => b.version - a.version)[0];
    if (await host.locator(".results-hero").count()) break;
    const cluer = latest.clueBy,
      guesser = 1 - cluer;
    const cluePage = pages[cluer],
      guessPage = pages[guesser];
    await cluePage.getByLabel("Your clue", { exact: true }).waitFor();
    await cluePage.getByLabel("Your clue", { exact: true }).fill("harmony");
    await cluePage.getByLabel("Links", { exact: true }).fill("9");
    await cluePage.getByRole("button", { name: /Send my clue/ }).click();
    await guessPage
      .locator(".mission-state")
      .filter({ hasText: /Your turn to make the connection/ })
      .waitFor();
    const own = visibleRoom(cluer);
    assert(own);
    const indices = own.myKey.flatMap((v, i) =>
      v === "g" && !own.found.includes(i) ? [i] : [],
    );
    for (const index of indices) {
      await guessPage.locator(`[data-card="${index}"]`).click();
      await guessPage
        .getByRole("button", { name: "Confirm this word" })
        .click();
      await guessPage.waitForFunction(
        (index) =>
          document.querySelector(".results-hero") ||
          document
            .querySelector(`[data-card="${index}"]`)
            ?.classList.contains("found"),
        index,
      );
      if (await guessPage.locator(".results-hero").count()) break;
    }
    if (await guessPage.locator(".results-hero").count()) break;
    await guessPage
      .getByRole("button", { name: "End my turn", exact: true })
      .click();
    await pages[1 - cluer].getByLabel("Your clue", { exact: true }).waitFor();
    await host.waitForTimeout(1200);
  }
  await host
    .getByRole("heading", { name: "A connection worth keeping." })
    .waitFor();
  await guest
    .getByRole("heading", { name: "A connection worth keeping." })
    .waitFor();
  assert.equal(await host.locator("[data-review]").count(), 25);
  assert.equal(
    await guest.getByRole("button", { name: /Try a fresh board/ }).count(),
    0,
  );
  await host.locator('[data-review="0"] summary').click();
  await host.locator('[data-review="0"] .sense').first().waitFor();
  await shot(host, "results-review");
  await axe(host, "review");
  await host.getByRole("button", { name: /Try a fresh board/ }).click();
  await host
    .getByRole("heading", { name: "Meet your mission words." })
    .waitFor();
  await guest
    .getByRole("heading", { name: "Meet your mission words." })
    .waitFor();
  await host.getByRole("button", { name: /I’m ready to play/ }).click();
  await guest.getByRole("button", { name: /I’m ready to play/ }).click();
  await guest.locator('[data-card="0"]').waitFor();
  await host.locator('[data-card="0"]').waitFor();
  assert.equal(await host.locator(".found").count(), 0);
  await contexts[0].setOffline(true);
  await host
    .getByText("Reconnecting. Your mission is safely on hold here.", {
      exact: true,
    })
    .waitFor();
  assert.equal(await host.locator("[data-review]").count(), 0);
  await contexts[0].setOffline(false);
  await host.locator(".connection").waitFor({ state: "detached" });
  await guest.reload();
  await guest.locator('[data-card="0"]').waitFor();
  assert.equal(await guest.locator("[data-card]").count(), 25);
  await guest.setViewportSize({ width: 320, height: 740 });
  assert(
    await guest.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await axe(guest, "320px");
  await guest.setViewportSize({ width: 768, height: 1000 });
  await guest.evaluate(
    () => (document.documentElement.style.fontSize = "200%"),
  );
  assert(
    await guest.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS: branded agent hero and logo, pre-mission 25-word definitions, no pre-mission keys, both-player readiness and same board, independent private-key browsers, clue roles and rejection, shared guesses, full cooperative win, post-round definitions, replay, reconnection, 320px, enlarged text, automated accessibility. Room:",
    code,
  );
} catch (e) {
  console.error("FAIL:", e.message);
  await shot(host, "failure-host");
  await shot(guest, "failure-guest");
  process.exitCode = 1;
} finally {
  await browser.close();
}
