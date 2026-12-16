import { request, GameError } from "./api.mjs";
import { startRound, flip, settle, localContinuation } from "./engine.mjs";
import * as view from "./views.mjs";
const app = document.querySelector("#app"),
  notice = document.querySelector("#notice");
const storage = {
  get(k) {
    try {
      return JSON.parse(localStorage.getItem("unick-shopping-v1:" + k));
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem("unick-shopping-v1:" + k, JSON.stringify(v));
    } catch {}
  },
};
let catalogue = [],
  items = new Map(),
  room = null,
  session = null,
  local = false,
  lost = false,
  busy = false,
  polling = false,
  epoch = 0,
  screen = "loading",
  lastDraw = "",
  selected = 0,
  kitOpen = true,
  seen = {},
  setup = [],
  noticeTimer,
  pendingTimer;
const isHost = () => local || room?.hostId === session?.playerId;
const shareLink = () => {
  const u = new URL("/games/shopping/", location.origin);
  u.searchParams.set("room", room.code);
  return u.href;
};
const nameOf = (value) => {
  const s = String(value || "")
    .normalize("NFKC")
    .replace(/[\p{C}]/gu, "")
    .trim();
  if (!s || [...s].length > 24)
    throw new GameError(
      "Use a first name or nickname with 1 to 24 characters.",
      400,
    );
  return s;
};
function toast(s) {
  notice.textContent = s;
  notice.classList.add("show");
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => notice.classList.remove("show"), 3500);
}
function show(html, next) {
  app.innerHTML = html;
  screen = next;
  lastDraw = "";
  app.focus({ preventScroll: true });
  scrollTo({ top: 0, behavior: "instant" });
}
function home() {
  epoch++;
  storage.set("resumeLocal", false);
  clearTimeout(pendingTimer);
  room = null;
  session = null;
  local = false;
  lost = false;
  busy = false;
  seen = {};
  history.replaceState(null, "", "/games/shopping/");
  show(view.home(items, storage.get("last") || storage.get("local")), "home");
}
function dialog(html, confirm) {
  const opener = document.activeElement,
    el = document.createElement("dialog");
  el.className = "dialog";
  el.setAttribute("aria-labelledby", "dialog-title");
  el.innerHTML =
    '<button class="close" aria-label="Close dialog">×</button>' + html;
  document.body.append(el);
  el.querySelector(".close").onclick = () => el.close();
  el.querySelector("[data-cancel]")?.addEventListener("click", () =>
    el.close(),
  );
  el.querySelector("[data-confirm]")?.addEventListener("click", () => {
    el.close();
    confirm?.();
  });
  el.addEventListener("close", () => {
    el.remove();
    if (opener?.isConnected) opener.focus();
  });
  el.showModal();
}
function leave() {
  if (!room || room.status === "finished") {
    home();
    return;
  }
  dialog(
    '<h2 id="dialog-title">Back to game home?</h2><p>Your shopping trip stays saved on this browser. You can return with your room link.</p><div class="actions"><button class="button secondary" data-cancel>Keep shopping</button><button class="button" data-confirm>Game home</button></div>',
    home,
  );
}
function remember() {
  if (!room) return;
  if (local) {
    storage.set("local", { room, seen });
    storage.set("lastMode", "local");
    storage.set("resumeLocal", true);
  } else {
    storage.set("room:" + room.code, { ...session, snapshot: room, seen });
    storage.set("last", room.code);
    storage.set("lastMode", "online");
  }
}
function applyRoom(next) {
  const fresh = !room || next.round !== room.round || next.code !== room.code,
    changedTurn = room?.turnSerial !== next.turnSerial;
  room = next;
  if (fresh) {
    seen = {};
    selected = local ? room.turn : room.viewer;
    kitOpen = true;
  }
  if (local && changedTurn) selected = room.turn;
  room.deck.forEach((id, index) => {
    if (id && (room.revealed === index || room.taken.includes(index)))
      seen[index] = id;
  });
  remember();
  render();
  scheduleResolution();
}
function render(force = false) {
  if (!room) return;
  const signature = JSON.stringify([
    room.version,
    local,
    lost,
    selected,
    kitOpen,
  ]);
  if (signature === lastDraw && !force) return;
  const previous = screen,
    top = scrollY,
    focus = document.activeElement?.dataset.card,
    focusedPlayer = document.activeElement?.dataset.player;
  const options = { local, isHost: isHost(), selected, lost, kitOpen };
  const next =
    room.status === "lobby"
      ? "lobby"
      : room.status === "finished"
        ? "results"
        : "playing";
  app.innerHTML =
    next === "lobby"
      ? view.lobby(room, isHost(), shareLink(), lost)
      : next === "results"
        ? view.results(room, items, options)
        : view.game(room, items, options);
  screen = next;
  if (previous !== next) {
    app.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: "instant" });
  } else {
    if (focus !== undefined) {
      const node = app.querySelector(`[data-card="${focus}"]`);
      if (node) {
        app.querySelectorAll("[data-card]").forEach((x) => (x.tabIndex = -1));
        node.tabIndex = 0;
        node.focus({ preventScroll: true });
      }
    } else if (focusedPlayer !== undefined)
      app
        .querySelector(`[data-player="${focusedPlayer}"]`)
        ?.focus({ preventScroll: true });
    scrollTo({ top, behavior: "instant" });
  }
  lastDraw = signature;
}
function scheduleResolution() {
  clearTimeout(pendingTimer);
  if (!local && room?.resolveAt !== null && room?.status === "playing")
    pendingTimer = setTimeout(
      poll,
      Math.max(80, room.resolveAt - room.serverNow + 80),
    );
}
async function preload(stock) {
  const ids = stock || [],
    urls = ids.map((id) => items.get(id)?.src).filter(Boolean);
  if (urls.length !== 48)
    throw new GameError("Connect once to fill the shop shelves.", 400);
  await Promise.all(
    urls.map(
      (src) =>
        new Promise((resolve) => {
          const im = new Image(),
            timer = setTimeout(resolve, 7000);
          im.onload = im.onerror = () => {
            clearTimeout(timer);
            resolve();
          };
          im.src = src;
        }),
    ),
  );
  storage.set("lastStock", ids);
  navigator.serviceWorker
    ?.getRegistration("/games/shopping/")
    .then((r) => r?.active?.postMessage({ type: "cache-stock", urls }))
    .catch(() => {});
}
async function receive(next) {
  const fresh =
    next.round > 0 &&
    (!room || next.round !== room.round || next.code !== room.code);
  if (fresh) {
    const captured = epoch;
    show(
      '<section class="loading"><img src="./assets/unickorn-shopping-480.webp" alt="" width="130" height="195"><h1>Filling the shop shelves…</h1><p>Your little finds are on their way.</p></section>',
      "loading",
    );
    await preload(next.stock);
    if (captured !== epoch) return;
  }
  applyRoom(next);
}
async function submitName(form) {
  if (busy) return;
  const data = new FormData(form),
    error = app.querySelector("#form-error"),
    mode = form.dataset.mode;
  let input;
  try {
    input = {
      name: nameOf(data.get("name")),
      code: String(data.get("code") || "")
        .trim()
        .toUpperCase(),
    };
  } catch (e) {
    error.textContent = e.message;
    return;
  }
  busy = true;
  const button = form.querySelector("button");
  button.disabled = true;
  const captured = ++epoch;
  try {
    const saved = mode === "join" ? storage.get("room:" + input.code) : null,
      r = await request(mode, input, saved?.token || "");
    if (captured !== epoch) return;
    local = false;
    lost = false;
    session = { playerId: r.playerId, token: r.token };
    history.replaceState(
      null,
      "",
      (() => {
        const u = new URL("/games/shopping/", location.origin);
        u.searchParams.set("room", r.room.code);
        return u.href;
      })(),
    );
    await receive(r.room);
  } catch (e) {
    error.textContent = e.message;
  } finally {
    busy = false;
    if (button.isConnected) button.disabled = false;
  }
}
async function localStart(replay = false) {
  if (busy) return;
  busy = true;
  epoch++;
  try {
    const stock = storage.get("lastStock");
    let pool = catalogue;
    if (!navigator.onLine) {
      if (!stock?.length)
        throw new GameError(
          "Connect once to load the shop pictures, then you can play on this device.",
          400,
        );
      pool = catalogue.filter((x) => stock.includes(x.id));
    }
    const next = replay
      ? structuredClone(room)
      : {
          code: "LOCAL",
          hostId: setup[0].id,
          players: setup.map((p, i) => ({
            ...p,
            style: i,
            list: [],
            collected: [],
          })),
          round: 0,
          version: 0,
          deck: [],
          stock: [],
        };
    startRound(next, pool);
    next.viewer = 0;
    local = true;
    session = null;
    lost = false;
    history.replaceState(null, "", "/games/shopping/");
    await receive(next);
  } catch (e) {
    const error = app.querySelector("#form-error");
    if (error) error.textContent = e.message;
    else toast(e.message);
  } finally {
    busy = false;
  }
}
async function move(command, input = {}) {
  if (busy || lost || !room) return;
  busy = true;
  epoch++;
  const button = app.querySelector(`[data-action="${command}"]`);
  if (button) button.disabled = true;
  try {
    if (local) {
      if (command === "replay") {
        busy = false;
        await localStart(true);
        return;
      }
      if (command === "flip")
        flip(room, room.players[room.turn].id, input.index, {
          round: room.round,
          turnSerial: room.turnSerial,
        });
      if (command === "skip" && room.resolveAt === null) {
        room.turn = (room.turn + 1) % room.players.length;
        room.turnSerial++;
        room.version++;
      }
      applyRoom(room);
    } else {
      const r = await request(
        command,
        {
          code: room.code,
          round: room.round,
          turnSerial: room.turnSerial,
          ...input,
        },
        session.token,
      );
      await receive(r.room);
    }
  } catch (e) {
    if (!e.status || e.status >= 500) {
      if (local) toast(e.message);
      else {
        lost = true;
        render(true);
      }
    } else toast(e.message);
  } finally {
    busy = false;
    if (button?.isConnected) button.disabled = false;
  }
}
async function poll() {
  if (!room || local || busy || polling) return;
  polling = true;
  const captured = epoch;
  try {
    const r = await request("get", { code: room.code }, session.token);
    if (captured !== epoch) return;
    const reconnect = lost;
    lost = false;
    await receive(r.room);
    if (reconnect) render(true);
  } catch (e) {
    if (captured !== epoch) return;
    if (!lost) {
      lost = true;
      render(true);
    }
    if (e.status === 400) toast(e.message);
  } finally {
    polling = false;
  }
}
async function resume(code) {
  if (!code && storage.get("lastMode") === "local" && storage.get("local")) {
    const savedLocal = storage.get("local");
    local = true;
    session = null;
    room = null;
    seen = savedLocal.seen || {};
    history.replaceState(null, "", "/games/shopping/");
    await receive(savedLocal.room);
    return;
  }
  code = code || storage.get("last");
  const saved = code ? storage.get("room:" + code) : null;
  if (!saved) {
    const l = storage.get("local");
    if (l) {
      local = true;
      session = null;
      room = null;
      seen = l.seen || {};
      await receive(l.room);
      return;
    }
    show(view.nameForm("join", code || ""), "name");
    return;
  }
  session = { playerId: saved.playerId, token: saved.token };
  local = false;
  seen = saved.seen || {};
  try {
    const r = await request("get", { code }, session.token);
    history.replaceState(null, "", `/games/shopping/?room=${code}`);
    room = saved.snapshot || null;
    await receive(r.room);
    lost = false;
    render(true);
  } catch (e) {
    if (saved.snapshot?.status === "playing") {
      room = saved.snapshot;
      lost = true;
      render(true);
    } else {
      show(view.nameForm("join", code), "name");
      app.querySelector("#form-error").textContent = e.message;
    }
  }
}
app.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (e.target.id === "name-form") {
    await submitName(e.target);
    return;
  }
  if (e.target.id === "add-local") {
    const error = app.querySelector("#form-error");
    try {
      const name = nameOf(new FormData(e.target).get("name"));
      if (setup.some((x) => x.name.toLowerCase() === name.toLowerCase()))
        throw new GameError(
          "Add an initial or choose a different nickname.",
          400,
        );
      if (setup.length >= 6) return;
      setup.push({ id: crypto.randomUUID(), name });
      show(view.localSetup(setup), "setup");
      app.querySelector("[name=name]")?.focus();
    } catch (err) {
      error.textContent = err.message;
    }
  }
});
app.addEventListener(
  "toggle",
  (e) => {
    if (e.target.id === "shopping-kit") kitOpen = e.target.open;
  },
  true,
);
app.addEventListener("click", async (e) => {
  const card = e.target.closest("[data-card]");
  if (card) {
    if (lost) {
      toast("Reconnect or continue together on this device.");
      return;
    }
    if (busy) return;
    if (!local && room.viewer !== room.turn) {
      toast("Wait for your turn. Your basket will have its moment.");
      return;
    }
    if (room.resolveAt !== null) {
      toast("Take a moment to look at this item.");
      return;
    }
    await move("flip", { index: Number(card.dataset.card) });
    return;
  }
  const shopper = e.target.closest("[data-player]");
  if (shopper) {
    selected = Number(shopper.dataset.player);
    render();
    return;
  }
  const remove = e.target.closest("[data-remove]");
  if (remove) {
    setup.splice(Number(remove.dataset.remove), 1);
    show(view.localSetup(setup), "setup");
    return;
  }
  const action = e.target.closest("[data-action]")?.dataset.action;
  if (!action) return;
  if (action === "home") home();
  if (action === "leave") leave();
  if (action === "create") show(view.nameForm("create"), "name");
  if (action === "join") show(view.nameForm("join"), "name");
  if (action === "local-setup") {
    setup = [];
    show(view.localSetup(setup), "setup");
  }
  if (action === "local-start") await localStart();
  if (action === "resume") await resume();
  if (action === "rules")
    dialog(
      view.rules +
        '<div class="actions"><button class="button" data-cancel>Ready to shop</button></div>',
    );
  if (action === "copy") {
    try {
      await navigator.clipboard.writeText(shareLink());
      toast("Room link copied. Invite your shoppers.");
    } catch {
      toast("You can copy the room link shown below.");
    }
  }
  if (action === "start" || action === "replay") await move(action);
  if (action === "skip") {
    if (room.resolveAt !== null) {
      toast("Let this card finish before skipping a turn.");
      return;
    }
    await move("skip");
  }
  if (action === "retry") await poll();
  if (action === "my-list") {
    dialog(
      `<h2 id="dialog-title">${view.esc(room.players[local ? room.turn : room.viewer].name)}’s shopping</h2>${view.kit(room.players[local ? room.turn : room.viewer], items)}`,
    );
  }
  if (action === "continue-local") {
    epoch++;
    room = localContinuation(room, seen);
    history.replaceState(null, "", "/games/shopping/");
    local = true;
    lost = false;
    session = null;
    selected = room.turn;
    kitOpen = true;
    remember();
    render(true);
    toast(
      "Now playing together on this device. Your online room stays separate.",
    );
  }
});
app.addEventListener("keydown", (e) => {
  const card = e.target.closest("[data-card]");
  if (!card) return;
  const index = Number(card.dataset.card),
    columns = getComputedStyle(card.parentElement).gridTemplateColumns.split(
      " ",
    ).length;
  let next;
  if (e.key === "ArrowRight") next = Math.min(47, index + 1);
  if (e.key === "ArrowLeft") next = Math.max(0, index - 1);
  if (e.key === "ArrowDown") next = Math.min(47, index + columns);
  if (e.key === "ArrowUp") next = Math.max(0, index - columns);
  if (e.key === "Home") next = 0;
  if (e.key === "End") next = 47;
  if (next !== undefined) {
    e.preventDefault();
    app
      .querySelectorAll("[data-card]")
      .forEach((x) => (x.tabIndex = Number(x.dataset.card) === next ? 0 : -1));
    app.querySelector(`[data-card="${next}"]`)?.focus();
  }
});
setInterval(() => {
  if (local && room && settle(room)) {
    selected = room.turn;
    remember();
    render();
  }
}, 150);
setInterval(() => {
  if (!local) poll();
}, 1000);
window.addEventListener("online", () => {
  if (lost) poll();
});
async function boot() {
  try {
    const r = await fetch("./catalogue.json");
    if (!r.ok) throw 0;
    catalogue = await r.json();
    items = new Map(catalogue.map((x) => [x.id, x]));
    navigator.serviceWorker
      ?.register("./sw.js", { scope: "/games/shopping" })
      .catch(() => {});
    const code = new URLSearchParams(location.search)
      .get("room")
      ?.toUpperCase();
    if (code && /^[A-HJ-NP-Z2-9]{4}$/.test(code)) await resume(code);
    else if (storage.get("resumeLocal") && storage.get("lastMode") === "local")
      await resume();
    else home();
  } catch {
    show(
      '<section class="loading"><h1>The shop is taking a moment.</h1><p>Please reconnect and refresh this page to bring your pictures back.</p><a class="button" href="/games/library">All games</a></section>',
      "error",
    );
  }
}
boot();
