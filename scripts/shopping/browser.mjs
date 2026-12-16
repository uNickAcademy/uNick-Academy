import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const { chromium } = await import(
  process.env.SHOPPING_PLAYWRIGHT_MODULE || "playwright"
);
const AxeBuilder = (
  await import(process.env.SHOPPING_AXE_MODULE || "@axe-core/playwright")
).default;
const base =
  process.env.SHOPPING_BASE_URL || "http://127.0.0.1:8790/games/shopping/";
const output = new URL("../../docs/shopping/review/", import.meta.url);
await mkdir(output, { recursive: true });
const b = await chromium.launch();
const contexts = await Promise.all(
  Array.from({ length: 6 }, (_, i) =>
    b.newContext({
      viewport:
        i === 1 ? { width: 390, height: 844 } : { width: 1440, height: 1100 },
      isMobile: i === 1,
      hasTouch: i === 1,
    }),
  ),
);
const pages = await Promise.all(contexts.map((c) => c.newPage()));
const responses = [];
const errors = [];
for (const p of pages) {
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", async (r) => {
    if (
      r.url().includes("/api/command") ||
      r.url().includes("/rpc/shopping_command")
    )
      try {
        const x = await r.json();
        if (x.room) responses.push(x.room);
      } catch {}
  });
}
let code;
const latest = () =>
  responses
    .filter((r) => r.code === code)
    .sort((a, b) => a.version - b.version)
    .at(-1);
const shot = async (p, name) =>
  p.screenshot({
    path: fileURLToPath(new URL(name + ".png", output)),
    fullPage: true,
  });
const axe = async (p, label) => {
  const a = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.equal(
    a.violations.length,
    0,
    label +
      JSON.stringify(
        a.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
      ),
  );
};
const wait = async (fn, ms = 12000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (fn()) return;
    await pages[0].waitForTimeout(100);
  }
  throw Error("Timed out waiting for shared state");
};
try {
  const host = pages[0];
  await host.goto(base);
  await host.getByRole("button", { name: /Create a game/ }).waitFor();
  await host.waitForFunction(() =>
    [...document.images].every((i) => i.complete && i.naturalWidth > 0),
  );
  assert.equal(await host.locator(".academy-home").getAttribute("href"), "/");
  await shot(host, "home");
  await axe(host, "home");
  await host.setViewportSize({ width: 320, height: 800 });
  assert(
    await host.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await host.setViewportSize({ width: 1440, height: 1100 });
  await host.getByRole("button", { name: /How to play/ }).click();
  await axe(host, "rules");
  await host.getByRole("button", { name: "Ready to shop" }).click();
  await host.getByRole("button", { name: /Create a game/ }).click();
  await host.getByLabel("Your name", { exact: true }).fill("Alex");
  await host.getByRole("button", { name: /Create my shop/ }).click();
  await host.locator(".invite-code").waitFor();
  code = (await host.locator(".invite-code").innerText()).trim();
  for (let i = 1; i < 6; i++) {
    await pages[i].goto(base + "?room=" + code);
    await pages[i]
      .getByLabel("Your name", { exact: true })
      .fill(["Alex", "Sam", "Milly", "Ben", "Jamie", "Charlie"][i]);
    await pages[i].getByRole("button", { name: /Join the game/ }).click();
    await pages[i].locator(".lobby-players").waitFor();
  }
  await host.locator(".count").filter({ hasText: "6/6" }).waitFor();
  await shot(host, "six-shoppers");
  await axe(host, "lobby");
  await host.getByRole("button", { name: /Everyone ready/ }).click();
  await Promise.all(pages.map((p) => p.locator('[data-card="0"]').waitFor()));
  let s = latest();
  assert.equal(s.players.length, 6);
  assert.equal(new Set(s.players.flatMap((p) => p.list)).size, 48);
  assert(s.deck.every((x) => x === null));
  for (const p of pages)
    assert.equal(await p.locator("[data-card]").count(), 48);
  await shot(host, "board-desktop");
  await axe(host, "board");
  await axe(pages[1], "board mobile");
  assert(
    await pages[1].evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await shot(pages[1], "board-mobile");
  const before = s.version;
  await pages[1].locator('[data-card="0"]').click();
  await pages[1]
    .getByRole("status")
    .filter({ hasText: /Wait for your turn/ })
    .waitFor();
  assert.equal(latest().version, before);
  const seen = new Map();
  let moves = 0;
  while (latest().status === "playing" && moves < 110) {
    s = latest();
    if (s.resolveAt !== null) {
      await wait(
        () => latest().resolveAt === null || latest().status === "finished",
      );
      continue;
    }
    for (const x of responses.filter(
      (r) => r.code === code && r.round === s.round,
    ))
      if (x.lastMove) seen.set(x.lastMove.index, x.lastMove.id);
    const actor = s.turn,
      p = s.players[actor];
    let index = [...seen].find(
      ([i, id]) => p.list.includes(id) && !s.taken.includes(i),
    )?.[0];
    if (index === undefined)
      index = Array.from({ length: 48 }, (_, i) => i).find(
        (i) => !seen.has(i) && !s.taken.includes(i),
      );
    assert(index !== undefined, "A shopper has no available move");
    await pages[actor].waitForFunction(() =>
      document.querySelector(".turn-title")?.textContent.endsWith("your turn!"),
    );
    const version = s.version;
    await pages[actor].locator(`[data-card="${index}"]`).click();
    await wait(() => latest().version > version);
    const after = latest();
    assert(after.lastMove);
    seen.set(after.lastMove.index, after.lastMove.id);
    moves++;
    if (moves % 12 === 0)
      console.log(
        "Shopping round progress:",
        moves,
        "turns; best basket",
        Math.max(...after.players.map((p) => p.collected.length)) + "/8",
      );
  }
  assert.equal(latest().status, "finished");
  assert.equal(
    latest().players.find((p) => p.id === latest().winnerId).collected.length,
    8,
  );
  await Promise.all(pages.map((p) => p.locator(".results-hero").waitFor()));
  await shot(host, "results");
  await axe(host, "results");
  assert.equal(
    await pages[1].getByRole("button", { name: /Play again/ }).count(),
    0,
  );
  const oldStock = [...latest().stock];
  await host.getByRole("button", { name: /Play again/ }).click();
  await Promise.all(pages.map((p) => p.locator('[data-card="0"]').waitFor()));
  await wait(() => latest().round === 2);
  assert(latest().stock.every((id) => !oldStock.includes(id)));
  assert(latest().players.every((p) => p.collected.length === 0));
  // The public 48-item stock set lets a disconnected browser reconstruct a fair local continuation without exposing online positions.
  await contexts[0].setOffline(true);
  await host.locator(".connection").waitFor();
  await host
    .getByRole("button", { name: "Play on this device", exact: true })
    .click();
  await host.locator(".local-note").waitFor();
  await host.locator('[data-card="0"]').click();
  await host.locator('[data-card="0"].face-up').waitFor();
  await host.waitForTimeout(1500);
  const local = await host.evaluate(
    () => JSON.parse(localStorage.getItem("unick-shopping-v1:local")).room,
  );
  assert.equal(local.turnSerial, 1);
  assert.equal(new URL(host.url()).search, "");
  await host.reload();
  await host.locator('[data-card="0"]').waitFor();
  await host.locator(".local-note").waitFor();
  assert.equal(
    await host.evaluate(
      () =>
        JSON.parse(localStorage.getItem("unick-shopping-v1:local")).room
          .turnSerial,
    ),
    1,
  );
  assert.equal(latest().turnSerial, 0);
  await host.setViewportSize({ width: 320, height: 800 });
  assert(
    await host.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await host.getByRole("button", { name: "My list" }).click();
  await host.getByRole("dialog").waitFor();
  await axe(host, "offline list dialog");
  await shot(host, "offline-list");
  await host.getByRole("button", { name: "Close dialog" }).click();
  await host.setViewportSize({ width: 768, height: 1000 });
  await host.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  assert(
    await host.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS: six independent browsers, distinct eight-item lists, 48 hidden cards, complete memory-only play to an eight-item winner, turn blocking and sync, host replay with fresh stock, offline continuation and refresh, main navigation, mobile/enlarged layouts and automated accessibility. Room:",
    code,
    "turns:",
    moves,
  );
} catch (e) {
  console.error("FAIL:", e.message);
  await shot(pages[0], "failure-host");
  await shot(pages[1], "failure-mobile");
  process.exitCode = 1;
} finally {
  await b.close();
}
