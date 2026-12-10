const SUPABASE_SDK_URL = "https://esm.sh/@supabase/supabase-js@2";
const SUPABASE_URL = "https://xkydfgunafxfuzsggmca.supabase.co";
const SUPABASE_KEY = "sb_publishable_Hn6Qc_n6DvgL03TiIKco8g_GZx2YdNO";
const POLL_MS = 1200;

(function () {
  "use strict";

  const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const FLIP_BACK_DELAY = 950;
  const MAX_CATEGORIES = 3;

  let GAMEDATA = null;
  let LOGO_URI = "";
  let db = null;
  let myId = null;
  let localMode = false;

  let currentUnsub = null;
  let currentCode = null;
  let revertTimer = null;
  let localPlayerName = "";

  const app = document.getElementById("app");

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function toast(msg) {
    let el = document.querySelector(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function randomCode() {
    let s = "";
    for (let i = 0; i < 4; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    return s;
  }

  function randomId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Math.random().toString(36).slice(2) + Date.now();
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ---------- store abstraction: wraps a Supabase row (polled), or a local in-memory room ----------
  function createRoomStore(code) {
    if (db) {
      async function fetchData() {
        const { data: row, error } = await db.from("memory_rooms").select("data").eq("code", code).maybeSingle();
        if (error) { console.warn("supabase get failed", error); return null; }
        return row ? row.data : null;
      }
      return {
        online: true,
        get: fetchData,
        async set(data) {
          const { error } = await db.from("memory_rooms").upsert({ code, data, updated_at: new Date().toISOString() });
          if (error) console.warn("supabase set failed", error);
        },
        async update(partial) {
          const current = (await fetchData()) || {};
          const merged = Object.assign({}, current, partial);
          const { error } = await db.from("memory_rooms").upsert({ code, data: merged, updated_at: new Date().toISOString() });
          if (error) console.warn("supabase update failed", error);
        },
        subscribe(cb) {
          let stopped = false;
          let last = null;
          const tick = async () => {
            if (stopped) return;
            const data = await fetchData();
            if (!stopped && JSON.stringify(data) !== last) {
              last = JSON.stringify(data);
              cb(data);
            }
          };
          tick();
          const id = setInterval(tick, POLL_MS);
          return () => { stopped = true; clearInterval(id); };
        }
      };
    }
    if (!window.__localRooms) window.__localRooms = {};
    if (!window.__localRooms[code]) window.__localRooms[code] = { data: null, subs: [] };
    const room = window.__localRooms[code];
    return {
      online: false,
      async get() {
        return room.data;
      },
      async set(data) {
        room.data = data;
        room.subs.forEach((fn) => fn(room.data));
      },
      async update(partial) {
        room.data = Object.assign({}, room.data, partial);
        room.subs.forEach((fn) => fn(room.data));
      },
      subscribe(cb) {
        room.subs.push(cb);
        cb(room.data);
        return () => {
          room.subs = room.subs.filter((f) => f !== cb);
        };
      }
    };
  }

  // ---------- game construction ----------
  // Pairs store only { cat, idx } — every player already has the full
  // gamedata.json locally, so re-sending word text + base64 images through
  // the synced room row would bloat every write/poll for no reason.
  function buildPairs(categoryKeys) {
    const pairs = [];
    categoryKeys.forEach((key) => {
      const cat = GAMEDATA.categories[key];
      cat.items.forEach((item, idx) => {
        pairs.push({ cat: key, idx });
      });
    });
    return pairs;
  }

  function pairItem(pair) {
    return GAMEDATA.categories[pair.cat].items[pair.idx];
  }

  function buildCards(pairCount) {
    const cards = [];
    for (let i = 0; i < pairCount; i++) {
      cards.push({ pairIndex: i, type: "img" });
      cards.push({ pairIndex: i, type: "word" });
    }
    return shuffle(cards);
  }

  async function createRoom(categoryKeys, hostName) {
    const code = randomCode();
    const words = buildPairs(categoryKeys);
    const cards = buildCards(words.length);
    const store = createRoomStore(code);
    const data = {
      categories: categoryKeys,
      words,
      cards,
      cardState: cards.map(() => "hidden"),
      flipped: [],
      flippedAt: 0,
      players: { [myId]: { name: hostName, score: 0 } },
      order: [myId],
      turnIdx: 0,
      status: "lobby",
      hostId: myId,
      updatedAt: Date.now()
    };
    await store.set(data);
    return code;
  }

  async function joinRoom(code, name) {
    const store = createRoomStore(code);
    const data = await store.get();
    if (!data) return { ok: false, reason: "notfound" };
    if (!data.players[myId]) {
      const players = Object.assign({}, data.players, { [myId]: { name, score: 0 } });
      const order = data.order.includes(myId) ? data.order : data.order.concat([myId]);
      await store.update({ players, order });
    }
    return { ok: true };
  }

  function allMatched(cardState) {
    return cardState.every((s) => s === "matched");
  }

  async function resolveMismatchIfStale(store) {
    const data = await store.get();
    if (!data || data.flipped.length !== 2) return;
    if (Date.now() - (data.flippedAt || 0) < FLIP_BACK_DELAY) return;
    const a = data.cards[data.flipped[0]];
    const b = data.cards[data.flipped[1]];
    const isMatch = a.pairIndex === b.pairIndex && a.type !== b.type;
    if (isMatch) return;
    const cardState = data.cardState.slice();
    cardState[data.flipped[0]] = "hidden";
    cardState[data.flipped[1]] = "hidden";
    const nextTurn = (data.turnIdx + 1) % data.order.length;
    await store.update({ cardState, flipped: [], flippedAt: 0, turnIdx: nextTurn });
  }

  async function handleCardClick(store, data, pos) {
    const myTurnId = data.order[data.turnIdx % data.order.length];
    if (myTurnId !== myId) {
      toast("Poczekaj na swoją kolej ⏳");
      return;
    }
    if (data.status !== "playing") return;
    if (data.cardState[pos] !== "hidden") return;
    if (data.flipped.length >= 2) return;

    const cardState = data.cardState.slice();
    cardState[pos] = "flipped";
    const flipped = data.flipped.concat([pos]);

    if (flipped.length < 2) {
      await store.update({ cardState, flipped, flippedAt: Date.now() });
      return;
    }

    const a = data.cards[flipped[0]];
    const b = data.cards[flipped[1]];
    const isMatch = a.pairIndex === b.pairIndex && a.type !== b.type;

    if (isMatch) {
      cardState[flipped[0]] = "matched";
      cardState[flipped[1]] = "matched";
      const players = JSON.parse(JSON.stringify(data.players));
      players[myId].score = (players[myId].score || 0) + 1;
      const done = allMatched(cardState);
      await store.update({
        cardState,
        flipped: [],
        flippedAt: 0,
        players,
        status: done ? "done" : "playing"
      });
    } else {
      await store.update({ cardState, flipped, flippedAt: Date.now() });
      clearTimeout(revertTimer);
      revertTimer = setTimeout(() => resolveMismatchIfStale(store), FLIP_BACK_DELAY + 80);
    }
  }

  async function skipTurn(store, data) {
    const nextTurn = (data.turnIdx + 1) % data.order.length;
    const cardState = data.cardState.slice();
    data.flipped.forEach((p) => {
      if (cardState[p] === "flipped") cardState[p] = "hidden";
    });
    await store.update({ turnIdx: nextTurn, flipped: [], flippedAt: 0, cardState });
  }

  async function restartRoom(store, data) {
    const words = buildPairs(data.categories);
    const cards = buildCards(words.length);
    const players = {};
    Object.keys(data.players).forEach((id) => {
      players[id] = { name: data.players[id].name, score: 0 };
    });
    await store.update({
      words,
      cards,
      cardState: cards.map(() => "hidden"),
      flipped: [],
      flippedAt: 0,
      players,
      turnIdx: 0,
      status: "playing"
    });
  }

  // ---------- rendering ----------
  function setView(html) {
    app.innerHTML = html;
  }

  function topbarHtml(subtitle) {
    return `
    <div class="topbar">
      <div class="brand">
        <img src="${LOGO_URI}" alt="uNick Academy">
        <span>Memory online</span>
      </div>
      ${subtitle ? `<div style="font-weight:700;color:#5a5447;font-size:0.9rem">${esc(subtitle)}</div>` : ""}
    </div>`;
  }

  function goHome() {
    teardownSubscription();
    location.hash = "";
    renderHome();
  }

  function teardownSubscription() {
    if (currentUnsub) {
      try { currentUnsub(); } catch (e) {}
      currentUnsub = null;
    }
    clearTimeout(revertTimer);
    currentCode = null;
  }

  function renderHome(prefillCode) {
    const offlineNote = !db
      ? `<div class="note-box">
          Grasz w <strong>trybie lokalnym</strong> (na jednym urządzeniu) — serwer gry jest chwilowo
          niedostępny. Nadal możesz zagrać na zmianę z kolegą/koleżanką przy jednym ekranie.
        </div>`
      : "";

    setView(`
      ${topbarHtml()}
      <div class="screen">
        <div class="hero">
          <h1>Memory z fiszkami uNick Academy 🧠</h1>
          <p>Dopasuj obrazek do słówka. Graj ze znajomymi online albo przy jednym ekranie.</p>
        </div>
        ${offlineNote}
        <div class="home-actions">
          <div class="action-card">
            <div class="emoji">🎮</div>
            <h3>Stwórz grę</h3>
            <p>Wybierz kategorię i zaproś innych kodem pokoju.</p>
            <button class="btn-primary" id="btn-create">Stwórz grę</button>
          </div>
          <div class="action-card">
            <div class="emoji">🔑</div>
            <h3>Dołącz do gry</h3>
            <p>Wpisz 4-znakowy kod pokoju od nauczyciela.</p>
            <div class="field" style="width:100%">
              <input type="text" id="join-code" maxlength="4" placeholder="np. AB3D" style="text-transform:uppercase;text-align:center;font-weight:800;letter-spacing:0.2em" value="${esc(prefillCode || "")}">
            </div>
            <button class="btn-secondary" id="btn-join">Dołącz</button>
          </div>
        </div>
      </div>
      <footer class="credit">uNick Academy · fiszki do nauki angielskiego</footer>
    `);

    document.getElementById("btn-create").onclick = () => renderSetup();
    document.getElementById("btn-join").onclick = () => {
      const code = document.getElementById("join-code").value.trim().toUpperCase();
      if (code.length !== 4) { toast("Podaj 4-znakowy kod pokoju"); return; }
      renderNamePrompt("join", code);
    };
    const codeInput = document.getElementById("join-code");
    codeInput.addEventListener("input", () => {
      codeInput.value = codeInput.value.toUpperCase().slice(0, 4);
    });
    if (prefillCode) renderNamePrompt("join", prefillCode);
  }

  function renderSetup() {
    const cats = Object.keys(GAMEDATA.categories);
    let selected = [cats[0]];

    function catChip(key) {
      const cat = GAMEDATA.categories[key];
      const img = `data:image/png;base64,${cat.items[0].img}`;
      const sel = selected.includes(key) ? "selected" : "";
      return `<div class="cat-chip ${sel}" data-cat="${esc(key)}">
        <img src="${img}" alt="">
        <span>${esc(cat.label)}</span>
      </div>`;
    }

    setView(`
      ${topbarHtml()}
      <div class="screen">
        <div class="panel">
          <h2>Wybierz kategorie (max ${MAX_CATEGORIES})</h2>
          <p class="cat-hint">Każda kategoria dodaje 4 pary kart (8 kart na planszy).</p>
          <div class="category-grid" id="cat-grid">
            ${cats.map(catChip).join("")}
          </div>
          <div class="row center">
            <button class="btn-ghost" id="btn-back">← Wróć</button>
            <button class="btn-primary" id="btn-next">Dalej →</button>
          </div>
        </div>
      </div>
    `);

    function refreshChips() {
      document.querySelectorAll(".cat-chip").forEach((el) => {
        el.classList.toggle("selected", selected.includes(el.dataset.cat));
      });
    }

    document.getElementById("cat-grid").addEventListener("click", (e) => {
      const chip = e.target.closest(".cat-chip");
      if (!chip) return;
      const key = chip.dataset.cat;
      if (selected.includes(key)) {
        selected = selected.filter((k) => k !== key);
      } else {
        if (selected.length >= MAX_CATEGORIES) {
          toast(`Możesz wybrać maksymalnie ${MAX_CATEGORIES} kategorie`);
          return;
        }
        selected = selected.concat([key]);
      }
      refreshChips();
    });

    document.getElementById("btn-back").onclick = goHome;
    document.getElementById("btn-next").onclick = () => {
      if (selected.length === 0) { toast("Wybierz przynajmniej jedną kategorię"); return; }
      renderNamePrompt("create", null, selected);
    };
  }

  function renderNamePrompt(mode, code, categories) {
    setView(`
      ${topbarHtml()}
      <div class="screen">
        <div class="panel">
          <h2>${mode === "create" ? "Jak masz na imię?" : `Dołączasz do pokoju ${esc(code)}`}</h2>
          <div class="field">
            <label for="name-input">Twoje imię</label>
            <input type="text" id="name-input" maxlength="18" placeholder="np. Zosia" value="${esc(localPlayerName)}">
          </div>
          <div class="row">
            <button class="btn-ghost" id="btn-back">← Wróć</button>
            <button class="btn-primary" id="btn-go">${mode === "create" ? "Stwórz pokój" : "Dołącz"}</button>
          </div>
        </div>
      </div>
    `);
    const input = document.getElementById("name-input");
    input.focus();
    document.getElementById("btn-back").onclick = () => (mode === "create" ? renderSetup() : goHome());
    const go = async () => {
      const name = input.value.trim().slice(0, 18) || "Gracz";
      localPlayerName = name;
      if (mode === "create") {
        const c = await createRoom(categories, name);
        enterRoom(c);
      } else {
        const res = await joinRoom(code, name);
        if (!res.ok) { toast("Nie znaleziono pokoju o tym kodzie"); return; }
        enterRoom(code);
      }
    };
    document.getElementById("btn-go").onclick = go;
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  }

  function enterRoom(code) {
    teardownSubscription();
    currentCode = code;
    location.hash = code;
    const store = createRoomStore(code);
    currentUnsub = store.subscribe((data) => {
      if (!data) {
        setView(`${topbarHtml()}<div class="screen"><div class="panel"><h2>Pokój zniknął</h2><p>Ten pokój gry już nie istnieje.</p><button class="btn-primary" id="btn-home">Strona główna</button></div></div>`);
        const b = document.getElementById("btn-home");
        if (b) b.onclick = goHome;
        return;
      }
      renderRoom(store, data);
    });
  }

  function playerListHtml(data) {
    const order = data.order;
    const turnId = order[data.turnIdx % order.length];
    const rows = order.map((id) => {
      const p = data.players[id] || { name: "?", score: 0 };
      const isMe = id === myId ? "me" : "";
      const isTurn = id === turnId ? "turn" : "";
      return `<li class="${isMe} ${isTurn}">
        <span class="name">${esc(p.name)}</span>
        <span class="score-pill">${p.score || 0}</span>
      </li>`;
    }).join("");
    return `<ul class="player-list">${rows}</ul>`;
  }

  function renderRoom(store, data) {
    if (data.status === "lobby") return renderLobby(store, data);
    if (data.status === "playing") return renderBoard(store, data);
    if (data.status === "done") return renderResults(store, data);
  }

  function renderLobby(store, data) {
    const isHost = data.hostId === myId;
    const link = location.origin + location.pathname + "#" + currentCode;
    setView(`
      ${topbarHtml("Poczekalnia")}
      <div class="screen">
        <div class="panel">
          <h2>Kod pokoju</h2>
          <div class="room-code-display">${esc(currentCode)}</div>
          <div class="row center">
            <button class="btn-secondary" id="btn-copy">Kopiuj link do pokoju</button>
          </div>
        </div>
        <div class="panel">
          <h2>Gracze (${data.order.length})</h2>
          ${playerListHtml(data)}
        </div>
        ${isHost ? `
        <div class="row center">
          <button class="btn-primary" id="btn-start" ${data.order.length < 1 ? "disabled" : ""}>Rozpocznij grę ▶</button>
        </div>` : `<p style="text-align:center;color:#5a5447">Czekasz, aż host rozpocznie grę…</p>`}
        <div class="row center" style="margin-top:0.5rem">
          <button class="btn-ghost" id="btn-leave">Opuść pokój</button>
        </div>
      </div>
    `);
    const copyBtn = document.getElementById("btn-copy");
    if (copyBtn) copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(link);
        toast("Skopiowano link!");
      } catch (e) {
        toast("Nie udało się skopiować — przekaż kod: " + currentCode);
      }
    };
    const startBtn = document.getElementById("btn-start");
    if (startBtn) startBtn.onclick = () => store.update({ status: "playing" });
    document.getElementById("btn-leave").onclick = goHome;
  }

  function renderBoard(store, data) {
    const order = data.order;
    const turnId = order[data.turnIdx % order.length];
    const isMyTurn = turnId === myId;
    const isHost = data.hostId === myId;
    const myTurnName = (data.players[turnId] || {}).name || "?";

    const cardsHtml = data.cards.map((c, pos) => {
      const state = data.cardState[pos];
      const item = pairItem(data.words[c.pairIndex]);
      let front = "";
      if (c.type === "img") {
        front = `<img src="data:image/png;base64,${item.img}" alt="">`;
      } else {
        front = `<span class="word">${esc(item.word)}</span>`;
      }
      const cls = ["card"];
      if (state === "flipped" || state === "matched") cls.push("flipped");
      if (state === "matched") cls.push("matched");
      if (!isMyTurn || state !== "hidden") cls.push("disabled");
      return `<div class="${cls.join(" ")}" data-pos="${pos}">
        <div class="card-inner">
          <div class="card-face card-back"><img src="${LOGO_URI}" alt=""></div>
          <div class="card-face card-front">${front}</div>
        </div>
      </div>`;
    }).join("");

    setView(`
      ${topbarHtml("Kod: " + currentCode)}
      <div class="screen">
        <div class="turn-banner ${isMyTurn ? "my-turn" : ""}">
          ${isMyTurn ? "Twoja kolej! Wybierz kartę 🎯" : `Kolej: ${esc(myTurnName)}`}
        </div>
        <div class="board">${cardsHtml}</div>
        <div class="panel">
          <h2>Wyniki</h2>
          ${playerListHtml(data)}
        </div>
        ${isHost ? `<div class="row center"><button class="btn-ghost" id="btn-skip">Pomiń turę (gdy ktoś zniknął)</button></div>` : ""}
      </div>
    `);

    document.querySelectorAll(".board .card").forEach((el) => {
      el.addEventListener("click", () => {
        if (el.classList.contains("disabled")) return;
        handleCardClick(store, data, parseInt(el.dataset.pos, 10));
      });
    });
    const skipBtn = document.getElementById("btn-skip");
    if (skipBtn) skipBtn.onclick = () => skipTurn(store, data);
  }

  function renderResults(store, data) {
    const isHost = data.hostId === myId;
    const ranked = data.order
      .map((id) => ({ id, ...data.players[id] }))
      .sort((a, b) => (b.score || 0) - (a.score || 0));
    const medals = ["🥇", "🥈", "🥉"];
    const rows = ranked.map((p, i) => `<li>
      <span class="medal">${medals[i] || "🎖️"}</span>
      <span>${esc(p.name)}</span>
      <span class="score-pill">${p.score || 0}</span>
    </li>`).join("");

    setView(`
      ${topbarHtml("Koniec gry")}
      <div class="screen">
        <div class="hero"><h1>Brawo! 🎉</h1><p>Wszystkie pary dopasowane.</p></div>
        <div class="panel"><h2>Wyniki końcowe</h2><ul class="result-list">${rows}</ul></div>
        <div class="row center">
          ${isHost ? `<button class="btn-primary" id="btn-again">Zagraj ponownie</button>` : ""}
          <button class="btn-secondary" id="btn-home">Strona główna</button>
        </div>
      </div>
    `);
    const again = document.getElementById("btn-again");
    if (again) again.onclick = () => restartRoom(store, data);
    document.getElementById("btn-home").onclick = goHome;
  }

  function getOrCreatePlayerId() {
    try {
      let id = localStorage.getItem("unick-memory-player-id");
      if (!id) {
        id = "p-" + randomId();
        localStorage.setItem("unick-memory-player-id", id);
      }
      return id;
    } catch (e) {
      return "p-" + randomId();
    }
  }

  async function initSupabase() {
    try {
      const mod = await import(SUPABASE_SDK_URL);
      const client = mod.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: false }
      });
      return { client, uid: getOrCreatePlayerId() };
    } catch (e) {
      console.warn("Supabase init failed — running in local mode.", e);
      return null;
    }
  }

  // ---------- boot ----------
  async function boot() {
    try {
      const res = await fetch("/games/gamedata.json");
      GAMEDATA = await res.json();
      LOGO_URI = `data:image/png;base64,${GAMEDATA.logo}`;
      const bootLogo = document.getElementById("boot-logo");
      if (bootLogo) bootLogo.src = LOGO_URI;
    } catch (e) {
      setView(`<div class="screen"><div class="panel"><h2>Błąd ładowania</h2><p>Nie udało się wczytać danych gry. Odśwież stronę.</p></div></div>`);
      return;
    }

    const sb = await initSupabase();
    if (sb) {
      db = sb.client;
      myId = sb.uid;
      localMode = false;
    } else {
      db = null;
      localMode = true;
      myId = "local-" + randomId();
    }

    const hashCode = (location.hash || "").replace("#", "").toUpperCase();
    if (hashCode.length === 4 && db) {
      renderHome(hashCode);
    } else {
      renderHome();
    }
  }

  boot();
})();
