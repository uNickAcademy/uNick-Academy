import { request, GameError } from "./api.mjs";
import * as view from "./views.mjs";
const app = document.querySelector("#app"),
  toastNode = document.querySelector("#toast");
let room = null,
  session = null,
  screen = "home",
  showKey = false,
  selected = null,
  busy = false,
  polling = false,
  lost = false,
  epoch = 0,
  lastDraw = "",
  lastRole = "",
  toastTimer;
let info = { wordCount: 192, multipleMeanings: 181 };
const storage = {
  get(key) {
    try {
      return JSON.parse(localStorage.getItem("unick-signals-v1:" + key));
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem("unick-signals-v1:" + key, JSON.stringify(value));
    } catch {}
  },
  remove(key) {
    try {
      localStorage.removeItem("unick-signals-v1:" + key);
    } catch {}
  },
};
const isHost = () => room && session && room.hostId === session.playerId;
const shareLink = () => {
  const url = new URL("/games/signals/", location.origin);
  url.searchParams.set("room", room.code);
  return url.href;
};
function toast(message) {
  toastNode.textContent = message;
  toastNode.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastNode.classList.remove("show"), 3700);
}
function show(html, nextScreen) {
  app.innerHTML = html;
  screen = nextScreen;
  app.focus({ preventScroll: true });
  scrollTo({ top: 0, behavior: "instant" });
  lastDraw = "";
}
function home() {
  epoch++;
  room = null;
  session = null;
  selected = null;
  lost = false;
  busy = false;
  lastRole = "";
  history.replaceState(null, "", "/games/signals/");
  show(view.home(info, storage.get("last")), "home");
}
function form(mode, code = "") {
  show(view.nameForm(mode, code), "name");
}
function remember() {
  storage.set(room.code, session);
  storage.set("last", room.code);
}
function name(value) {
  const result = String(value || "")
    .normalize("NFKC")
    .replace(/[\p{C}]/gu, "")
    .trim();
  if (!result || [...result].length > 24)
    throw new GameError(
      "Use a first name or nickname with 1 to 24 characters.",
      400,
    );
  return result;
}
function openDialog(html, onConfirm) {
  const opener = document.activeElement;
  const dialog = document.createElement("dialog");
  dialog.className = "dialog";
  dialog.setAttribute("aria-labelledby", "dialog-title");
  dialog.innerHTML = `<button class="close" aria-label="Close dialog">×</button>${html}`;
  document.body.append(dialog);
  dialog.querySelector(".close").onclick = () => dialog.close();
  dialog
    .querySelector("[data-cancel]")
    ?.addEventListener("click", () => dialog.close());
  dialog.querySelector("[data-confirm]")?.addEventListener("click", () => {
    dialog.close();
    onConfirm?.();
  });
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (opener?.isConnected) opener.focus();
  });
  dialog.showModal();
}
function leave() {
  if (!room || ["won", "lost"].includes(room.status)) {
    home();
    return;
  }
  openDialog(
    '<h2 id="dialog-title">Leave this screen?</h2><p>Your room stays open. Use its link on this browser to return with your private key.</p><div class="actions"><button class="button secondary" data-cancel>Keep playing</button><button class="button" data-confirm>Game home</button></div>',
    home,
  );
}
function render(force = false) {
  if (!room) return;
  const signature = JSON.stringify([
    room.version,
    room.round,
    room.status,
    room.phase,
    lost,
    showKey,
    selected,
  ]);
  if (signature === lastDraw && !force) return;
  const role = `${room.round}:${room.phase}:${room.clueBy}`;
  if (role !== lastRole) {
    selected = null;
    showKey =
      room.status === "playing" &&
      room.phase === "clue" &&
      room.clueBy === room.viewer;
    lastRole = role;
  }
  const focused = document.activeElement?.dataset.card;
  const clueForm = document.querySelector("#clue-form");
  const draft = clueForm
    ? {
        word: clueForm.elements.word.value,
        count: clueForm.elements.count.value,
      }
    : null;
  if (room.status === "lobby")
    show(view.lobby(room, isHost(), shareLink(), lost), "lobby");
  else if (room.status === "briefing") {
    const expanded = (
      screen === "briefing"
        ? [...document.querySelectorAll("[data-review][open]")]
        : []
    ).map((el) => el.dataset.review);
    const active = document.activeElement;
    const focusedReview = active?.closest("[data-review]")?.dataset.review;
    const readyFocused = active?.dataset.action === "ready";
    const sameScreen = screen === "briefing",
      top = scrollY;
    app.innerHTML = view.briefing(room, lost);
    screen = "briefing";
    for (const index of expanded)
      app.querySelector(`[data-review="${index}"]`)?.setAttribute("open", "");
    if (sameScreen) {
      if (focusedReview !== undefined)
        app
          .querySelector(`[data-review="${focusedReview}"] summary`)
          ?.focus({ preventScroll: true });
      else if (readyFocused)
        app
          .querySelector(
            room.ready[room.viewer]
              ? "[data-ready-status]"
              : '[data-action="ready"]',
          )
          ?.focus({ preventScroll: true });
      scrollTo({ top, behavior: "instant" });
    } else {
      app.focus({ preventScroll: true });
      scrollTo({ top: 0, behavior: "instant" });
    }
  } else if (["won", "lost"].includes(room.status))
    show(view.results(room, isHost(), lost), "results");
  else {
    const previousScreen = screen;
    app.innerHTML = view.game(room, showKey, selected, isHost(), lost);
    screen = "playing";
    if (previousScreen !== "playing") {
      app.focus({ preventScroll: true });
      scrollTo({ top: 0, behavior: "instant" });
    }
    if (focused !== undefined) {
      const card = app.querySelector(`[data-card="${focused}"]`);
      if (card) {
        app.querySelectorAll("[data-card]").forEach((el) => (el.tabIndex = -1));
        card.tabIndex = 0;
        card.focus({ preventScroll: true });
      }
    }
  }
  if (draft && document.querySelector("#clue-form")) {
    const form = document.querySelector("#clue-form");
    form.elements.word.value = draft.word;
    form.elements.count.value = draft.count;
  }
  lastDraw = JSON.stringify([
    room.version,
    room.round,
    room.status,
    room.phase,
    lost,
    showKey,
    selected,
  ]);
}
async function submitName(formNode) {
  if (busy) return;
  let input;
  const data = new FormData(formNode);
  const mode = formNode.dataset.mode;
  const error = document.querySelector("#form-error");
  try {
    input = {
      name: name(data.get("name")),
      turnLimit: Number(data.get("turnLimit") || 9),
      code: String(data.get("code") || "")
        .trim()
        .toUpperCase(),
    };
  } catch (e) {
    error.textContent = e.message;
    return;
  }
  busy = true;
  const button = formNode.querySelector("button");
  button.disabled = true;
  button.textContent = "Preparing your room…";
  const captured = ++epoch;
  try {
    const saved = mode === "join" ? storage.get(input.code) : null;
    const result = await request(
      mode === "create" ? "create" : "join",
      input,
      saved?.token || "",
    );
    if (captured !== epoch) return;
    room = result.room;
    session = { playerId: result.playerId, token: result.token };
    remember();
    history.replaceState(null, "", shareLink());
    lost = false;
    render(true);
  } catch (e) {
    error.textContent = e.message;
  } finally {
    busy = false;
    if (button.isConnected) {
      button.disabled = false;
      button.textContent =
        mode === "create" ? "Create my room →" : "Join the room →";
    }
  }
}
async function move(command, input = {}) {
  if (busy || lost) return;
  busy = true;
  epoch++;
  const button =
    app.querySelector(
      `[data-action="${command === "guess" ? "confirm" : command}"]`,
    ) || document.querySelector("#clue-form button");
  if (button) button.disabled = true;
  try {
    const result = await request(
      command,
      {
        code: room.code,
        round: room.round,
        ...(["start", "replay"].includes(command) ? { preflight: true } : {}),
        ...input,
      },
      session.token,
    );
    room = result.room;
    selected = null;
    lost = false;
    render();
    if (command === "guess" && room.status === "playing") {
      const last = room.lastGuess;
      if (last)
        toast(
          `${room.board[last.index].word}: ${last.result === "g" ? "a connection found." : last.result === "n" ? "neutral. Your roles have switched." : "a danger word."}`,
        );
    }
  } catch (e) {
    if (!e.status || e.status >= 500) {
      lost = true;
      render(true);
    } else {
      const error = document.querySelector("#clue-error");
      if (command === "clue" && error) error.textContent = e.message;
      else toast(e.message);
    }
  } finally {
    busy = false;
    if (button?.isConnected) button.disabled = false;
  }
}
async function poll() {
  if (!room || busy || polling) return;
  polling = true;
  const captured = epoch;
  try {
    const result = await request("get", { code: room.code }, session.token);
    if (captured !== epoch) return;
    room = result.room;
    const wasLost = lost;
    lost = false;
    render(wasLost);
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
async function rejoin(code) {
  const saved = storage.get(code);
  if (!saved) {
    form("join", code);
    return;
  }
  try {
    const result = await request("get", { code }, saved.token);
    room = result.room;
    session = saved;
    lost = false;
    history.replaceState(null, "", shareLink());
    render(true);
  } catch (e) {
    form("join", code);
    document.querySelector("#form-error").textContent = e.message;
  }
}
app.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (event.target.id === "name-form") {
    await submitName(event.target);
    return;
  }
  if (event.target.id === "clue-form") {
    const data = new FormData(event.target);
    const word = String(data.get("word") || "").trim();
    if (!/^[a-z]+(?:[-'][a-z]+)*$/i.test(word)) {
      document.querySelector("#clue-error").textContent =
        "Use one English word, without spaces or numbers.";
      return;
    }
    await move("clue", { word, count: Number(data.get("count")) });
  }
});
app.addEventListener("click", async (event) => {
  const card = event.target.closest("[data-card]");
  if (card) {
    if (lost) {
      toast("We’ll reconnect before your next move.");
      return;
    }
    if (busy) return;
    const canGuess =
      room.phase === "sudden" ||
      (room.phase === "guess" && room.clueBy !== room.viewer);
    if (!canGuess) {
      toast(
        room.phase === "clue" && room.clueBy === room.viewer
          ? "Your partner will guess. Give them one English clue."
          : "Your partner is playing. Take a moment to look at the connections.",
      );
      return;
    }
    const index = Number(card.dataset.card);
    if (
      room.found.includes(index) ||
      room.misses[1 - room.viewer].includes(index)
    ) {
      toast("This word has already been found or ruled out for your guesses.");
      return;
    }
    selected = selected === index ? null : index;
    const previousFocus = index;
    const scroll = scrollY;
    render();
    const focus = app.querySelector(`[data-card="${previousFocus}"]`);
    focus?.focus({ preventScroll: true });
    scrollTo({ top: scroll, behavior: "instant" });
    return;
  }
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (!action) return;
  if (action === "home") home();
  if (action === "leave") leave();
  if (action === "create") form("create");
  if (action === "join") form("join");
  if (action === "rules")
    openDialog(
      view.rules +
        '<div class="actions"><button class="button" data-cancel>Ready to connect</button></div>',
    );
  if (action === "rejoin") await rejoin(storage.get("last"));
  if (action === "key") {
    showKey = !showKey;
    const top = scrollY;
    render();
    app.querySelector('[data-action="key"]')?.focus({ preventScroll: true });
    scrollTo({ top, behavior: "instant" });
  }
  if (action === "copy") {
    try {
      await navigator.clipboard.writeText(shareLink());
      toast("Room link copied. Invite your partner.");
    } catch {
      toast("You can copy the room link shown below.");
    }
  }
  if (action === "start" || action === "replay" || action === "ready")
    await move(action);
  if (action === "confirm" && selected !== null)
    await move("guess", { index: selected });
  if (action === "end") await move("end");
  if (action === "retry") await poll();
  if (action === "finish")
    openDialog(
      '<h2 id="dialog-title">Finish and explore the words?</h2><p>This ends the current mission for both players and opens the meanings, examples and both keys.</p><div class="actions"><button class="button secondary" data-cancel>Keep playing</button><button class="button" data-confirm>End and review</button></div>',
      () => move("finish"),
    );
});
app.addEventListener("keydown", (event) => {
  const card = event.target.closest("[data-card]");
  if (!card) return;
  const index = Number(card.dataset.card);
  const columns = getComputedStyle(
    card.parentElement,
  ).gridTemplateColumns.split(" ").length;
  let next;
  if (event.key === "ArrowRight") next = Math.min(24, index + 1);
  if (event.key === "ArrowLeft") next = Math.max(0, index - 1);
  if (event.key === "ArrowDown") next = Math.min(24, index + columns);
  if (event.key === "ArrowUp") next = Math.max(0, index - columns);
  if (event.key === "Home") next = 0;
  if (event.key === "End") next = 24;
  if (next !== undefined) {
    event.preventDefault();
    app
      .querySelectorAll("[data-card]")
      .forEach(
        (el) => (el.tabIndex = Number(el.dataset.card) === next ? 0 : -1),
      );
    app.querySelector(`[data-card="${next}"]`).focus();
  }
});
window.addEventListener("online", () => {
  if (lost) poll();
});
setInterval(() => {
  if (!lost || Date.now() % 3000 < 1100) poll();
}, 1000);
async function boot() {
  try {
    const response = await fetch("./deck-info.json");
    if (response.ok) info = await response.json();
  } catch {}
  const code = new URLSearchParams(location.search).get("room")?.toUpperCase();
  if (code && /^[A-HJ-NP-Z2-9]{4}$/.test(code)) {
    await rejoin(code);
  } else home();
}
boot();
