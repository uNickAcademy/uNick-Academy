/** Local play mirrors the server's one-card turns. No online state is written here. */
export const BOARD_SIZE = 48,
  LIST_SIZE = 8,
  MAX_PLAYERS = 6,
  REVEAL_MS = 1300;
export const shuffle = (values, random = Math.random) => {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export function startRound(room, catalogue, now = Date.now()) {
  if (room.players.length < 2 || room.players.length > MAX_PLAYERS)
    throw Error("Gather 2 to 6 players before starting.");
  const prior = new Set(room.stock || room.deck || []),
    fresh = catalogue.map((x) => x.id).filter((id) => !prior.has(id));
  const pool = fresh.length >= BOARD_SIZE ? fresh : catalogue.map((x) => x.id);
  const picked = shuffle(pool).slice(0, BOARD_SIZE);
  if (picked.length !== BOARD_SIZE)
    throw Error("Connect once to fill the shop shelves.");
  room.players = room.players.map((p, i) => ({
    ...p,
    style: i,
    list: picked.slice(i * LIST_SIZE, (i + 1) * LIST_SIZE),
    collected: [],
  }));
  Object.assign(room, {
    deck: shuffle(picked),
    stock: [...picked].sort(),
    taken: [],
    revealed: null,
    resolveAt: null,
    lastMove: null,
    winnerId: null,
    status: "playing",
    turn: (room.round || 0) % room.players.length,
    turnSerial: 0,
    round: (room.round || 0) + 1,
    version: (room.version || 0) + 1,
    serverNow: now,
  });
  return room;
}
export function settle(room, now = Date.now()) {
  if (
    room.status === "playing" &&
    room.resolveAt !== null &&
    room.resolveAt <= now
  ) {
    room.revealed = null;
    room.resolveAt = null;
    room.turn = (room.turn + 1) % room.players.length;
    room.turnSerial++;
    room.version++;
    return true;
  }
  return false;
}
export function flip(
  room,
  actor,
  index,
  { round = room.round, turnSerial = room.turnSerial } = {},
  now = Date.now(),
) {
  settle(room, now);
  if (room.status !== "playing")
    throw Error("This shopping round has finished.");
  if (round !== room.round || turnSerial !== room.turnSerial)
    throw Error("The next turn has started. Take another look.");
  if (room.players[room.turn].id !== actor)
    throw Error("Wait for your turn. Your basket will have its moment.");
  if (!Number.isInteger(index) || index < 0 || index >= BOARD_SIZE)
    throw Error("Choose a card from the shop.");
  if (room.resolveAt !== null) {
    if (room.revealed === index) return false;
    throw Error("Take a moment to look at this item.");
  }
  if (room.taken.includes(index)) return false;
  const id = room.deck[index],
    p = room.players[room.turn],
    hit = p.list.includes(id);
  room.revealed = index;
  room.lastMove = { index, id, by: room.turn, hit };
  if (hit) {
    p.collected.push(id);
    room.taken.push(index);
  }
  if (p.collected.length === LIST_SIZE) {
    room.status = "finished";
    room.winnerId = p.id;
    room.resolveAt = null;
  } else room.resolveAt = now + REVEAL_MS;
  room.version++;
  room.serverNow = now;
  return true;
}
export function localContinuation(snapshot, seen = {}) {
  const room = structuredClone(snapshot),
    known = new Map();
  room.deck.forEach((id, index) => {
    if (id) known.set(index, id);
  });
  for (const [index, id] of Object.entries(seen))
    if (room.stock.includes(id)) known.set(Number(index), id);
  const missing = shuffle(
    room.stock.filter((id) => ![...known.values()].includes(id)),
  );
  let cursor = 0;
  room.deck = Array.from(
    { length: BOARD_SIZE },
    (_, index) => known.get(index) || missing[cursor++],
  );
  if (new Set(room.deck).size !== BOARD_SIZE)
    throw Error("Reconnect to your shop before continuing.");
  if (room.resolveAt !== null)
    room.resolveAt =
      Date.now() + Math.max(0, room.resolveAt - (room.serverNow || Date.now()));
  room.code = "LOCAL";
  room.version++;
  return room;
}
