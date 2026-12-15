import { test } from "node:test";
import assert from "node:assert/strict";
import {
  startRound,
  flip,
  settle,
  publicRoom,
  localContinuation,
} from "../../public/games/engine.mjs";
const topic = { cards: [{ id: "a" }, { id: "b" }, { id: "c" }] };
const make = () =>
  startRound(
    {
      players: [
        { id: "one", score: 0 },
        { id: "two", score: 0 },
      ],
      topicId: "example",
    },
    topic,
    100,
  );
test("all pictures twice, scores reset, public view hides unknown faces", () => {
  const r = make();
  assert.equal(r.deck.length, 6);
  for (const { id } of topic.cards)
    assert.equal(r.deck.filter((v) => v === id).length, 2);
  assert(publicRoom(r).deck.every((v) => v === null));
  assert.equal(r.turn, 0);
});
test("mismatch waits, settles without a host, then changes turn", () => {
  const r = make();
  const b = r.deck.findIndex((v) => v !== r.deck[0]);
  flip(r, "one", 0, 200);
  flip(r, "one", b, 300);
  assert.equal(r.turn, 0);
  assert(!settle(r, 1399));
  assert(settle(r, 1400));
  assert.equal(r.turn, 1);
  assert.equal(r.revealed.length, 0);
  assert.throws(() => flip(r, "one", 0, 1500), /Wait/);
});
test("matching continues same turn; one point per pair; finish and replay", () => {
  const r = make();
  for (const { id } of topic.cards) {
    const p = r.deck.flatMap((v, i) => (v === id ? [i] : []));
    flip(r, "one", p[0], 200);
    flip(r, "one", p[0], 201);
    flip(r, "one", p[1], 202);
    assert.equal(r.turn, 0);
  }
  assert.equal(r.players[0].score, 3);
  assert.equal(r.status, "finished");
  startRound(r, topic, 400);
  assert.equal(r.players[0].score, 0);
  assert.equal(r.round, 2);
});
test("offline continuation preserves known cards and scores, fills every missing pair", () => {
  const r = make();
  flip(r, "one", 0, 200);
  const snapshot = publicRoom(r);
  const local = localContinuation(snapshot, topic);
  assert.equal(local.deck[0], r.deck[0]);
  for (const { id } of topic.cards)
    assert.equal(local.deck.filter((v) => v === id).length, 2);
  assert.equal(local.players[0].score, 0);
  assert.equal(local.code, "LOCAL");
});
