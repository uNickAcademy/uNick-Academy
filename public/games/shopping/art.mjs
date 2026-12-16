/** Original interactive illustration frames, drawn for uNick Shop. */
export const themes = [
  "clipboard",
  "spiral",
  "memo",
  "phone",
  "receipt",
  "tablet",
];
export function basketArt(player, items, { demo = false } = {}) {
  const trolley = player.style % 2 === 0,
    kind = trolley ? "trolley" : "basket";
  const body = trolley
    ? '<path d="M91 100H491L452 274H127Z" fill="#eff8f5"/>'
    : '<path d="M47 132Q45 118 63 118H457Q475 118 472 132L438 295Q436 310 420 310H101Q84 310 80 295Z" fill="#f0f8f6"/>';
  const frame = trolley
    ? '<path d="M21 57H67L126 278H463M92 101H490L453 269H124"/><path class="wire" d="M111 153H477M122 211H464M187 103L201 269M285 103L288 269M385 103L376 269"/><path d="M128 279L113 296H459"/><circle cx="158" cy="322" r="24" fill="#1c2f54"/><circle cx="424" cy="322" r="24" fill="#1c2f54"/><circle cx="158" cy="322" r="10" fill="var(--tone)"/><circle cx="424" cy="322" r="10" fill="var(--tone)"/><path d="M24 57H68" stroke="var(--tone)" stroke-width="18"/>'
    : '<path d="M47 132Q45 118 63 118H457Q475 118 472 132L438 295Q436 310 420 310H101Q84 310 80 295Z"/><path class="wire" d="M60 177H462M71 244H448M151 121L169 308M259 121V310M367 121L349 308"/><path d="M143 118L218 42Q226 32 238 41L315 118M377 118L302 42Q294 32 282 41L205 118" stroke="#1c2f54" stroke-width="13"/><path d="M201 62L218 42Q226 32 238 41L256 59M319 62L302 42Q294 32 282 41L264 59" stroke="var(--tone)" stroke-width="18"/>';
  const ids = player.collected || [];
  return `<div class="shopping-container ${kind} theme-${player.style}" role="group" aria-label="${trolley ? "Trolley" : "Basket"} with ${ids.length} of 8 items"><svg class="container-back" viewBox="0 0 520 360" aria-hidden="true">${body}</svg><div class="container-items">${Array.from(
    { length: 8 },
    (_, i) => {
      const item = items.get(ids[i]);
      return `<span class="collection-slot ${item ? "filled" : ""}" ${item ? `role="img" aria-label="${escapeAttribute(item.name)} collected"` : 'aria-hidden="true"'}>${item ? `<img src="${item.src}" alt="" width="80" height="80">` : "<span>✦</span>"}</span>`;
    },
  ).join(
    "",
  )}</div><svg class="container-front" viewBox="0 0 520 360" fill="none" stroke="#607e82" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${frame}</svg></div>`;
}
function escapeAttribute(s) {
  return String(s).replace(
    /[&"<>']/g,
    (c) =>
      ({ "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;", "'": "&#39;" })[
        c
      ],
  );
}
