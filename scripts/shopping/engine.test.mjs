import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  startRound,
  flip,
  settle,
  localContinuation,
} from "../../public/games/shopping/engine.mjs";
const items = JSON.parse(
  await readFile(
    new URL("../../public/games/shopping/catalogue.json", import.meta.url),
  ),
);
for (let n = 2; n <= 6; n++)
  test(
    n + " local shoppers receive achievable distinct lists and one-card turns",
    () => {
      const s = startRound(
        {
          players: Array.from({ length: n }, (_, i) => ({
            id: String(i),
            name: "P" + i,
          })),
          round: 0,
          version: 0,
        },
        items,
        0,
      );
      assert.equal(new Set(s.deck).size, 48);
      assert.equal(new Set(s.players.flatMap((p) => p.list)).size, n * 8);
      const index = s.deck.indexOf(s.players[0].list[0]);
      assert.throws(() => flip(s, "1", index, {}, 0));
      flip(s, "0", index, {}, 0);
      assert.equal(s.players[0].collected.length, 1);
      assert.equal(s.turn, 0);
      assert.equal(flip(s, "0", index, {}, 1), false);
      assert.throws(() => flip(s, "0", (index + 1) % 48, {}, 2));
      settle(s, 1301);
      assert.equal(s.turn, 1);
      assert.throws(() =>
        flip(s, "0", index, { round: 1, turnSerial: 0 }, 1400),
      );
      const actual = [...s.deck];
      const snapshot = structuredClone(s);
      snapshot.deck = snapshot.deck.map((id, i) =>
        snapshot.taken.includes(i) ? id : null,
      );
      snapshot.serverNow = 1301;
      const seen = { [3]: actual[3] };
      const offline = localContinuation(snapshot, seen);
      assert.equal(new Set(offline.deck).size, 48);
      assert.equal(offline.deck[3], actual[3]);
      assert.equal(offline.deck[index], actual[index]);
      assert.deepEqual([...offline.stock].sort(), [...actual].sort());
      assert.deepEqual(offline.players, s.players);
      const before = [...s.stock];
      startRound(s, items);
      assert(s.stock.every((id) => !before.includes(id)));
      assert.equal(s.turn, 1);
    },
  );
