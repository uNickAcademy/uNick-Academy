import { themes, basketArt } from "./art.mjs";
export const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const button = (action, label, secondary = false) =>
  `<button class="button ${secondary ? "secondary" : ""}" data-action="${action}">${label}</button>`;
const mascot = "/games/assets/unickorn.png";
export function shoppingList(player, items, { preview = false } = {}) {
  return `<section class="shopping-list theme-${player.style} ${themes[player.style]}" aria-label="${esc(player.name)}’s shopping list"><div class="list-sheet"><div class="list-binding" aria-hidden="true">${"<i></i>".repeat(7)}</div><header class="list-heading"><span>Shopping List</span><h3>${esc(player.name)}’s little finds</h3><p>${player.collected.length} / 8 in the ${player.style % 2 === 0 ? "trolley" : "basket"}</p></header><ul class="list-rows">${player.list
    .map((id) => {
      const x = items.get(id),
        found = player.collected.includes(id);
      return `<li class="${found ? "found" : ""}"><span class="list-check" aria-hidden="true">${found ? "✓" : ""}</span><span class="list-word">${esc(x.name)}${found ? '<span class="sr-only">, collected</span>' : ""}</span><img src="${x.src}" alt="" width="50" height="50"></li>`;
    })
    .join(
      "",
    )}</ul><div class="list-stamp" aria-hidden="true">a little list. a lovely adventure.</div></div></section>`;
}
export function home(items, last) {
  const samples = ["food-029", "food-005"];
  const demo = [...items.values()].filter((x) =>
    [
      "apple",
      "cheese",
      "teddy bear",
      "socks",
      "pencil",
      "bread",
      "umbrella",
      "mug",
    ].includes(x.name),
  );
  const shopper = {
    name: "Alex",
    style: 0,
    list: demo.map((x) => x.id).slice(0, 8),
    collected: demo.slice(0, 3).map((x) => x.id),
  };
  return `<section class="hero"><div class="hero-copy"><p class="eyebrow">A little list. A lovely adventure.</p><h1>Ready, steady…<br><em>let’s shop.</em></h1><p class="lead">Eight little finds. A basket to fill.<br>Look closely, remember where, and bring your shopping list to life.</p><div class="hero-tags"><span>2–6 players</span><span>48 picture cards</span><span>8 finds each</span></div><div class="actions">${button("create", "Create a game ↗")}${button("join", "Join a game", true)}</div><button class="quiet" data-action="local-setup">Play together on one device →</button>${last ? '<button class="quiet" data-action="resume">Return to your shop →</button>' : ""}<p class="home-note">Use a room link to play from different places.</p></div><div class="hero-scene"><div class="market-disc"></div><img class="shopper-mascot" src="./assets/unickorn-shopping-768.webp" srcset="./assets/unickorn-shopping-480.webp 480w, ./assets/unickorn-shopping-768.webp 768w" sizes="(max-width:600px) 85vw, 430px" alt="uNickorn carrying a shopping basket and a list" width="768" height="1152" fetchpriority="high"><div class="hero-note" aria-hidden="true"><span>My little list</span>${demo
    .slice(0, 3)
    .map(
      (x) =>
        `<div>✓ <img src="${x.src}" alt="" width="38" height="38"><b>${esc(x.name)}</b></div>`,
    )
    .join(
      "",
    )}</div></div></section><section class="how-strip" aria-label="How to play"><div><b>1</b><h3>Your very own list</h3><p>Eight items to find. Everyone has different shopping.</p></div><div><b>2</b><h3>One card. One turn.</h3><p>Turn a picture over. Is it on your list? Into your basket it goes.</p></div><div><b>3</b><h3>Remember your little finds</h3><p>Not yours? Show everyone, turn it back, and pass the turn.</p></div></section><section class="collection-preview"><div><p class="eyebrow">Made for little discoveries</p><h2>A list with personality.<br>A basket full of possibilities.</h2><p>Six lovely list styles, matching baskets and trolleys, and ${items.size} different things from your uNick flashcards.</p><button class="quiet" data-action="rules">How to play →</button></div><div class="preview-art" aria-hidden="true">${basketArt(shopper, items)}</div></section>`;
}
export function nameForm(mode, code = "") {
  return `<button class="quiet" data-action="home">← Game home</button><section class="form-panel"><p class="eyebrow">${mode === "create" ? "Open your little shop" : "There’s a basket for you"}</p><h1>${mode === "create" ? "Who’s coming shopping?" : "Join the shopping trip."}</h1><p>A first name or nickname is all you need.</p><form id="name-form" data-mode="${mode}">${mode === "join" ? `<label class="field">Room code<input name="code" class="code-input" placeholder="AB2C" required minlength="4" maxlength="4" value="${esc(code)}" autocomplete="off" autocapitalize="characters" pattern="[A-Za-z2-9]{4}"></label>` : ""}<label class="field">Your name<input name="name" placeholder="First name or nickname" required maxlength="24" autocomplete="nickname"></label><p class="error" id="form-error" role="alert"></p><button class="button full">${mode === "create" ? "Create my shop →" : "Join the game →"}</button></form></section>`;
}
export function localSetup(players = []) {
  return `<button class="quiet" data-action="home">← Game home</button><section class="form-panel"><p class="eyebrow">Together round one screen</p><h1>Gather your shoppers.</h1><p>Add 2 to 6 players, then pass the device from turn to turn.</p><ul class="setup-players">${players.map((p, i) => `<li class="theme-${i}"><span class="avatar">${esc(p.name[0].toUpperCase())}</span><strong>${esc(p.name)}</strong><button class="quiet" data-remove="${i}" aria-label="Remove ${esc(p.name)}">×</button></li>`).join("")}</ul>${players.length < 6 ? '<form id="add-local"><label class="field">Next player’s name<input name="name" placeholder="First name or nickname" required maxlength="24" autocomplete="off"></label><button class="button secondary full">Add player</button></form>' : ""}<p class="error" id="form-error" role="alert"></p><button class="button full" data-action="local-start" ${players.length < 2 ? "disabled" : ""}>Open the shop →</button></section>`;
}
export function roomHeader(room, local) {
  return `<div class="room-heading"><div><p class="eyebrow">uNick Shop</p><h1>${room.status === "lobby" ? "A basket for everyone." : "Shopping List"}</h1><p>${local ? "Together on one device" : `Room <strong>${room.code}</strong>`} · ${room.players.length} shoppers · round ${room.round || 1}</p></div><div class="room-links"><button class="quiet" data-action="rules">How to play</button><button class="quiet" data-action="leave">Game home</button></div></div>`;
}
export const connection = () =>
  '<div class="connection" role="status"><strong>Your connection needs a moment.</strong>Your online turn is paused here. Reconnect, or continue together on this device.<div class="actions"><button class="button small secondary" data-action="retry">Try again</button><button class="button small" data-action="continue-local">Play on this device</button></div></div>';
export function lobby(room, isHost, link, lost) {
  return `${roomHeader(room, false)}${lost ? connection() : ""}<section class="lobby-grid"><div class="panel invitation"><img src="./assets/unickorn-shopping-480.webp" alt="" width="120" height="180"><p class="eyebrow">Invite your shopping friends</p><h2>Your shop is open.</h2><p>Share the code or send your room link.</p><div class="invite-code">${room.code}</div>${button("copy", "Copy room link ↗", true)}<a class="invite-link" href="${esc(link)}">${esc(link)}</a></div><div class="panel"><h2>Our shoppers <span class="count">${room.players.length}/6</span></h2><ul class="lobby-players">${room.players.map((p, i) => `<li class="theme-${i}"><span class="avatar">${esc(p.name[0].toUpperCase())}</span><span>${esc(p.name)}<small>${p.id === room.hostId ? "host" : i === room.viewer ? "you" : "ready to shop"}</small></span><i class="style-chip">${themes[i]}</i></li>`).join("")}</ul>${isHost ? `<button class="button full" data-action="start" ${room.players.length < 2 || lost ? "disabled" : ""}>${room.players.length < 2 ? "Waiting for one more shopper…" : "Everyone ready? Let’s shop →"}</button>` : '<p class="helper" role="status">Your host will start when everyone is here.</p>'}<p class="helper">Every shopper gets a different eight-item list. No one needs the same item as another player.</p></div></section>`;
}
export function playerStrip(room, selected) {
  return `<div class="shopper-strip" aria-label="Shopping lists and progress">${room.players.map((p, i) => `<button class="shopper-tab theme-${i} ${i === room.turn ? "current" : ""}" data-player="${i}" aria-pressed="${i === selected}"><span class="avatar">${esc(p.name[0].toUpperCase())}</span><span><b>${esc(p.name)}</b><small>${p.collected.length}/8 collected${i === room.turn ? " · current turn" : ""}</small></span></button>`).join("")}</div>`;
}
export function kit(player, items) {
  return `${shoppingList(player, items)}<div class="basket-heading"><h3>${esc(player.name)}’s ${player.style % 2 === 0 ? "trolley" : "basket"}</h3><span>${player.collected.length}/8</span></div>${basketArt(player, items)}`;
}
export function game(room, items, { local, isHost, selected, lost, kitOpen }) {
  const p = room.players[room.turn],
    own = local || room.viewer === room.turn,
    pending = room.resolveAt !== null;
  const last = room.lastMove,
    item = last ? items.get(last.id) : null;
  return `${roomHeader(room, local)}${lost ? connection() : ""}${local ? '<p class="local-note" role="status">On this device · pass it to the next shopper after each turn.</p>' : ""}<div class="turn-bar theme-${room.turn}"><div><p class="turn-title" role="status" aria-live="polite">${pending ? `${esc(p.name)} is looking at a little find…` : own ? `${esc(p.name)}, your turn!` : `${esc(p.name)}’s turn`}</p><p>${pending ? "One picture. A moment for everyone to remember." : "Turn over one card. Then pass the turn."}</p></div><button class="list-button" data-action="my-list">My list</button></div>${playerStrip(room, selected)}<div class="game-layout"><section class="shop-board-wrap" aria-label="The shop floor"><div class="board-caption"><h2>What’s in the shop?</h2><span>${48 - room.taken.length} cards left</span></div><div class="shop-board" role="group" aria-label="48 shopping cards">${room.deck
    .map((id, index) => {
      const visible = room.revealed === index,
        found = room.taken.includes(index),
        x = visible ? items.get(id) : null;
      return `<button class="shop-card ${visible ? "face-up" : ""} ${found && !visible ? "collected" : ""} ${visible && last?.hit ? "a-find" : ""}" data-card="${index}" tabindex="${index === 0 ? 0 : -1}" aria-disabled="${found && !visible}" aria-label="${visible ? esc(x.name) + ", face up" : found ? "Card " + (index + 1) + ", collected" : "Card " + (index + 1) + ", face down"}">${visible ? `<img class="item-picture" src="${x.src}" alt="" width="300" height="300">` : found ? '<span class="collected-mark" aria-hidden="true">✓</span>' : `<img class="card-mascot" src="${mascot}" alt="" width="80" height="100"><span class="corner-star" aria-hidden="true">✦</span>`}</button>`;
    })
    .join(
      "",
    )}</div><p class="last-find ${last?.hit ? "good" : ""}" role="status">${last ? `${esc(room.players[last.by].name)} found ${esc(item.name)}. ${last.hit ? "On the list—into the basket!" : "Not on their list. Remember where it is."}` : "A shop full of surprises. Where will you look first?"}</p>${isHost ? '<button class="quiet small" data-action="skip">Help a shopper skip a turn</button>' : ""}</section><aside class="shop-kit" aria-label="Selected shopping list and basket"><details id="shopping-kit" ${kitOpen ? "open" : ""}><summary>${esc(room.players[selected].name)}’s list & basket <span>8 little finds</span></summary>${kit(room.players[selected], items)}</details></aside></div>`;
}
export function results(room, items, { local, isHost }) {
  const winner = room.players.find((p) => p.id === room.winnerId),
    ranked = [...room.players].sort(
      (a, b) => b.collected.length - a.collected.length,
    );
  return `${roomHeader(room, local)}<section class="results-hero"><p class="eyebrow">Eight lovely little finds</p><h1>${esc(winner.name)} filled their ${winner.style % 2 === 0 ? "trolley" : "basket"}!</h1><p>Shopping complete. Every little find remembered.</p><div class="winner-basket theme-${winner.style}">${basketArt(winner, items)}</div><ol class="rankings">${ranked.map((p, i) => `<li class="theme-${p.style}"><span>${i === 0 ? "★" : i + 1}</span><b>${esc(p.name)}</b><strong>${p.collected.length}/8</strong></li>`).join("")}</ol><div class="actions">${isHost || local ? button("replay", "Play again ↻") : "<p>Your host can open a fresh shop.</p>"}${button("home", "Game home", true)}</div><p class="helper">Fresh cards, fresh lists, and a new first shopper next time.</p></section><section class="final-lists"><h2>Everyone’s little finds</h2><div>${room.players.map((p) => `<details class="theme-${p.style}"><summary>${esc(p.name)} · ${p.collected.length}/8</summary>${shoppingList(p, items)}</details>`).join("")}</div></section>`;
}
export const rules = `<h2 id="dialog-title">Let’s go shopping.</h2><ol><li>Gather <strong>2 to 6 players</strong>. Each shopper gets a different list of <strong>eight items</strong>.</li><li>There are <strong>48 different picture cards</strong>, all face down. Every item on every list is somewhere in the shop.</li><li>On your turn, choose <strong>one card</strong>. Say what you found in English.</li><li>If it is on <strong>your list</strong>, it goes into your basket or trolley.</li><li>If it is not yours, show everyone and turn it face down again. Remember where it is!</li><li>The turn passes to the next player <strong>after every card</strong>, including a successful find.</li><li>The first shopper to collect all eight items wins. Your host can then deal a fresh shop.</li></ol><p>With fewer than six shoppers, some cards are extra items that nobody needs. You can play on separate screens or pass one device around.</p>`;
