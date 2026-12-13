// Pieces.js: draws the pawns on the SVG board.
// Pawn elements are created once and moved afterwards, so clicks, focus and animations survive re-renders.

import { position } from "./Board.js";
import { STEP_FINAL } from "./Constants.js";

const NS = "http://www.w3.org/2000/svg";
const CELL = 10;

const PAWN = `
  <circle class="hit" r="6"></circle>
  <g class="p-scale">
    <circle class="halo" r="6.4"></circle>
    <ellipse class="p-shadow" cx="0" cy="4.4" rx="4" ry="1.3"></ellipse>
    <g class="p-lift">
      <g class="p-bob">
        <path class="p-body" d="M -3.7 3.8 Q -3.7 1.8 -1.8 0.4 L -1.3 -1.2 L 1.3 -1.2 L 1.8 0.4 Q 3.7 1.8 3.7 3.8 Z"></path>
        <ellipse class="p-collar" cx="0" cy="-0.9" rx="2.5" ry="0.9"></ellipse>
        <circle class="p-head" cx="0" cy="-2.9" r="2.6"></circle>
        <ellipse class="p-shine" cx="-0.9" cy="-3.8" rx="0.9" ry="0.6"></ellipse>
        <g class="cb-marks" transform="translate(0 -2.9)">
          <circle class="cb-red" r="1.1"></circle>
          <polygon class="cb-green" points="0,-1.3 1.25,0.95 -1.25,0.95"></polygon>
          <rect class="cb-yellow" x="-1" y="-1" width="2" height="2"></rect>
          <polygon class="cb-blue" points="0,-1.4 1.3,0 0,1.4 -1.3,0"></polygon>
        </g>
        <text class="cb-num" x="0" y="3" text-anchor="middle"></text>
      </g>
    </g>
  </g>`;

// Offsets and scale for pieces that share one square.
const LAYOUTS = {
    1: { scale: 0.95, points: [[0, 0]] },
    2: { scale: 0.82, points: [[-2.6, 0], [2.6, 0]] },
    3: { scale: 0.72, points: [[-3, 1.6], [3, 1.6], [0, -2.2]] },
    4: { scale: 0.66, points: [[-3, -2], [3, -2], [-3, 2.4], [3, 2.4]] },
};

function layoutFor(n) {
    if (n <= 4) return LAYOUTS[n];
    const cols = Math.ceil(Math.sqrt(n));
    const rows = Math.ceil(n / cols);
    const points = [];
    for (let i = 0; i < n; i++) {
        points.push([((i % cols) - (cols - 1) / 2) * (9 / cols), (Math.floor(i / cols) - (rows - 1) / 2) * (9 / rows)]);
    }
    return { scale: 0.5, points };
}

// Finished pieces line up inside their own triangle of the centre.
function finishLayout(n, colour) {
    const vertical = colour === "red" || colour === "yellow";
    const points = [];
    for (let i = 0; i < n; i++) {
        const offset = (i - (n - 1) / 2) * 3.2;
        points.push(vertical ? [0, offset] : [offset, 0]);
    }
    return { scale: 0.55, points };
}

const registry = new WeakMap();

// Plain-words position of a piece, used in the screen reader label.
function where(step) {
    if (step === -1) return "in the yard";
    if (step === STEP_FINAL) return "home";
    if (step > 50) return "in the home column";
    return `${step} steps from its start`;
}

// ---------- helpers used by Anim.js ----------

export function pawnAt(layer, playerIndex, pieceIndex) {
    const pawns = registry.get(layer);
    return pawns ? pawns.get(playerIndex + "-" + pieceIndex) : undefined;
}

// Centre of a square in board units, for a given colour, step and piece.
export function pawnPoint(colour, step, pieceIndex) {
    const [c, r] = position(colour, step, pieceIndex);
    return [(c + 0.5) * CELL, (r + 0.5) * CELL];
}

export function clearGhost(layer) {
    const ghosts = layer.parentNode && layer.parentNode.querySelector("#ghosts");
    if (ghosts) ghosts.innerHTML = "";
}

// ---------- landing preview (display only: where the pawn will stand after this roll) ----------

function showGhost(g) {
    const layer = g.parentNode;
    if (!layer || !g._ghost) return;
    clearGhost(layer);
    const ghosts = layer.parentNode.querySelector("#ghosts");
    const { colour, target, piece } = g._ghost;
    const [x, y] = pawnPoint(colour, target, piece);
    const ring = document.createElementNS(NS, "circle");
    ring.setAttribute("class", "ghost " + colour);
    ring.setAttribute("cx", x);
    ring.setAttribute("cy", y);
    ring.setAttribute("r", 4.6);
    ghosts.appendChild(ring);
}

function hideGhost(g) {
    if (g.parentNode) clearGhost(g.parentNode);
}

function createPawn() {
    const g = document.createElementNS(NS, "g");
    g.innerHTML = PAWN;
    const pick = () => g._pick && g._pick(+g.dataset.player, +g.dataset.piece);
    g.addEventListener("click", pick);
    g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            pick();
        }
    });
    g.addEventListener("pointerenter", () => showGhost(g));
    g.addEventListener("pointerleave", () => hideGhost(g));
    g.addEventListener("focus", () => g.matches(":focus-visible") && showGhost(g));
    g.addEventListener("blur", () => hideGhost(g));
    return g;
}

export function drawPieces(layer, s, onPick) {
    let pawns = registry.get(layer);
    if (!pawns) {
        pawns = new Map();
        registry.set(layer, pawns);
    }
    clearGhost(layer);

    // Group pieces by square so pieces that share one can be spread apart.
    const groups = new Map();
    s.players.forEach((player, pi) =>
        player.pieces.forEach((step, i) => {
            const [c, r] = position(player.colour, step, i);
            const key = c + "," + r;
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push({ pi, i, step, c, r, colour: player.colour });
        })
    );

    const movable = s.movable || [];
    const placed = [];
    for (const list of groups.values()) {
        const layout = list[0].step === STEP_FINAL ? finishLayout(list.length, list[0].colour) : layoutFor(list.length);
        list.forEach((item, k) => {
            const [dx, dy] = layout.points[k];
            placed.push({
                ...item,
                x: (item.c + 0.5) * CELL + dx,
                y: (item.r + 0.5) * CELL + dy,
                scale: layout.scale,
                canMove: item.pi === s.current && !s.players[item.pi].is_cpu && movable.includes(item.i),
            });
        });
    }

    // Draw order: lower pieces cover higher ones, movable pieces stay on top.
    placed.sort((a, b) => Number(a.canMove) - Number(b.canMove) || a.y - b.y);

    const wanted = new Set();
    const ordered = placed.map((item) => {
        const key = item.pi + "-" + item.i;
        wanted.add(key);
        let g = pawns.get(key);
        if (!g) {
            g = createPawn();
            pawns.set(key, g);
        }
        g._pick = onPick;
        g._x = item.x;
        g._y = item.y;
        g.dataset.player = item.pi;
        g.dataset.piece = item.i;
        g.setAttribute("class", "piece " + item.colour + (item.canMove ? " movable" : ""));
        g.querySelector(".hit").setAttribute("r", item.canMove ? 9 : 6);
        g.querySelector(".cb-num").textContent = item.i + 1;
        g.style.transform = `translate(${item.x.toFixed(2)}px, ${item.y.toFixed(2)}px)`;
        g.querySelector(".p-scale").style.transform = `scale(${item.scale})`;
        g.setAttribute("role", item.canMove ? "button" : "img");
        if (item.canMove) g.setAttribute("tabindex", "0");
        else g.removeAttribute("tabindex");

        // Landing preview: from the yard a piece goes to its start square, otherwise it moves by the roll.
        const roll = Number.isInteger(s.dice_value) ? s.dice_value : null;
        g._ghost = item.canMove && roll ? { colour: item.colour, piece: item.i, target: item.step === -1 ? 0 : item.step + roll } : null;

        g.setAttribute(
            "aria-label",
            `${s.players[item.pi].name}, ${item.colour} piece ${item.i + 1}, ${where(item.step)}${item.canMove ? ", can move" : ""}`
        );
        return g;
    });

    for (const [key, g] of pawns) {
        if (!wanted.has(key)) {
            g.remove();
            pawns.delete(key);
        }
    }

    // Reorder only where needed so a focused pawn keeps focus.
    ordered.forEach((g, index) => {
        if (layer.children[index] !== g) layer.insertBefore(g, layer.children[index] || null);
    });
}