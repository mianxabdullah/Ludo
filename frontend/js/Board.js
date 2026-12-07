// Board.js: builds the static board and converts a piece step into a board position.

import { START, SAFE, TRACK, HOME, FINISH, YARD, SLOTS, TRACK_SQUARES, LAST_TRACK_STEP, STEP_YARD, STEP_FINAL } from "./Constants.js";

const pct = (v) => (v * 100) / 15 + "%";

function make(className, col, row) {
    const el = document.createElement("div");
    el.className = className;
    el.style.left = pct(col);
    el.style.top = pct(row);
    return el;
}

export function initBoard(board) {
    board.innerHTML = "";

    // Yards with their four slots.
    for (const colour in YARD) {
        const [yc, yr] = YARD[colour];
        const yard = make("yard " + colour, yc, yr);
        board.appendChild(yard);

        const inner = make("yard-inner", yc + 1, yr + 1);
        inner.style.width = pct(4);
        inner.style.height = pct(4);
        board.appendChild(inner);

        SLOTS[colour].forEach(([c, r]) => board.appendChild(make("slot " + colour, c, r)));
    }

    // Track squares. Start squares take the colour of their owner.
    const ownerOf = Object.fromEntries(Object.entries(START).map(([colour, index]) => [index, colour]));
    TRACK.forEach(([c, r], index) => {
        const owner = ownerOf[index];
        let cls = "cell";
        if (owner) cls += " coloured " + owner;
        if (SAFE.includes(index)) cls += " safe";
        board.appendChild(make(cls, c, r));
    });

    // Home columns.
    for (const colour in HOME) {
        for (let i = 0; i < 5; i++) {
            const [c, r] = HOME[colour](i);
            board.appendChild(make("cell coloured " + colour, c, r));
        }
    }

    const centre = document.createElement("div");
    centre.className = "centre";
    board.appendChild(centre);

    const layer = document.createElement("div");
    layer.id = "pieces";
    board.appendChild(layer);
}

// [column, row] of a piece. Values can be fractional for the centre.
export function position(colour, step, pieceIndex) {
    if (step === STEP_YARD) return SLOTS[colour][pieceIndex];
    if (step <= LAST_TRACK_STEP) return TRACK[(START[colour] + step) % TRACK_SQUARES];
    if (step === STEP_FINAL) return FINISH[colour];
    return HOME[colour](step - LAST_TRACK_STEP - 1);
}