export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const button = (action, label, secondary = false) =>
  `<button class="button${secondary ? " secondary" : ""}" data-action="${action}">${label}</button>`;
export const connection = () =>
  '<div class="connection" role="status"><strong>Reconnecting. Your mission is safely on hold here.</strong>We’ll check your room before your next move. Your private key stays yours.<div><button class="button small secondary" data-action="retry">Try again now</button></div></div>';
export function home(info, lastCode) {
  return `<section class="hero"><div><div class="eyebrow">A shared mission. A different perspective.</div><h1>Two minds.<br>One <em>connection.</em></h1><p class="lead">Read between the lines. Give a clue, find the link, and discover how much a single word can hold.</p><div class="hero-meta"><span class="tag level">B2+ English</span><span class="tag">2 players · Cooperative</span><span class="tag">About 15–25 minutes</span></div><div class="actions">${button("create", "Create a mission ↗")}${button("join", "Join a mission", true)}</div><p class="home-note">No accounts. Two separate screens. One English word at a time.</p>${lastCode ? `<button class="button text" data-action="rejoin">Return to room ${esc(lastCode)} →</button>` : ""}</div><div class="agent-art"><img class="agent-image" src="./assets/unickorn-secret-agent-768.webp" srcset="./assets/unickorn-secret-agent-480.webp 480w, ./assets/unickorn-secret-agent-768.webp 768w" sizes="(max-width: 540px) 85vw, 430px" alt="uNickorn in a navy secret-agent suit searching for clues with a magnifying glass" width="768" height="1152" fetchpriority="high"><span class="agent-clue clue-one" aria-hidden="true">CRANE</span><span class="agent-clue clue-two" aria-hidden="true">SHELL</span></div></section><section class="how-strip" aria-label="How Signals works"><div class="how-item"><span class="step">1</span><div><h3>Check the words together</h3><p>Explore meanings and examples for your 25 words. Both choose ready when you feel comfortable.</p></div></div><div class="how-item"><span class="step">2</span><div><h3>Two private perspectives</h3><p>You share a board. Your private key shows the targets your partner needs to find.</p></div></div><div class="how-item"><span class="step">3</span><div><h3>One clue. Several connections.</h3><p>Give an English clue and a number. Find 15 targets together and avoid the danger words.</p></div></div></section><div class="word-bank-note"><p><strong>${info.wordCount} original word cards.</strong> ${info.multipleMeanings} have more than one sense. The deck blends concrete things, places and people with useful everyday English and unexpected second meanings.</p><button class="button text" data-action="rules">How to play →</button></div>`;
}

export function vocabularyCards(room, revealKeys = false) {
  const entries = room.board.map((item, index) => ({ item, index }));
  if (!revealKeys)
    entries.sort((a, b) => a.item.word.localeCompare(b.item.word));
  return entries
    .map(
      ({ item, index }) =>
        `<details class="review-word" data-review="${index}"><summary><div>${esc(item.word)}<div class="sense-count">${item.senses.length === 1 ? "Everyday use" : item.senses.length + " meanings to explore"}</div></div></summary>${item.senses.map((sense, i) => `<div class="sense"><p>${item.senses.length > 1 ? "<strong>" + (i + 1) + ".</strong> " : ""}${esc(sense.meaning)}</p><p class="example">${esc(sense.example)}</p></div>`).join("")}${revealKeys ? `<div class="review-key-label">${room.players.map((player, side) => `${esc(player.name)}’s key: ${room.reviewKeys[side][index] === "g" ? "target" : room.reviewKeys[side][index] === "d" ? "danger" : "neutral"}`).join(" · ")}</div>` : ""}</details>`,
    )
    .join("");
}
export function briefing(room, lost) {
  const ready = room.ready.filter(Boolean).length,
    mine = room.ready[room.viewer];
  return `${roomHeader(room)}${lost ? connection() : ""}<section class="briefing-intro"><div><div class="eyebrow">A little preparation. Better connections.</div><h2>Meet your mission words.</h2><p>These are the exact 25 words you’ll play with. Open any word to check its meanings and examples. Talk through anything that feels new.</p></div><img src="./assets/unickorn-secret-agent-480.webp" alt="" width="120" height="180"></section><section class="briefing-ready" aria-label="Ready to play"><div><h3>Your vocabulary check</h3><p role="status" data-ready-status tabindex="-1">${ready} of 2 ready. ${mine ? "You’re ready. Your partner can take their time." : "Take your time, then let your partner know you’re ready."}</p></div><button class="button" data-action="ready" ${mine || lost ? "disabled" : ""}>${mine ? "Ready · waiting for your partner" : "I’m ready to play →"}</button></section><div class="briefing-players">${players(room)}</div><p class="helper">Your mission begins when you’re both ready. Your secret maps will appear then.</p><section class="review-grid briefing-words" aria-label="Your 25 mission words">${vocabularyCards(room)}</section>`;
}

export function nameForm(mode, code = "") {
  return `<button class="button text back" data-action="home">← Back</button><section class="form-panel"><div class="eyebrow">${mode === "create" ? "Set the scene" : "A place for your perspective"}</div><h2>${mode === "create" ? "Start a conversation." : "Join your partner."}</h2><p>${mode === "create" ? "A name, a room link and a shared mission." : "Enter your room code and a name for the game."}</p><form id="name-form" data-mode="${mode}">${mode === "join" ? `<label class="field"><span>Room code</span><input name="code" class="code-input" placeholder="AB2C" value="${esc(code)}" required minlength="4" maxlength="4" pattern="[A-Za-z2-9]{4}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>` : ""}<label class="field"><span>Your name</span><input name="name" placeholder="First name or nickname" required maxlength="24" autocomplete="nickname"></label>${mode === "create" ? '<fieldset><legend>Your pace</legend><div class="radio-pills"><label><input type="radio" name="turnLimit" value="9" checked> Standard · 9 turns</label><label><input type="radio" name="turnLimit" value="11"> Practice · 11 turns</label></div></fieldset>' : ""}<p id="form-error" class="form-error" role="alert"></p><button class="button full" type="submit">${mode === "create" ? "Create my room" : "Join the room"} →</button></form><p class="helper">Clues stay in English. Check the mission words and their meanings together before play begins.</p></section>`;
}
export function roomHeader(room) {
  return `<div class="room-title"><div><h1>Signals</h1><div class="room-info">Room <span class="room-code">${room.code}</span> · B2+ English · ${room.turnLimit} turns</div></div><div class="room-links"><button class="link-button" data-action="rules">How to play</button><button class="link-button" data-action="leave">Game home</button></div></div>`;
}
export function players(room) {
  return `<ul class="player-list">${room.players.map((player, i) => `<li class="player ${room.status === "playing" && room.clueBy === i ? "active" : ""}"><span class="avatar" aria-hidden="true">${esc([...player.name][0].toUpperCase())}</span><span class="player-name">${esc(player.name)}<small>${i === room.viewer ? "you" : room.status === "lobby" ? "your partner" : "partner"}${player.id === room.hostId ? " · host" : ""}</small></span>${room.status === "playing" ? `<span class="player-status">${room.phase === "sudden" ? "final chance" : room.clueBy === i ? "giving clues" : "guessing"}</span>` : ""}</li>`).join("")}</ul>`;
}
export function lobby(room, isHost, link, lost) {
  return `${roomHeader(room)}${lost ? connection() : ""}<section class="lobby-layout"><div class="panel"><div class="eyebrow">Your shared starting point</div><h2>Bring your other perspective.</h2><p class="helper">Invite your partner with this four-character code.</p><div class="invite-code" aria-label="Room code ${room.code.split("").join(" ")}">${room.code}</div><button class="button small secondary" data-action="copy">Copy room link ↗</button><a class="invite-link" href="${esc(link)}">${esc(link)}</a><p class="helper">Use separate screens. Each player receives their own private key.</p></div><div class="panel"><h3>Your partnership <span class="tag">${room.players.length} / 2</span></h3>${players(room)}${isHost ? `<div class="actions"><button class="button full" data-action="start" ${room.players.length !== 2 || lost ? "disabled" : ""}>${room.players.length === 2 ? "Review our words →" : "Waiting for your partner…"}</button></div>` : '<p class="helper" role="status">You’re in. Your host will open the vocabulary check when you’re both here.</p>'}<div class="lobby-how"><strong>One useful distinction</strong><p class="helper">Your key shows what <em>your partner</em> should guess. Your guesses are checked against <em>their</em> key.</p><ol><li>Green is a target to connect with your clue.</li><li>Neutral words end a guessing turn.</li><li>A danger word ends the mission for both of you.</li></ol></div></div></section>`;
}
export function stage(room) {
  const me = room.viewer,
    partner = room.players[1 - me],
    mine = room.clueBy === me,
    clue = room.clues.at(-1);
  let title, sub;
  if (room.phase === "sudden") {
    title = "Final chance. Make every connection count.";
    sub = "No new clues. Either player may guess. One miss ends the mission.";
  } else if (room.phase === "clue") {
    title = mine
      ? "Your turn to give a clue"
      : `${room.players[room.clueBy].name} is finding a connection`;
    sub = mine
      ? `Your key shows the targets ${partner.name} needs.`
      : "Look back at earlier clues while you wait.";
  } else {
    title = mine
      ? `${partner.name} is guessing`
      : "Your turn to make the connection";
    sub = `Clue: ${clue.word.toUpperCase()} · ${clue.count === 0 ? "0 — avoid this connection" : clue.count + " linked " + (clue.count === 1 ? "word" : "words")}`;
  }
  return { title, sub, mine };
}
export function boardCards(room, showKey, selected, focusIndex = 0) {
  const myMisses = room.misses[1 - room.viewer] || [];
  return room.board
    .map((item, index) => {
      const found = room.found.includes(index),
        ruledOut = myMisses.includes(index),
        dangerHit =
          room.lastGuess?.index === index && room.lastGuess.result === "d";
      const role = room.myKey[index];
      const classes = [
        "word-card",
        item.word.length > 11 ? "long" : "",
        showKey && !found ? "key-" + role : "",
        found ? "found" : "",
        ruledOut && !found ? "ruled-out" : "",
        selected === index ? "selected" : "",
        dangerHit ? "danger-hit" : "",
      ]
        .filter(Boolean)
        .join(" ");
      const keyLabel = showKey
        ? role === "g"
          ? "target for your partner"
          : role === "d"
            ? "danger in your key"
            : "neutral in your key"
        : "";
      return `<button class="${classes}" data-card="${index}" tabindex="${index === focusIndex ? 0 : -1}" aria-pressed="${selected === index}" aria-disabled="${found || ruledOut}" aria-label="${esc(item.word)}, position ${index + 1}${found ? ", found" : ruledOut ? ", ruled out for your guesses" : ""}${keyLabel ? ", " + keyLabel : ""}"><span class="word">${esc(item.word)}</span>${found ? '<span class="card-marker">✓ FOUND</span>' : ruledOut ? '<span class="card-marker">NOT FOR MY GUESSES</span>' : ""}${showKey && !found ? `<span class="key-symbol" aria-hidden="true">${role === "g" ? "+" : role === "d" ? "×" : "·"}</span>` : ""}</button>`;
    })
    .join("");
}
export function controls(room, selected, lost) {
  const mine = room.clueBy === room.viewer,
    clue = room.clues.at(-1);
  let html;
  if (room.phase === "clue" && mine)
    html = `<h3>Find a connection.</h3><p>One English word. A number of linked targets.</p><form id="clue-form" class="clue-form"><div class="clue-inputs"><label class="field"><span>Your clue</span><input name="word" placeholder="One English word" autocomplete="off" spellcheck="true" autocapitalize="none" maxlength="28" required ${lost ? "disabled" : ""}></label><label class="field"><span>Links</span><input name="count" type="number" min="0" max="9" value="2" step="1" required ${lost ? "disabled" : ""}></label></div><p id="clue-error" class="form-error" role="alert"></p><button class="button full" type="submit" ${lost ? "disabled" : ""}>Send my clue →</button></form><p class="helper">Use meanings and associations. Avoid a word still on the board or a form of it. Zero means “avoid this connection”.</p>`;
  else if (room.phase === "clue")
    html = `<h3>A moment for your partner.</h3><p>${esc(room.players[room.clueBy].name)} is preparing an English clue. You’ll see it here.</p>`;
  else if (room.phase === "sudden")
    html =
      "<h3>One last shared chance.</h3><p>Use your earlier clues. Choose one word at a time, and agree who will guess next. Every choice is checked against the other player’s key.</p>";
  else
    html = `<p class="clue-caption">${esc(room.players[room.clueBy].name)}’s clue</p><div class="clue-word">${esc(clue.word)}<span class="clue-number">${clue.count}</span></div><p class="helper">${clue.count === 0 ? "Avoid words connected to this clue. Think back to earlier clues." : mine ? "Give your partner space to make the connection." : "Choose a word, then confirm. You may also follow a connection from an earlier clue."}</p>`;
  const canGuess = room.phase === "sudden" || (room.phase === "guess" && !mine);
  if (canGuess)
    html += `<div class="selection-panel ${selected !== null ? "has-selection" : ""}">${selected !== null ? `<div><div class="selection-label">Your choice</div><div class="selection-word">${esc(room.board[selected].word)}</div></div><button class="button full" data-action="confirm" ${lost ? "disabled" : ""}>Confirm this word</button>` : '<p class="helper">Select a word on the board to make your guess.</p>'}</div>`;
  if (room.phase === "guess" && !mine && room.guessesThisTurn > 0)
    html +=
      '<button class="button small secondary full" data-action="end">End my turn</button>';
  if (room.lastGuess) {
    const item = room.board[room.lastGuess.index];
    html += `<div class="last-result ${room.lastGuess.result === "g" ? "good" : ""}" role="status">${esc(item.word)}: ${room.lastGuess.result === "g" ? "a connection found." : room.lastGuess.result === "n" ? "neutral for that clue. A new turn begins." : "a danger word."}</div>`;
  }
  return html;
}
export function game(room, showKey, selected, isHost, lost) {
  const current = stage(room);
  return `${roomHeader(room)}<div id="connection-slot">${lost ? connection() : ""}</div><div class="mission-top"><div><div class="mission-state" role="status" aria-live="polite">${esc(current.title)}</div><div class="mission-sub">${esc(current.sub)}</div></div><div class="mission-counts"><div><strong>${room.found.length}<span> / 15</span></strong><span>targets found</span></div><div><strong>${room.turnsLeft}</strong><span>turns left</span></div></div></div><div class="mission-layout"><section class="board-section" aria-label="Shared word board"><div class="board-tools"><p>${showKey ? "Your key: targets and dangers for your partner’s guesses." : "Words are shared. Your partner’s key stays private."}</p><button class="key-toggle" data-action="key" aria-pressed="${showKey}">${showKey ? "Hide my key" : "Show my key"}</button></div>${showKey ? `<div class="legend"><span><i class="swatch agent"></i>+ Target</span><span><i class="swatch danger"></i>× Danger</span><span><i class="swatch neutral"></i>· Neutral</span><span>${room.myRemaining} targets left in your key</span></div>` : '<div class="legend">Your guesses are checked against your partner’s key.</div>'}<div class="board" role="group" aria-label="25 word cards">${boardCards(room, showKey, selected)}</div></section><aside class="side-panel" aria-label="Your turn and partnership"><section class="clue-panel turn-controls" id="turn-controls">${controls(room, selected, lost)}</section>${players(room)}<section class="log"><h3>Clues so far</h3><ol class="clue-log" tabindex="0" aria-label="Shared clue history">${room.clues.length ? room.clues.map((entry, i) => `<li><div><strong>${esc(entry.word)} · ${entry.count}</strong><small>${esc(room.players[entry.by].name)} · clue ${i + 1}</small></div><span>${entry.guesses.filter((g) => g.result === "g").length} found</span></li>`).join("") : "<li>Your first connection starts here.</li>"}</ol></section><p class="role-note">English clues only. Keep private-key information to yourself. You can revisit the meanings after the round.</p>${isHost ? '<button class="link-button finish-link" data-action="finish">End mission and review words</button>' : ""}</aside></div>`;
}
export function results(room, isHost, lost) {
  const won = room.status === "won";
  const body = won
    ? "You found all 15 targets. Two perspectives made a shared success."
    : room.outcome === "danger"
      ? "A danger word ended this mission. Your connections still give you plenty to explore."
      : room.outcome === "final-miss"
        ? "The final chance ended with a miss. Take a closer look at the words, then try another board."
        : "You brought this mission to a close. Take a few useful words into your next conversation.";
  return `${roomHeader(room)}${lost ? connection() : ""}<section class="results-hero"><div class="eyebrow">${won ? "Mission complete" : "A new perspective to take away"}</div><h1>${won ? "A connection worth keeping." : "Every round leaves you something."}</h1><p>${body}</p><div class="result-stats"><div><strong>${room.found.length} / 15</strong><span>targets found</span></div><div><strong>${room.clues.length}</strong><span>English clues shared</span></div><div><strong>${room.turnsLeft}</strong><span>turns remaining</span></div></div><div class="actions">${isHost ? `<button class="button" data-action="replay" ${lost ? "disabled" : ""}>Try a fresh board ↻</button>` : '<p role="status">Your host can start the next mission.</p>'}${button("home", "Game home", true)}</div></section><section class="review-section"><div class="review-heading"><div><h2>Words worth taking with you.</h2><p>Open a word to explore its meanings and examples. How did you connect it?</p></div><span class="tag level">B2+ vocabulary review</span></div><div class="review-grid">${vocabularyCards(room, true)}</div></section>`;
}
export const rules = `<h2 id="dialog-title">Make a connection.</h2><p>You share a board and a goal: find 15 targets together. Each player sees a different private key.</p><ol><li><strong>Before your mission:</strong> open any of the 25 words to check meanings and examples. Both players choose “I’m ready to play” before the secret maps appear.</li><li><strong>When you give a clue:</strong> your green words are targets for your partner. Give one English word plus a number that links several of them. Avoid words still on the board and their forms.</li><li><strong>When you guess:</strong> your partner’s key decides the result. Select a word, then confirm it. A correct target stays found, and you may keep guessing or end the turn after at least one guess.</li><li><strong>A neutral word:</strong> ends that turn and spends one turn token. It may still be a target when the other person guesses.</li><li><strong>A danger word:</strong> ends the mission for both of you. Take care with your connections.</li><li><strong>After nine turns, or eleven in practice:</strong> a final chance begins. No new clues. Either player can guess, using previous clues. One wrong guess ends the mission.</li><li><strong>After the round:</strong> meanings and examples open for all 25 words. Talk about the connections you found.</li></ol><p class="strong-note">Your key is for your partner’s guesses. Your guesses use their key. You’re both on the same side.</p><p class="helper">Use English clues and associations based on meaning. Both players are the judges of a fair connection. The number describes the connection; it does not limit correct guesses. If a player’s targets are all found, the other player gives the remaining clues.</p>`;
