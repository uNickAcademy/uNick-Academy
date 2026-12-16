import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(
  process.env.SHOPPING_PGLITE_MODULE || "@electric-sql/pglite"
);
const db = new PGlite();
const call = async (command, input = {}, credential = "") =>
  (
    await db.query("select public.shopping_command($1,$2::jsonb,$3) as r", [
      command,
      JSON.stringify(input),
      credential,
    ])
  ).rows[0].r;
const full = async (code) =>
  (
    await db.query("select state from shopping_private.rooms where code=$1", [
      code,
    ])
  ).rows[0].state;
const resolve = async (code, token) => {
  await db.query(
    "update shopping_private.rooms set state=jsonb_set(state,'{resolveAt}',to_jsonb(1::bigint)) where code=$1",
    [code],
  );
  return (await call("get", { code }, token)).room;
};
try {
  await db.exec("create role anon;create role authenticated;");
  await db.exec(
    await readFile(new URL("./schema.sql", import.meta.url), "utf8"),
  );
  await db.exec(
    await readFile(new URL("./catalogue.sql", import.meta.url), "utf8"),
  );
  assert((await call("create", { name: "" })).error);
  assert((await call("get", { code: "ABCD" }, "bad")).error);
  for (let count = 2; count <= 6; count++) {
    const h = await call("create", { name: "Host" });
    assert(!h.error, JSON.stringify(h));
    const code = h.room.code,
      tokens = [h.token];
    assert((await call("start", { code }, h.token)).error);
    for (let i = 1; i < count; i++) {
      const j = await call("join", { code, name: "Player " + i });
      assert(!j.error);
      tokens.push(j.token);
    }
    if (count === 6)
      assert((await call("join", { code, name: "Seventh" })).error);
    assert((await call("join", { code, name: "Host" })).error);
    assert((await call("start", { code }, tokens[1])).error);
    let r = (await call("start", { code }, h.token)).room;
    assert.equal(r.deck.length, 48);
    assert(r.deck.every((id) => id === null));
    assert.equal(r.stock.length, 48);
    assert.equal(new Set(r.stock).size, 48);
    const targets = r.players.flatMap((p) => p.list);
    assert.equal(targets.length, 8 * count);
    assert.equal(new Set(targets).size, 8 * count);
    assert(targets.every((id) => r.stock.includes(id)));
    assert(
      r.players.every((p) => p.list.length === 8 && p.collected.length === 0),
    );
    let s = await full(code);
    const first = s.deck.indexOf(s.players[0].list[0]);
    assert(
      (
        await call(
          "flip",
          { code, round: 1, turnSerial: 0, index: first },
          tokens[1],
        )
      ).error,
    );
    assert(
      (
        await call(
          "flip",
          { code, round: 0, turnSerial: 0, index: first },
          h.token,
        )
      ).error,
    );
    assert(
      (
        await call(
          "flip",
          { code, round: 1, turnSerial: 0, index: 48 },
          h.token,
        )
      ).error,
    );
    const a = await call(
      "flip",
      { code, round: 1, turnSerial: 0, index: first },
      h.token,
    );
    assert(!a.error, JSON.stringify(a));
    r = a.room;
    assert.equal(r.players[0].collected.length, 1);
    assert.equal(r.revealed, first);
    assert.equal(r.deck[first], s.deck[first]);
    assert.equal(r.deck.filter(Boolean).length, 1);
    assert.equal(r.turn, 0);
    const again = await call(
      "flip",
      { code, round: 1, turnSerial: 0, index: first },
      h.token,
    );
    assert.equal(again.room.version, r.version);
    assert.equal(again.room.players[0].collected.length, 1);
    assert(
      (
        await call(
          "flip",
          { code, round: 1, turnSerial: 0, index: (first + 1) % 48 },
          h.token,
        )
      ).error,
    );
    r = await resolve(code, h.token);
    assert.equal(r.turn, 1);
    assert.equal(r.turnSerial, 1);
    assert.equal(r.revealed, null);
    assert(
      (
        await call(
          "flip",
          { code, round: 1, turnSerial: 0, index: first },
          h.token,
        )
      ).error,
    );
    s = await full(code);
    const miss = s.deck.findIndex(
      (id) =>
        !s.players[1].list.includes(id) &&
        !s.taken.includes(s.deck.indexOf(id)),
    );
    r = (
      await call(
        "flip",
        { code, round: 1, turnSerial: 1, index: miss },
        tokens[1],
      )
    ).room;
    assert.equal(r.players[1].collected.length, 0);
    assert.equal(r.lastMove.hit, false);
    r = await resolve(code, h.token);
    assert.equal(r.turn, 2 % count);
    for (let step = 0; step < 150 && r.status !== "finished"; step++) {
      s = await full(code);
      const actor = s.turn,
        p = s.players[actor];
      let index;
      if (actor === 0)
        index = s.deck.findIndex(
          (id, i) => p.list.includes(id) && !s.taken.includes(i),
        );
      else
        index = s.deck.findIndex(
          (id, i) => !p.list.includes(id) && !s.taken.includes(i),
        );
      const x = await call(
        "flip",
        { code, round: r.round, turnSerial: r.turnSerial, index },
        tokens[actor],
      );
      assert(!x.error, JSON.stringify(x));
      r = x.room;
      if (r.status !== "finished") r = await resolve(code, h.token);
    }
    assert.equal(r.status, "finished");
    assert.equal(r.winnerId, r.players[0].id);
    assert.equal(r.players[0].collected.length, 8);
    const oldStock = [...r.stock];
    assert((await call("replay", { code }, tokens[1])).error);
    r = (await call("replay", { code }, h.token)).room;
    assert.equal(r.round, 2);
    assert.equal(r.turn, 1);
    assert(r.stock.every((id) => !oldStock.includes(id)));
    assert(
      r.players.every((p) => p.collected.length === 0 && p.list.length === 8),
    );
    await db.exec("set role anon");
    assert(!(await call("get", { code }, h.token)).error);
    let denied = false;
    try {
      await db.exec("select * from shopping_private.rooms");
    } catch {
      denied = true;
    }
    assert(denied);
    await db.exec("reset role");
  }
  console.log(
    "PASS: 2–6 players, 48 unique masked cards, eight distinct non-overlapping targets each, all lists achievable, strict turns and replay tokens, hit/miss delay, repeats, full wins, fresh replay stock and starting player, host rights, private tables and anonymous RPC.",
  );
} catch (e) {
  console.error("FAIL:", e.message, e.where || "");
  process.exitCode = 1;
} finally {
  await db.close();
}
