// Win.js: the end-of-game overlay with final standings and confetti.

import { $, esc } from "./Ui.js";
import { startConfetti, stopConfetti } from "./Confetti.js";
import { sfx } from "./Sound.js";

let shown = false;

// While the overlay is open the page behind it cannot be reached with Tab or a screen reader.
function setBackgroundInert(value) {
    $("app").inert = value;
    document.querySelector(".toolbar").inert = value;
}

export function hideWin() {
    $("win").hidden = true;
    setBackgroundInert(false);
    stopConfetti($("confetti"));
}

// Called when a new game starts, so the next win shows the overlay again.
export function resetWin() {
    shown = false;
    hideWin();
}

export function showWin(s) {
    if (shown || !s.finished) return;
    shown = true;

    const winner = s.players[s.winner];
    $("win").className = "overlay " + winner.colour;
    $("winTitle").textContent = `${winner.name} wins!`;
    $("winSub").textContent = "All four pieces reached the centre.";

    // Standings: most pieces home first, then most pieces on the track. The winner always leads.
    const order = s.players
        .map((p, index) => ({ p, index }))
        .sort((a, b) => (b.index === s.winner) - (a.index === s.winner) || b.p.progress.finished - a.p.progress.finished || b.p.progress.on_board - a.p.progress.on_board || a.index - b.index);

    $("standings").innerHTML = order
        .map(({ p }) => `<li class="standing ${p.colour}"><span class="dot"></span><span class="standing-name">${esc(p.name)}${p.is_cpu ? '<span class="badge">CPU</span>' : ""}</span><span class="standing-score">${p.progress.finished} of 4 home</span></li>`)
        .join("");

    $("win").hidden = false;
    setBackgroundInert(true);
    startConfetti($("confetti"));
    sfx.win();
    $("winAgain").focus();
}