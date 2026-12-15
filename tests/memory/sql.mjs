import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(
  process.env.MEMORY_PGLITE_MODULE || "@electric-sql/pglite"
);
const db = new PGlite();
await db.exec("create role anon;create role authenticated;");
try {
  await db.exec(
    await readFile(new URL("../../supabase/migrations/20261215093454_memory_transactional_rooms_v2.sql", import.meta.url), "utf8"),
  );
  await db.exec(await readFile(new URL("../../supabase/seeds/memory-food-topics.sql", import.meta.url), "utf8"));
  const call = async (command, input = {}, credential = "") =>
    (
      await db.query(
        "select public.memory_command($1,$2::jsonb,$3) as result",
        [command, JSON.stringify(input), credential],
      )
    ).rows[0].result;
  const host = await call("create", { topicId: "family", name: "Teacher" });
  assert(!host.error, JSON.stringify(host));
  const code = host.room.code;
  assert.match(code, /^[A-HJ-NP-Z2-9]{4}$/);
  const alice = await call("join", { code, name: "Alice" });
  const bob = await call("join", { code, name: "Bob" });
  assert.equal(bob.room.players.length, 3);
  assert.equal(new Set(bob.room.players.map((p) => p.id)).size, 3);
  assert((await call("get", { code }, "wrong")).error);
  assert((await call("join", { code, name: "alice" })).error);
  assert((await call("create", { topicId: "numbers", name: "N" })).error);
  assert((await call("create", { topicId: "family", name: " " })).error);
  assert((await call("start", { code }, alice.token)).error);
  let state = (await call("start", { code }, host.token)).room;
  assert.equal(state.deck.length, 16);
  assert(state.deck.every((c) => c === null));
  assert((await call("join", { code, name: "Late" })).error);
  assert((await call("flip", { code, round: 1, index: 0 }, alice.token)).error);
  const privateState = async () =>
    (
      await db.query("select state from memory_private.rooms where code=$1", [
        code,
      ])
    ).rows[0].state;
  let full = await privateState();
  const counts = {};
  full.deck.forEach((id) => (counts[id] = (counts[id] || 0) + 1));
  assert.equal(Object.keys(counts).length, 8);
  assert(Object.values(counts).every((n) => n === 2));
  const a = 0,
    b = full.deck.findIndex((id) => id !== full.deck[a]);
  state = (await call("flip", { code, round: 1, index: a }, host.token)).room;
  assert.equal(state.revealed.length, 1);
  assert.equal(state.deck.filter(Boolean).length, 1);
  state = (await call("flip", { code, round: 1, index: a }, host.token)).room;
  assert.equal(state.revealed.length, 1);
  state = (await call("flip", { code, round: 1, index: b }, host.token)).room;
  assert.equal(state.revealed.length, 2);
  assert(state.hideAt);
  assert.equal(state.turn, 0);
  assert((await call("flip", { code, round: 1, index: 3 }, host.token)).error);
  await db.query(
    "update memory_private.rooms set state=jsonb_set(state,'{hideAt}',to_jsonb(1::bigint)) where code=$1",
    [code],
  );
  state = (await call("get", { code }, bob.token)).room;
  assert.equal(state.turn, 1);
  assert.equal(state.revealed.length, 0);
  assert(state.deck.every((c) => c === null));
  full = await privateState();
  const pair = [
    0,
    full.deck.findIndex((id, i) => i !== 0 && id === full.deck[0]),
  ];
  await call("flip", { code, round: 1, index: pair[0] }, alice.token);
  state = (await call("flip", { code, round: 1, index: pair[1] }, alice.token))
    .room;
  assert.equal(state.players[1].score, 1);
  assert.equal(state.turn, 1);
  assert.equal(state.matched.length, 2);
  assert(
    (await call("flip", { code, round: 1, index: null }, alice.token)).error,
  );
  assert(
    (await call("flip", { code, round: 1, index: 0.1 }, alice.token)).error,
  );
  assert(
    (await call("flip", { code, round: 1, index: 900 }, alice.token)).error,
  );
  for (const id of Object.keys(counts)) {
    full = await privateState();
    const indices = full.deck.flatMap((v, i) =>
      v === id && !full.matched.includes(i) ? [i] : [],
    );
    if (!indices.length) continue;
    const repeated = await Promise.all([
      call("flip", { code, round: 1, index: indices[0] }, alice.token),
      call("flip", { code, round: 1, index: indices[0] }, alice.token),
    ]);
    assert(repeated.every((r) => !r.error));
    state = (
      await call("flip", { code, round: 1, index: indices[1] }, alice.token)
    ).room;
  }
  assert.equal(state.status, "finished");
  assert.equal(state.matched.length, 16);
  assert.equal(
    state.players.reduce((sum, p) => sum + p.score, 0),
    8,
  );
  assert((await call("replay", { code }, bob.token)).error);
  state = (await call("replay", { code }, host.token)).room;
  assert.equal(state.round, 2);
  assert.equal(state.turn, 0);
  assert(state.players.every((p) => p.score === 0));
  assert.equal(state.players.length, 3);
  assert(state.deck.every((v) => v === null));
  assert((await call("flip", { code, round: 1, index: 0 }, host.token)).error);
  for (const item of JSON.parse(
    await readFile(new URL("../../public/games/topics.json", import.meta.url), "utf8"),
  )) {
    const created = await call("create", {
      topicId: item.id,
      name: "Topic test",
    });
    const game = await call(
      "start",
      { code: created.room.code },
      created.token,
    );
    assert.equal(game.room.deck.length, item.cards.length * 2, item.id);
  }
  await db.exec("set role anon");
  assert(!(await call("get", { code }, host.token)).error);
  let denied = false;
  try {
    await db.exec("select * from memory_private.rooms");
  } catch {
    denied = true;
  }
  assert(denied);
  await db.exec("reset role");
  const modes = (
    await db.query(
      "select relrowsecurity from pg_class where oid='memory_private.rooms'::regclass",
    )
  ).rows;
  assert(modes[0].relrowsecurity);
  console.log(
    "PASS: PostgreSQL API, all catalogue topic sizes, exactly two of every picture, credentials, joins, host controls, mismatch delay, turn order, repeat clicks, concurrent duplicates, scores, finish, replay, stale rounds, invalid inputs, anonymous RPC and table isolation.",
  );
} catch (e) {
  console.error("FAIL:", e.message, e.where || "");
  process.exitCode = 1;
} finally {
  await db.close();
}
