// Board.js: builds the static SVG board and converts a piece step into a board position.
// The board is a 15 x 15 grid drawn in a 150 x 150 viewBox, so one cell is 10 units.

import { START, SAFE, TRACK, HOME, FINISH, YARD, SLOTS, TRACK_SQUARES, LAST_TRACK_STEP, STEP_YARD, STEP_FINAL } from "./Constants.js";

const NS = "http://www.w3.org/2000/svg";
const CELL = 10;
const COLOURS = ["red", "green", "yellow", "blue"];

// Direction a piece travels when it leaves the track for its home column.
const ENTRY_DIRECTION = { red: [1, 0], green: [0, 1], yellow: [-1, 0], blue: [0, -1] };

function svg(tag, attrs, parent) {
    const el = document.createElementNS(NS, tag);
    for (const key in attrs) el.setAttribute(key, attrs[key]);
    if (parent) parent.appendChild(el);
    return el;
}

function starPoints(cx, cy, outer, inner) {
    const points = [];
    for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const radius = i % 2 === 0 ? outer : inner;
        points.push((cx + radius * Math.cos(angle)).toFixed(2) + "," + (cy + radius * Math.sin(angle)).toFixed(2));
    }
    return points.join(" ");
}

function arrowPoints(cx, cy, [dx, dy]) {
    const tip = [cx + dx * 2.8, cy + dy * 2.8];
    const base = [cx - dx * 2, cy - dy * 2];
    const side = [-dy * 2.4, dx * 2.4];
    return [
        [base[0] + side[0], base[1] + side[1]],
        tip,
        [base[0] - side[0], base[1] - side[1]],
    ]
        .map((p) => p[0].toFixed(2) + "," + p[1].toFixed(2))
        .join(" ");
}

function defineGradients(root) {
    const defs = svg("defs", {}, root);
    for (const colour of COLOURS) {
        const body = svg("linearGradient", { id: "body-" + colour, x1: "0", x2: "1", y1: "0", y2: "0" }, defs);
        [["0", "dark"], ["0.45", ""], ["1", "dark"]].forEach(([offset, tone]) => {
            const stop = svg("stop", { offset }, body);
            stop.style.stopColor = `var(--${colour}${tone ? "-" + tone : ""})`;
        });

        const head = svg("radialGradient", { id: "head-" + colour, cx: "0.35", cy: "0.3", r: "0.85" }, defs);
        [["0", "light"], ["0.5", ""], ["1", "dark"]].forEach(([offset, tone]) => {
            const stop = svg("stop", { offset }, head);
            stop.style.stopColor = `var(--${colour}${tone ? "-" + tone : ""})`;
        });
    }
}

// A simple shape per colour so players do not depend on colour alone: circle, triangle, square, diamond.
const SYMBOLS = {
    red: (parent) => svg("circle", { cx: 0, cy: 0, r: 1.3, class: "cb-shape" }, parent),
    green: (parent) => svg("polygon", { points: "0,-1.5 1.45,1.1 -1.45,1.1", class: "cb-shape" }, parent),
    yellow: (parent) => svg("rect", { x: -1.2, y: -1.2, width: 2.4, height: 2.4, class: "cb-shape" }, parent),
    blue: (parent) => svg("polygon", { points: "0,-1.7 1.6,0 0,1.7 -1.6,0", class: "cb-shape" }, parent),
};

function drawCell(parent, col, row, classes, safe) {
    const x = col * CELL;
    const y = row * CELL;
    svg("rect", { x, y, width: CELL, height: CELL, class: classes }, parent);
    if (safe) {
        const onColour = classes.includes("coloured");
        svg("polygon", { points: starPoints(x + 5, y + 5, 3.3, 1.4), class: "star" + (onColour ? " on-colour" : "") }, parent);
    }
}

export function initBoard(board) {
    board.innerHTML = "";
    const root = svg("svg", { viewBox: "0 0 150 150", class: "board-svg", focusable: "false" }, board);
    defineGradients(root);

    svg("rect", { x: 0, y: 0, width: 150, height: 150, class: "board-bg" }, root);

    // Yards: coloured corner, white inner plate and four slots, grouped so the active one can glow.
    for (const colour of COLOURS) {
        const [yc, yr] = YARD[colour];
        const group = svg("g", { class: "yard-group " + colour, "data-colour": colour }, root);
        svg("rect", { x: yc * CELL, y: yr * CELL, width: 6 * CELL, height: 6 * CELL, class: "yard-outer " + colour }, group);
        svg("rect", { x: (yc + 1) * CELL, y: (yr + 1) * CELL, width: 4 * CELL, height: 4 * CELL, rx: 5, class: "yard-inner" }, group);
        const mark = svg("g", { class: "cb-board", transform: `translate(${(yc + 3) * CELL} ${(yr + 3) * CELL}) scale(2.6)` }, group);
        SYMBOLS[colour](mark);
        SLOTS[colour].forEach(([c, r]) => {
            const cx = (c + 0.5) * CELL;
            const cy = (r + 0.5) * CELL;
            svg("circle", { cx, cy, r: 4.1, class: "slot-ring " + colour }, group);
            svg("circle", { cx, cy, r: 2.4, class: "slot-dimple" }, group);
        });
    }

    // Track squares. Start squares take the colour of their owner.
    const ownerOf = Object.fromEntries(Object.entries(START).map(([colour, index]) => [index, colour]));
    TRACK.forEach(([c, r], index) => {
        const owner = ownerOf[index];
        drawCell(root, c, r, "cell" + (owner ? " coloured " + owner : ""), SAFE.includes(index));
    });

    // Home columns.
    for (const colour of COLOURS) {
        for (let i = 0; i < 5; i++) {
            const [c, r] = HOME[colour](i);
            drawCell(root, c, r, "cell coloured " + colour, false);
        }
    }

    // Entry arrows on the last track square before each home column.
    for (const colour of COLOURS) {
        const [c, r] = TRACK[(START[colour] + LAST_TRACK_STEP) % TRACK_SQUARES];
        svg("polygon", { points: arrowPoints((c + 0.5) * CELL, (r + 0.5) * CELL, ENTRY_DIRECTION[colour]), class: "entry-arrow " + colour }, root);
    }

    // Centre: four triangles meeting in the middle.
    const tri = (colour, points) => svg("polygon", { points, class: "centre-tri " + colour }, root);
    tri("green", "60,60 90,60 75,75");
    tri("yellow", "90,60 90,90 75,75");
    tri("blue", "90,90 60,90 75,75");
    tri("red", "60,90 60,60 75,75");

    svg("g", { id: "ghosts" }, root);
    svg("g", { id: "pieces" }, root);
    svg("g", { id: "fx" }, root);
}

// Makes the yard of the given colour glow. Pass null to clear every glow.
export function setActiveYard(board, colour) {
    board.querySelectorAll(".yard-group").forEach((g) => g.classList.toggle("active", g.dataset.colour === colour));
}

// [column, row] of a piece. Values can be fractional for the centre.
export function position(colour, step, pieceIndex) {
    if (step === STEP_YARD) return SLOTS[colour][pieceIndex];
    if (step <= LAST_TRACK_STEP) return TRACK[(START[colour] + step) % TRACK_SQUARES];
    if (step === STEP_FINAL) return FINISH[colour];
    return HOME[colour](step - LAST_TRACK_STEP - 1);
}