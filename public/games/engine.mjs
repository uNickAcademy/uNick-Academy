/** Shared turn rules. The server owns online state; the browser owns local games. */
export const REVEAL_MS = 1100;
export const MAX_PLAYERS = 12;
export function shuffled(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function startRound(room, topic, now = Date.now()) {
  room.deck = shuffled(topic.cards.flatMap((card) => [card.id, card.id]));
  room.matched = [];
  room.revealed = [];
  room.hideAt = null;
  room.turn = 0;
  room.status = "playing";
  room.round = (room.round || 0) + 1;
  room.players.forEach((player) => {
    player.score = 0;
  });
  room.updatedAt = now;
  return room;
}
export function settle(room, now = Date.now()) {
  if (room.hideAt && now >= room.hideAt) {
    room.revealed = [];
    room.hideAt = null;
    room.turn = (room.turn + 1) % room.players.length;
    room.updatedAt = now;
    return true;
  }
  return false;
}
export function flip(room, playerId, index, now = Date.now()) {
  settle(room, now);
  if (room.status !== "playing")
    throw new Error("This round is not playing yet.");
  if (room.players[room.turn]?.id !== playerId)
    throw new Error("Wait for your turn. You’ll be up soon!");
  if (room.hideAt) throw new Error("Take a moment to look at both pictures.");
  if (!Number.isInteger(index) || index < 0 || index >= room.deck.length)
    throw new Error("Choose a card on the board.");
  if (room.matched.includes(index) || room.revealed.includes(index))
    return false;
  room.revealed.push(index);
  room.updatedAt = now;
  if (room.revealed.length === 2) {
    const [a, b] = room.revealed;
    if (room.deck[a] === room.deck[b]) {
      room.matched.push(a, b);
      room.revealed = [];
      room.players[room.turn].score++;
      if (room.matched.length === room.deck.length) room.status = "finished";
    } else room.hideAt = now + REVEAL_MS;
  }
  return true;
}
export function publicRoom(room) {
  const visible = new Set([...room.matched, ...room.revealed]);
  return {
    code: room.code,
    topicId: room.topicId,
    status: room.status,
    round: room.round || 0,
    hostId: room.hostId,
    players: room.players.map(({ id, name, score }) => ({ id, name, score })),
    turn: room.turn || 0,
    matched: [...room.matched],
    revealed: [...room.revealed],
    hideAt: room.hideAt,
    updatedAt: room.updatedAt,
    deck: room.deck.map((id, index) => (visible.has(index) ? id : null)),
  };
}
/** An offline continuation is a separate game; never merge it back into an online room. */
export function localContinuation(snapshot, topic) {
  const room = structuredClone(snapshot);
  const remaining = topic.cards.flatMap((card) => [card.id, card.id]);
  for (const id of room.deck.filter(Boolean)) {
    const index = remaining.indexOf(id);
    if (index >= 0) remaining.splice(index, 1);
  }
  const hidden = shuffled(remaining);
  room.deck = room.deck.map((id) => id || hidden.pop());
  room.code = "LOCAL";
  return room;
}
