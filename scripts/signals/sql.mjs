import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(
  process.env.SIGNALS_PGLITE_MODULE || "@electric-sql/pglite"
);
const db = new PGlite();
try {
  await db.exec("create role anon;create role authenticated;");
  await db.exec(
    await readFile(
      new URL(
        "../../supabase/migrations/20261215114634_signals_cooperative_word_game.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await db.exec(
    await readFile(
      new URL(
        "../../supabase/migrations/20261215145337_signals_vocabulary_preparation.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await db.exec(await readFile(new URL("./deck.sql", import.meta.url), "utf8"));
  for (const [a, b] of [
    ["spring", "springs"],
    ["glass", "glasses"],
    ["charge", "charging"],
    ["crossing", "cross"],
  ]) {
    assert(
      (
        await db.query(
          "select signals_private.forms($1) && signals_private.forms($2) as matches",
          [a, b],
        )
      ).rows[0].matches,
    );
  }
  const call = async (command, input = {}, credential = "") =>
    (
      await db.query(
        "select public.signals_command($1,$2::jsonb,$3) as result",
        [command, JSON.stringify(input), credential],
      )
    ).rows[0].result;
  const host = await call("create", { name: "Teacher", turnLimit: 9 });
  assert(!host.error, JSON.stringify(host));
  const code = host.room.code;
  assert((await call("start", { code }, host.token)).error);
  const guest = await call("join", { code, name: "Learner" });
  assert(!guest.error, JSON.stringify(guest));
  assert((await call("join", { code, name: "Third" })).error);
  assert((await call("get", { code }, "wrong")).error);
  assert((await call("start", { code }, guest.token)).error);
  let result = await call("start", { code, preflight: true }, host.token);
  assert(!result.error, JSON.stringify(result));
  let room = result.room;
  assert.equal(room.status, "briefing");
  assert.equal(room.myKey, null);
  assert(!("keys" in room));
  assert(!("reviewKeys" in room));
  assert(room.board.every((w) => w.senses?.length));
  const prepared = room.board.map((w) => w.id);
  assert.deepEqual(room.ready, [false, false]);
  const partnerPreparation = (await call("get", { code }, guest.token)).room;
  assert.equal(partnerPreparation.myKey, null);
  assert(!("reviewKeys" in partnerPreparation));
  assert.deepEqual(room.board, partnerPreparation.board);
  assert((await call("ready", { code, round: 0 }, host.token)).error);
  assert((await call("ready", { code, round: 1 }, "bad-token")).error);
  assert(
    (await call("guess", { code, round: 1, index: 0 }, guest.token)).error,
  );
  assert(
    (
      await call(
        "clue",
        { code, round: 1, word: "harmony", count: 2 },
        host.token,
      )
    ).error,
  );
  room = (await call("ready", { code, round: 1, actor: 1 }, host.token)).room;
  assert.equal(room.status, "briefing");
  assert.equal(room.myKey, null);
  assert.deepEqual(room.ready, [true, false]);
  const readyVersion = room.version;
  room = (await call("ready", { code, round: 1 }, host.token)).room;
  assert.equal(room.version, readyVersion);
  room = (await call("ready", { code, round: 1 }, guest.token)).room;
  assert.equal(room.status, "playing");
  assert.deepEqual(room.ready, [true, true]);
  assert.deepEqual(
    room.board.map((w) => w.id),
    prepared,
  );
  assert(room.board.every((w) => !w.senses));
  room = (await call("get", { code }, host.token)).room;
  assert.equal(
    (await call("ready", { code, round: 1 }, host.token)).room.version,
    room.version,
  );

  assert.equal(room.board.length, 25);
  assert.equal(new Set(room.board.map((w) => w.id)).size, 25);
  assert(!("keys" in room));
  assert(!("reviewKeys" in room));
  assert(room.board.every((w) => !w.senses));
  const full = async () =>
    (
      await db.query("select state from signals_private.rooms where code=$1", [
        code,
      ])
    ).rows[0].state;
  const credentials = [host.token, guest.token];
  let secret = await full();
  for (let side = 0; side < 2; side++) {
    const key = secret.keys[side];
    assert.equal(key.filter((v) => v === "g").length, 9);
    assert.equal(key.filter((v) => v === "d").length, 3);
    assert.equal(key.filter((v) => v === "n").length, 13);
  }
  assert.equal(
    secret.keys[0].filter((v, i) => v === "g" && secret.keys[1][i] === "g")
      .length,
    3,
  );
  assert.equal(
    secret.keys[0].filter((v, i) => v === "d" && secret.keys[1][i] === "d")
      .length,
    1,
  );
  assert.equal(
    secret.keys[0].filter((v, i) => v === "g" || secret.keys[1][i] === "g")
      .length,
    15,
  );
  const guestView = (await call("get", { code }, guest.token)).room;
  assert.deepEqual(guestView.myKey, secret.keys[1]);
  assert.deepEqual(room.myKey, secret.keys[0]);
  assert.notDeepEqual(room.myKey, guestView.myKey);
  assert(
    (
      await call(
        "clue",
        { code, round: 1, word: "signal", count: 2 },
        guest.token,
      )
    ).error,
  );
  assert(
    (
      await call(
        "clue",
        { code, round: 1, word: room.board[0].id, count: 2 },
        host.token,
      )
    ).error,
  );
  assert(
    (
      await call(
        "clue",
        { code, round: 1, word: "two words", count: 2 },
        host.token,
      )
    ).error,
  );
  assert(
    (await call("guess", { code, round: 1, index: 0 }, guest.token)).error,
  );
  assert(
    !(
      await call(
        "clue",
        { code, round: 1, word: "harmony", count: 2 },
        host.token,
      )
    ).error,
  );
  assert((await call("guess", { code, round: 1, index: 0 }, host.token)).error);
  assert((await call("end", { code, round: 1 }, guest.token)).error);
  const first = secret.keys[0].indexOf("g");
  room = (await call("guess", { code, round: 1, index: first }, guest.token))
    .room;
  assert.equal(room.found.length, 1);
  assert.equal(room.turnsLeft, 9);
  assert.equal(room.phase, "guess");
  room = (await call("guess", { code, round: 1, index: first }, guest.token))
    .room;
  assert.equal(room.found.length, 1);
  const neutral = secret.keys[0].indexOf("n");
  room = (await call("guess", { code, round: 1, index: neutral }, guest.token))
    .room;
  assert.equal(room.turnsLeft, 8);
  assert.equal(room.phase, "clue");
  assert.equal(room.clueBy, 1);
  assert(room.misses[0].includes(neutral));
  assert((await call("guess", { code, round: 0, index: 0 }, host.token)).error);
  // Solve using each clue-giver's own targets, switching roles through the real API.
  for (let turn = 0; turn < 20; turn++) {
    secret = await full();
    if (secret.status === "won") break;
    const cluer = secret.clueBy,
      guesser = 1 - cluer;
    if (secret.phase === "clue")
      assert(
        !(
          await call(
            "clue",
            { code, round: 1, word: "harmony", count: 9 },
            credentials[cluer],
          )
        ).error,
      );
    for (let i = 0; i < 25; i++)
      if (secret.keys[cluer][i] === "g" && !secret.found.includes(i)) {
        const move = await call(
          "guess",
          { code, round: 1, index: i },
          credentials[guesser],
        );
        assert(!move.error, JSON.stringify(move));
        room = move.room;
        if (room.status === "won") break;
      }
    if (room.status === "won") break;
    const ended = await call("end", { code, round: 1 }, credentials[guesser]);
    assert(!ended.error, JSON.stringify(ended));
    room = ended.room;
  }
  assert.equal(room.status, "won");
  assert.equal(room.found.length, 15);
  assert(room.board.every((w) => w.senses?.length));
  assert.equal(room.reviewKeys.length, 2);
  const oldIds = room.board.map((w) => w.id);
  assert((await call("replay", { code }, guest.token)).error);
  room = (await call("replay", { code, preflight: true }, host.token)).room;
  assert.equal(room.status, "briefing");
  assert.deepEqual(room.ready, [false, false]);
  assert.equal(room.myKey, null);
  const nextPrepared = room.board.map((w) => w.id);
  const readied = await Promise.all([
    call("ready", { code, round: 2 }, guest.token),
    call("ready", { code, round: 2 }, host.token),
  ]);
  assert(readied.every((r) => !r.error));
  room = (await call("get", { code }, host.token)).room;
  assert.equal(room.status, "playing");
  assert.deepEqual(
    room.board.map((w) => w.id),
    nextPrepared,
  );
  assert.equal(room.round, 2);
  assert.equal(room.clueBy, 1);
  assert(room.board.every((w) => !oldIds.includes(w.id)));
  // Danger ends the mission immediately. Finished keys and review are deliberately visible.
  secret = await full();
  await call(
    "clue",
    { code, round: 2, word: "harmony", count: 0 },
    guest.token,
  );
  const danger = secret.keys[1].indexOf("d");
  room = (await call("guess", { code, round: 2, index: danger }, host.token))
    .room;
  assert.equal(room.status, "lost");
  assert.equal(room.outcome, "danger");
  room = (await call("replay", { code }, host.token)).room;
  secret = await full();
  await db.query(
    "update signals_private.rooms set state=state||'{\"turnsLeft\":1}'::jsonb where code=$1",
    [code],
  );
  await call("clue", { code, round: 3, word: "harmony", count: 1 }, host.token);
  room = (
    await call(
      "guess",
      { code, round: 3, index: secret.keys[0].indexOf("n") },
      guest.token,
    )
  ).room;
  assert.equal(room.phase, "sudden");
  assert.equal(room.turnsLeft, 0);
  room = (
    await call(
      "guess",
      { code, round: 3, index: secret.keys[1].indexOf("n") },
      host.token,
    )
  ).room;
  assert.equal(room.status, "lost");
  assert.equal(room.outcome, "final-miss");
  await db.exec("set role anon");
  assert(!(await call("get", { code }, host.token)).error);
  let denied = false;
  try {
    await db.exec("select * from signals_private.rooms");
  } catch {
    denied = true;
  }
  assert(denied);
  await db.exec("reset role");
  console.log(
    "PASS: original migration plus upgrade; shared pre-mission definitions; both-player readiness; no key leaks before readiness; same 25 words retained; idempotent and concurrent ready; replay preparation reset; legacy flow compatibility; private independent keys; valid 9/3/13 distribution and 15 targets; 25 balanced unique words; role/host/credential checks; clue validation; green/neutral/danger; turn tokens; repeats; complete win; post-round meanings; replay; final chance; table isolation.",
  );
} catch (error) {
  console.error("FAIL:", error.message, error.where || "");
  process.exitCode = 1;
} finally {
  await db.close();
}
