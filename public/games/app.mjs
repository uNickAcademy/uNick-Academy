import { request, GameError } from "./api.mjs";
import {
  startRound,
  flip,
  settle,
  localContinuation,
  MAX_PLAYERS,
} from "./engine.mjs";

const app = document.querySelector("#app");
const notice = document.querySelector("#notice");
const mascot = "./assets/unickorn.png";
let topics = [],
  selected = null,
  screen = "home",
  session = null,
  room = null;
let local = false,
  connectionLost = false,
  busy = false,
  polling = false,
  epoch = 0;
let lastDraw = "",
  toastTimer,
  localReshuffled = false;
const imagesReady = new Set();
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const uid = () => crypto.randomUUID();
const topic = () =>
  topics.find((item) => item.id === (room?.topicId || selected));
function toast(message) {
  notice.textContent = message;
  notice.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => notice.classList.remove("show"), 3200);
}
const safeStore = {
  get(key) {
    try {
      return JSON.parse(localStorage.getItem("unick-memory-v2:" + key));
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem("unick-memory-v2:" + key, JSON.stringify(value));
    } catch {}
  },
  remove(key) {
    try {
      localStorage.removeItem("unick-memory-v2:" + key);
    } catch {}
  },
};
function remember() {
  if (local) safeStore.set("local", { room, localReshuffled });
  else if (session && room) safeStore.set(room.code, session);
}
function show(html, nextScreen = screen) {
  screen = nextScreen;
  app.innerHTML = html;
  app.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "instant" });
  lastDraw = "";
}
function headingBack() {
  return '<button class="button text back-link" data-action="home">← Back to home</button>';
}
function home() {
  epoch++;
  room = null;
  session = null;
  local = false;
  connectionLost = false;
  busy = false;
  lastDraw = "";
  history.replaceState(null, "", location.pathname);
  const samples =
    topics.find((t) => t.id === "animals")?.cards || topics[0].cards;
  show(
    `<section class="hero"><div><div class="eyebrow"><span class="dot"></span>A small game. A shared adventure.</div><h1>Good times.<br>Great <em>memories.</em></h1><p class="intro">Turn a card. Find its friend.<br>A picture-matching game to play together, wherever you are.</p><div class="actions"><button class="button" data-action="create">Create a game <span class="arrow" aria-hidden="true">↗</span></button><button class="button secondary" data-action="join">Join a game</button></div><p class="hero-note"><span class="dot"></span>No accounts. Just your name and a little curiosity.</p></div><div class="hero-art" aria-hidden="true"><div class="art-disc"></div><span class="little-star">✦</span><div class="demo-grid"><div class="demo-card"><img src="${samples[0].src}" alt=""></div><div class="demo-card back"><img src="${mascot}" alt=""></div><div class="demo-card back"><img src="${mascot}" alt=""></div><div class="demo-card"><img src="${samples[0].src}" alt=""></div></div><p class="art-caption">A perfect pair. A lovely little win.</p></div></section><section class="how" aria-label="How to play"><div class="how-item"><span class="step">1</span><div><h3>Pick your little world</h3><p>Animals, toys, feelings… one topic, every picture.</p></div></div><div class="how-item"><span class="step">2</span><div><h3>Bring your people</h3><p>Share a room code. Play near or far.</p></div></div><div class="how-item"><span class="step">3</span><div><h3>Find a pair. Go again.</h3><p>Take turns, look closely and cheer each other on.</p></div></div></section>${safeStore.get("local") ? '<div class="actions"><button class="button text" data-action="resume-local">Continue your game on this device →</button></div>' : ""}`,
    "home",
  );
}
function picker() {
  const choices = topics.filter(item => !item.archived);
  show(
    `${headingBack()}<div class="page-heading"><div><div class="eyebrow">Let’s make a little memory</div><h2>Choose your world.</h2><p>Pick one topic. We’ll use every picture, twice.</p></div><span class="count-tag">${choices.length} topics to explore</span></div><div class="topic-grid" role="radiogroup" aria-label="Choose one topic">${choices.map((item, i) => `<button class="topic" role="radio" aria-checked="${selected === item.id}" tabindex="${selected === item.id || (!selected && i === 0) ? 0 : -1}" data-topic="${item.id}"><span class="selected-check" aria-hidden="true">✓</span><img src="${item.cards[0].src}" alt="" loading="lazy"><strong>${esc(item.title)}</strong><small>${item.cards.length} pairs · ${item.cards.length * 2} cards</small></button>`).join("")}</div><div class="topic-action"><div id="selected-summary">${selected ? `<strong>${esc(topic().title)}</strong><small>${topic().cards.length} pairs to discover</small>` : "<strong>One topic, all its pictures.</strong><small>Choose a topic above to begin.</small>"}</div><button id="topic-next" class="button" data-action="topic-next" ${selected ? "" : "disabled"}>Next <span aria-hidden="true">→</span></button></div>`,
    "picker",
  );
}
function selectTopic(id, focus = false) {
  selected = id;
  document.querySelectorAll("[data-topic]").forEach((button) => {
    const chosen = button.dataset.topic === id;
    button.setAttribute("aria-checked", chosen);
    button.tabIndex = chosen ? 0 : -1;
    if (chosen && focus) button.focus();
  });
  document.querySelector("#selected-summary").innerHTML =
    `<strong>${esc(topic().title)}</strong><small>${topic().cards.length} pairs to discover</small>`;
  document.querySelector("#topic-next").disabled = false;
}
function nameForm(mode, code = "") {
  const chosen = topics.find((t) => t.id === selected);
  show(
    `${headingBack()}<section class="form-panel"><div class="eyebrow">${mode === "create" ? "A place for everyone" : "There’s a place for you"}</div><h2>${mode === "create" ? "What’s your name?" : "Come and play."}</h2><p>${mode === "create" ? "A first name or nickname is all you need." : "Enter your room code and a name for your game."}</p>${mode === "create" ? `<div class="topic-mini"><img src="${chosen.cards[0].src}" alt=""><div><strong>${esc(chosen.title)}</strong><small>${chosen.cards.length} pairs · ${chosen.cards.length * 2} cards</small></div></div>` : ""}<form id="name-form" data-mode="${mode}">${mode === "join" ? `<label class="field"><span>Room code</span><input class="code-input" name="code" value="${esc(code)}" placeholder="AB2C" maxlength="4" minlength="4" required autocapitalize="characters" autocomplete="off" spellcheck="false" pattern="[A-Za-z2-9]{4}"></label>` : ""}<label class="field"><span>Your name</span><input name="name" placeholder="Your first name or nickname" required maxlength="24" autocomplete="nickname"></label><p class="form-error" role="alert" id="form-error"></p><button class="button full" type="submit">${mode === "create" ? "Create my game" : "Join the game"} <span aria-hidden="true">→</span></button></form>${mode === "create" ? '<div class="mode-choice"><p>All together in the same room?</p><button class="button text" data-action="create-local">Play on this device →</button></div>' : ""}</section>`,
    "name",
  );
}
function validateName(value) {
  const result = String(value || "")
    .normalize("NFKC")
    .replace(/[\p{C}]/gu, "")
    .trim();
  if (!result || [...result].length > 24)
    throw new Error("Please use a name with 1 to 24 characters.");
  return result;
}
async function preload(item) {
  if (imagesReady.has(item.id)) return;
  const results = await Promise.all(
    item.cards.map(
      (card) =>
        new Promise((resolve) => {
          const image = new Image();
          image.onload = () => resolve(true);
          image.onerror = () => resolve(false);
          image.src = card.src;
        }),
    ),
  );
  if (results.some((ok) => !ok))
    throw new Error(
      "A few pictures are still on their way. Please reconnect and try again.",
    );
  if ("caches" in window) {
    try {
      const cache = await caches.open("unick-memory-v2-3");
      await cache.addAll(
        item.cards.map((card) => new URL(card.src, document.baseURI).href),
      );
    } catch {
      /* In-memory pictures still support passing this device. */
    }
  }
  imagesReady.add(item.id);
  navigator.serviceWorker?.controller?.postMessage({
    type: "cache-topic",
    urls: item.cards.map((c) => new URL(c.src, document.baseURI).href),
  });
}
function newLocal(name) {
  const player = { id: uid(), name, score: 0 };
  local = true;
  connectionLost = false;
  localReshuffled = false;
  epoch++;
  room = {
    code: "LOCAL",
    topicId: selected,
    status: "lobby",
    hostId: player.id,
    players: [player],
    deck: [],
    matched: [],
    revealed: [],
    turn: 0,
    round: 0,
    hideAt: null,
    updatedAt: Date.now(),
  };
  session = { playerId: player.id };
  remember();
  renderRoom(true);
}
async function submitName(form) {
  if (busy) return;
  const data = new FormData(form);
  const mode = form.dataset.mode;
  const error = document.querySelector("#form-error");
  let name;
  try {
    name = validateName(data.get("name"));
  } catch (e) {
    error.textContent = e.message;
    return;
  }
  const code = String(data.get("code") || "")
    .trim()
    .toUpperCase();
  busy = true;
  const button = form.querySelector("button");
  button.disabled = true;
  button.textContent = "Getting your game ready…";
  try {
    const saved = mode === "join" ? safeStore.get(code) : null;
    const result = await request(
      mode === "create" ? "/rooms" : `/rooms/${code}/join`,
      {
        method: "POST",
        body: { name, topicId: selected, token: saved?.token },
      },
    );
    room = result.room;
    session = { playerId: result.playerId, token: result.token };
    local = false;
    connectionLost = false;
    epoch++;
    remember();
    await preload(topic());
    history.replaceState(null, "", `?room=${room.code}`);
    renderRoom(true);
  } catch (e) {
    if (room && session) {
      connectionLost = true;
      renderRoom(true);
    } else {
      error.textContent = e.message;
      if (e.status === 0 || e.status >= 500) {
        const fallback = document.createElement("button");
        fallback.type = "button";
        fallback.className = "button secondary full";
        fallback.textContent =
          mode === "create"
            ? "Play on this device"
            : "Start a game on this device";
        fallback.onclick = async () => {
          if (mode === "create") {
            await preload(topic());
            newLocal(name);
          } else {
            selected = null;
            picker();
            toast("Choose a topic, then add everyone on this device.");
          }
        };
        error.after(fallback);
      }
    }
  } finally {
    busy = false;
    if (button.isConnected) {
      button.disabled = false;
      button.textContent =
        mode === "create" ? "Create my game →" : "Join the game →";
    }
  }
}
function playerList() {
  return `<ul class="player-list" tabindex="0" aria-label="Players in turn order">${room.players.map((player, index) => `<li class="player ${room.status === "playing" && index === room.turn ? "current" : ""}"><span class="avatar" aria-hidden="true">${esc([...player.name][0].toUpperCase())}</span><span class="player-name">${esc(player.name)}<small>${[!local && player.id === session.playerId ? "you" : "", player.id === room.hostId ? "host" : "", room.status === "playing" && index === room.turn ? "playing now" : ""].filter(Boolean).join(" · ") || (room.status === "lobby" ? "ready to play" : "")}</small></span>${room.status !== "lobby" ? `<span class="player-score" aria-label="${player.score} pairs">${player.score}</span>` : ""}</li>`).join("")}</ul>`;
}
const isHost = () => local || room.hostId === session?.playerId;
function connectionBanner() {
  if (local)
    return `<div class="connection-note" role="status"><strong>Local / offline mode · Pass this device around.</strong>Everyone plays here. ${localReshuffled ? "The hidden cards have been reshuffled. " : ""}This game is separate from the online room.</div>`;
  if (connectionLost)
    return '<div class="connection-note" role="status"><strong>Your connection needs a moment.</strong>Your online game is paused on this device. Try reconnecting, or pass this device around.<div><button class="button small secondary" data-action="retry">Try again</button><button class="button small secondary" data-action="continue-local">Play on this device</button></div></div>';
  return "";
}
function roomHeading() {
  return `<div class="room-header"><div><h1>${esc(topic().title)}</h1><span class="room-badge">${local ? "Together on one device" : `Room <strong>${room.code}</strong>`} · ${topic().cards.length} pairs</span></div><div><span class="status-pill ${local ? "local" : ""}"><span class="dot"></span>${local ? "On this device" : "Playing together"}</span><button class="button text small" data-action="leave">Home</button></div></div>`;
}
function lobby() {
  const share = new URL(location.pathname, location.origin);
  share.searchParams.set("room", room.code);
  show(
    `${roomHeading()}${connectionBanner()}<section class="lobby-layout"><div class="panel"><div class="eyebrow">${local ? "Gather your people" : "Your little game room"}</div><h2>${local ? "Let’s play together." : "Everyone’s welcome."}</h2><p>${local ? "Add a name for each player, then pass the device in turn." : "Share this code with your players."}</p>${!local ? `<div class="invite-code" aria-label="Room code ${room.code.split("").join(" ")}">${room.code}</div><button class="button secondary small" data-action="copy">Copy game link ↗</button><a class="invite-link" href="${esc(share.href)}">${esc(share.href)}</a><p class="help">Players can open the link, or choose “Join a game” and enter the code.</p>` : '<p class="help">One device, up to 12 players. Solo practice is welcome too.</p>'}<div class="topic-mini lobby-topic"><img src="${topic().cards[0].src}" alt=""><div><strong>${esc(topic().title)}</strong><small>Every picture, exactly twice.</small></div></div></div><div class="panel"><h3>Our players <span class="room-badge">(${room.players.length}/${MAX_PLAYERS})</span></h3>${playerList()}${local && room.players.length < MAX_PLAYERS ? '<form id="add-player" class="lobby-add"><label class="sr-only" for="player-name">Next player’s name</label><input id="player-name" name="name" placeholder="Next player’s name" maxlength="24" required><button class="button small secondary">Add</button></form>' : ""}<div class="actions">${isHost() ? '<button class="button full" data-action="start">Everyone ready? Let’s play →</button>' : '<p class="help" role="status">You’re in. Your host will start when everyone is ready.</p>'}</div><p class="help">Find a pair and you get another go. No pair? Cheer on the next player.</p></div></section>`,
    "lobby",
  );
}
function board() {
  show(
    `${roomHeading()}<div id="connection">${connectionBanner()}</div><div class="game-layout"><section aria-label="Picture matching board"><div class="game-topbar"><div><div id="turn" class="turn-heading" role="status" aria-live="polite"></div><div id="turn-sub" class="turn-sub"></div></div><div id="progress" class="progress"></div></div><div class="board" role="group" aria-label="Memory cards">${room.deck.map((_, index) => `<button class="card" data-card="${index}" aria-label="Card ${index + 1}, face down"><span class="card-inner"><span class="card-face card-back" aria-hidden="true"><img src="${mascot}" alt=""></span><span class="card-face card-front"><img alt="" hidden></span></span></button>`).join("")}</div></section><aside class="scoreboard" aria-label="Players and scores"><div id="compact-turn" class="compact-turn" aria-hidden="true"></div><h3>Our players</h3><div id="players"></div><p class="help">A pair? Another go.<br>A little luck helps too.</p>${isHost() && room.players.length > 1 ? '<button class="button small secondary" data-action="skip">Help a player skip a turn</button>' : ""}</aside></div>`,
    "playing",
  );
  app.dataset.round = String(room.round);
  updateBoard();
}
function updateBoard() {
  const player = room.players[room.turn];
  const mine = local || player.id === session.playerId;
  document.querySelector("#turn").textContent = room.hideAt
    ? "Take a little look…"
    : mine
      ? local
        ? `${player.name}’s turn`
        : "Your turn. Find a friend."
      : `${player.name}’s turn`;
  document.querySelector("#turn-sub").textContent = local
    ? "Pass the device when the turn changes."
    : mine
      ? "Choose two pictures. A pair means another go."
      : "Watch closely. Your turn is coming.";
  document.querySelector("#progress").textContent =
    `${room.matched.length / 2} / ${topic().cards.length} pairs`;
  document.querySelector("#compact-turn").textContent = document.querySelector("#turn").textContent;
  document.querySelector("#players").innerHTML = playerList();
  document.querySelector("#connection").innerHTML = connectionBanner();
  document.querySelectorAll("[data-card]").forEach((button) => {
    const index = Number(button.dataset.card);
    const matched = room.matched.includes(index);
    const visible = matched || room.revealed.includes(index);
    const image = button.querySelector(".card-front img");
    const card = topic().cards.find((card) => card.id === room.deck[index]);
    if (visible && card) {
      image.src = card.src;
      image.alt = card.alt;
      image.hidden = false;
      image.onerror = () => {
        image.style.visibility = "hidden";
        toast(
          "A picture needs another moment. Please reconnect and try again.",
        );
      };
    }
    // Hidden cards have no picture label or source in the DOM.
    if (!visible) {
      setTimeout(() => {
        if (!button.classList.contains("flipped")) {
          image.removeAttribute("src");
          image.alt = "";
          image.hidden = true;
        }
      }, 350);
    }
    button.classList.toggle("flipped", visible);
    button.classList.toggle("matched", matched);
    button.setAttribute("aria-disabled", String(matched));
    button.setAttribute(
      "aria-label",
      `Card ${index + 1}, ${visible && card ? card.alt + ", " : ""}${matched ? "matched" : visible ? "face up" : "face down"}`,
    );
    button
      .querySelector(".card-front")
      .setAttribute("aria-hidden", String(!visible));
  });
}
function results() {
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  let rank = 0,
    previous = -1;
  show(
    `${roomHeading()}${connectionBanner()}<section class="results-wrap"><img class="results-mascot" src="${mascot}" alt="uNickorn cheering you on"><div class="eyebrow">${topic().cards.length} pairs · All found · Well played</div><h2>Look at those memories.</h2><p>Every pair found. Every player part of the fun.</p><ol class="rankings">${ranked
      .map((player, index) => {
        if (player.score !== previous) rank = index + 1;
        previous = player.score;
        return `<li class="ranking ${rank <= 3 ? "top-" + rank : ""}"><span class="rank">${rank}${rank === 1 ? "st" : rank === 2 ? "nd" : rank === 3 ? "rd" : "th"}</span><span class="name">${esc(player.name)}${!local && player.id === session.playerId ? " (you)" : ""}</span><span class="score">${player.score}<span class="sr-only"> pairs</span></span></li>`;
      })
      .join(
        "",
      )}</ol><div class="actions">${isHost() ? '<button class="button" data-action="replay">Play again ↻</button>' : '<p class="help" role="status">Your host can start another round.</p>'}<button class="button secondary" data-action="leave">Home</button></div><p class="help">${isHost() ? "Same lovely topic. A fresh shuffle." : "Keep this page open for the next game."}</p></section>`,
    "finished",
  );
}
function renderRoom(force = false) {
  if (!room) return;
  const signature = JSON.stringify([room, connectionLost, local]);
  if (signature === lastDraw && !force) return;
  const currentFocus = document.activeElement?.dataset.card;
  if (room.status === "lobby") lobby();
  else if (room.status === "finished") results();
  else if (
    screen !== "playing" ||
    app.dataset.round !== String(room.round) ||
    force
  )
    board();
  else updateBoard();
  lastDraw = signature;
  if (currentFocus != null && screen === "playing")
    document
      .querySelector(`[data-card="${currentFocus}"]`)
      ?.focus({ preventScroll: true });
}
async function mutate(action, input = {}) {
  if (busy || connectionLost) return;
  busy = true;
  epoch++;
  try {
    if (local) {
      if (action === "start" || action === "replay") {
        await preload(topic());
        startRound(room, topic());
      }
      if (action === "flip")
        flip(room, room.players[room.turn].id, input.index);
      if (action === "skip") {
        if (room.revealed.length || room.hideAt)
          throw new Error("Finish this pair before skipping.");
        room.turn = (room.turn + 1) % room.players.length;
      }
      remember();
      renderRoom();
    } else {
      if (action === "start" || action === "replay") await preload(topic());
      const result = await request(`/rooms/${room.code}/${action}`, {
        method: "POST",
        token: session.token,
        body: { ...input, round: room.round },
      });
      room = result.room;
      remember();
      renderRoom();
    }
  } catch (e) {
    if (e.status === 0 || e.status >= 500) {
      connectionLost = true;
      renderRoom();
    } else toast(e.message);
  } finally {
    busy = false;
  }
}
async function poll() {
  if (!room || local || busy || polling || connectionLost) return;
  const captured = epoch;
  polling = true;
  try {
    const result = await request(`/rooms/${room.code}`, {
      token: session.token,
    });
    if (captured !== epoch) return;
    room = result.room;
    remember();
    renderRoom();
  } catch (e) {
    if (captured !== epoch) return;
    connectionLost = true;
    renderRoom();
    if (e.status && e.status < 500) toast(e.message);
  } finally {
    polling = false;
  }
}
function confirmLeave() {
  const dialog = document.createElement("dialog");
  dialog.className = "dialog";
  dialog.innerHTML =
    '<h2>Head back home?</h2><p>Your room will stay open. Keep its link to come back on this browser.</p><div class="actions"><button class="button secondary" data-stay>Keep playing</button><button class="button" data-leave>Go home</button></div>';
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector("[data-stay]").onclick = () => dialog.close();
  dialog.querySelector("[data-leave]").onclick = () => {
    dialog.close();
    home();
  };
  dialog.addEventListener("close", () => dialog.remove());
}
app.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (event.target.id === "name-form") await submitName(event.target);
  if (event.target.id === "add-player") {
    try {
      const name = validateName(new FormData(event.target).get("name"));
      if (
        room.players.some(
          (p) => p.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
        )
      )
        throw new Error(
          "That name is taken. Try a nickname or add an initial.",
        );
      if (room.players.length >= MAX_PLAYERS)
        throw new Error("There is space for 12 players.");
      room.players.push({ id: uid(), name, score: 0 });
      remember();
      renderRoom();
      document.querySelector("#player-name")?.focus();
    } catch (e) {
      toast(e.message);
    }
  }
});
app.addEventListener("keydown", (event) => {
  const target = event.target.closest("[data-topic]");
  if (!target) return;
  const choices = topics.filter(item => !item.archived);
  const index = choices.findIndex((t) => t.id === target.dataset.topic);
  let next;
  if (["ArrowRight", "ArrowDown"].includes(event.key))
    next = (index + 1) % choices.length;
  if (["ArrowLeft", "ArrowUp"].includes(event.key))
    next = (index + choices.length - 1) % choices.length;
  if (event.key === "Home") next = 0;
  if (event.key === "End") next = choices.length - 1;
  if (next !== undefined) {
    event.preventDefault();
    selectTopic(choices[next].id, true);
  }
});
app.addEventListener("click", async (event) => {
  const choice = event.target.closest("[data-topic]");
  if (choice) {
    selectTopic(choice.dataset.topic);
    return;
  }
  const card = event.target.closest("[data-card]");
  if (card) {
    if (connectionLost) {
      toast("Try reconnecting, or choose “Play on this device”.");
      return;
    }
    if (!local && room.players[room.turn].id !== session.playerId) {
      toast("Wait for your turn. You’ll be up soon!");
      return;
    }
    await mutate("flip", { index: Number(card.dataset.card) });
    return;
  }
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (!action) return;
  if (action === "home") home();
  if (action === "create") {
    selected = null;
    picker();
  }
  if (action === "join") nameForm("join");
  if (action === "topic-next" && selected) nameForm("create");
  if (action === "leave") confirmLeave();
  if (["start", "replay", "skip"].includes(action)) await mutate(action);
  if (action === "create-local") {
    try {
      const input = document.querySelector("[name=name]");
      const name = validateName(input.value);
      await preload(topic());
      newLocal(name);
    } catch (e) {
      document.querySelector("#form-error").textContent = e.message;
    }
  }
  if (action === "copy") {
    const link = new URL(location.pathname, location.origin);
    link.searchParams.set("room", room.code);
    try {
      await navigator.clipboard.writeText(link.href);
      toast("Link copied. Invite your people.");
    } catch {
      toast("You can copy the game link shown below.");
    }
  }
  if (action === "retry") {
    connectionLost = false;
    lastDraw = "";
    await poll();
  }
  if (action === "continue-local") {
    try {
      await preload(topic());
      epoch++;
      localReshuffled = room.status !== "lobby";
      room = localContinuation(room, topic());
      local = true;
      connectionLost = false;
      history.replaceState(null, "", location.pathname);
      remember();
      renderRoom(true);
      toast("All together here. Pass this device when the turn changes.");
    } catch (e) {
      toast(e.message);
    }
  }
  if (action === "resume-local") {
    const saved = safeStore.get("local");
    if (saved) {
      room = saved.room;
      local = true;
      localReshuffled = saved.localReshuffled;
      session = { playerId: room.hostId };
      selected = room.topicId;
      await preload(topic());
      settle(room);
      renderRoom(true);
    }
  }
});
document.querySelector(".brand").addEventListener("click", (event) => {
  event.preventDefault();
  if (room) confirmLeave();
  else home();
});
window.addEventListener("online", () => {
  if (connectionLost)
    toast("You’re connected again. Tap “Try again” to return to your room.");
});
setInterval(() => {
  if (local && room && settle(room)) {
    remember();
    renderRoom();
  }
}, 120);
setInterval(poll, 1000);
async function boot() {
  try {
    const response = await fetch("./topics.json");
    if (!response.ok) throw 0;
    topics = await response.json();
    const code = new URLSearchParams(location.search)
      .get("room")
      ?.toUpperCase();
    if (code && /^[A-Z2-9]{4}$/.test(code)) {
      const saved = safeStore.get(code);
      if (saved) {
        try {
          const result = await request(`/rooms/${code}`, {
            token: saved.token,
          });
          room = result.room;
          session = saved;
          selected = room.topicId;
          await preload(topic());
          renderRoom(true);
        } catch {
          nameForm("join", code);
        }
      } else nameForm("join", code);
    } else home();
    if ("serviceWorker" in navigator)
      navigator.serviceWorker
        .register("./sw.js", { scope: "/games" })
        .catch(() => {});
  } catch {
    show(
      '<section class="loading"><h1>Your pictures need a moment.</h1><p>Please reconnect, then refresh this page to play.</p><a class="button" href="./">Try again</a></section>',
      "error",
    );
  }
}
boot();
