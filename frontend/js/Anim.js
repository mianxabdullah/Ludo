// Anim.js: plays the moves of one action on the board, one pawn at a time.
// Each move comes from the backend's "moves" list: { player, piece, roll, from, to, captured, finished_piece }.

import { pawnAt, pawnPoint, clearGhost } from "./Pieces.js";
import { sfx } from "./Sound.js";

const NS = "http://www.w3.org/2000/svg";
const MOVE_GAP_MS = 140;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const done = (animations) => Promise.all(animations.map((a) => a.finished.catch(() => { })));
const at = (x, y) => `translate(${x}px, ${y}px)`;

const fxLayer = (layer) => layer.parentNode.querySelector("#fx");
const raise = (layer, g) => layer.appendChild(g);

// Stops the "you can move this" cues while pawns are travelling.
function freeze(layer) {
    clearGhost(layer);
    layer.querySelectorAll(".movable").forEach((el) => {
        el.classList.remove("movable");
        el.removeAttribute("tabindex");
    });
}

// One hop to a new square: slide, lift and a shrinking shadow.
async function hop(g, x, y, ms, height) {
    const fromX = g._x;
    const fromY = g._y;
    g._x = x;
    g._y = y;
    g.style.transform = at(x, y);
    if (reduced()) return;

    await done([
        g.animate([{ transform: at(fromX, fromY) }, { transform: at(x, y) }], { duration: ms, easing: "ease-in-out" }),
        g.querySelector(".p-lift").animate(
            [{ transform: "translateY(0)" }, { transform: `translateY(${-height}px)`, offset: 0.5 }, { transform: "translateY(0)" }],
            { duration: ms, easing: "ease-out" }
        ),
        g.querySelector(".p-shadow").animate(
            [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(0.7)", opacity: 0.55, offset: 0.5 }, { transform: "scale(1)", opacity: 1 }],
            { duration: ms }
        ),
    ]);
}

function ring(layer, x, y, className) {
    const fx = fxLayer(layer);
    const el = document.createElementNS(NS, "circle");
    el.setAttribute("class", "burst " + className);
    el.setAttribute("cx", x);
    el.setAttribute("cy", y);
    el.setAttribute("r", 4);
    fx.appendChild(el);
    if (reduced()) {
        el.remove();
        return;
    }
    el.animate([{ transform: "scale(0.4)", opacity: 1 }, { transform: "scale(2.6)", opacity: 0 }], { duration: 480, easing: "ease-out" }).finished
        .catch(() => { })
        .then(() => el.remove());
}

function sparks(layer, x, y, colour) {
    if (reduced()) return;
    const fx = fxLayer(layer);
    for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2;
        const el = document.createElementNS(NS, "circle");
        el.setAttribute("class", "spark " + colour);
        el.setAttribute("cx", x);
        el.setAttribute("cy", y);
        el.setAttribute("r", 0.9);
        fx.appendChild(el);
        el.animate(
            [
                { transform: "translate(0px, 0px)", opacity: 1 },
                { transform: `translate(${Math.cos(angle) * 11}px, ${Math.sin(angle) * 11}px)`, opacity: 0 },
            ],
            { duration: 650, easing: "ease-out" }
        ).finished
            .catch(() => { })
            .then(() => el.remove());
    }
}

// Walks a pawn square by square along its path.
async function walk(layer, g, colour, move) {
    const steps = [];
    if (move.from === -1) steps.push(0);
    for (let step = Math.max(move.from, 0) + 1; step <= move.to; step++) steps.push(step);
    if (!steps.length) return;

    raise(layer, g);
    for (let k = 0; k < steps.length; k++) {
        const [x, y] = pawnPoint(colour, steps[k], move.piece);
        const leavingYard = move.from === -1 && k === 0;
        const ms = leavingYard ? 360 : Math.max(90, Math.min(170, 900 / steps.length));
        sfx.hop(k);
        await hop(g, x, y, ms, leavingYard ? 9 : 5);
    }
}

// A captured pawn spins up and flies back to its yard slot.
async function sendHome(layer, s, captured) {
    const g = pawnAt(layer, captured.player, captured.piece);
    if (!g) return;
    const colour = s.players[captured.player].colour;
    const [x, y] = pawnPoint(colour, -1, captured.piece);
    const fromX = g._x;
    const fromY = g._y;

    ring(layer, fromX, fromY, "hit");
    sfx.capture();
    raise(layer, g);
    g._x = x;
    g._y = y;
    g.style.transform = at(x, y);
    if (reduced()) return;

    await done([
        g.animate(
            [{ transform: at(fromX, fromY) }, { transform: at((fromX + x) / 2, Math.min(fromY, y) - 16), offset: 0.5 }, { transform: at(x, y) }],
            { duration: 560, easing: "ease-in-out" }
        ),
        g.querySelector(".p-lift").animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: 560 }),
    ]);
}

// A pawn that reaches the centre pops and throws sparks.
async function celebrate(layer, g, colour) {
    ring(layer, g._x, g._y, colour);
    sparks(layer, g._x, g._y, colour);
    sfx.finish();
    if (reduced()) return;
    await done([
        g.querySelector(".p-lift").animate(
            [{ transform: "scale(1)" }, { transform: "scale(1.4)", offset: 0.4 }, { transform: "scale(1)" }],
            { duration: 420, easing: "ease-out" }
        ),
    ]);
}

export async function playMoves(layer, s, moves) {
    freeze(layer);
    for (const move of moves) {
        const g = pawnAt(layer, move.player, move.piece);
        if (!g) continue;
        const colour = s.players[move.player].colour;

        await walk(layer, g, colour, move);
        for (const captured of move.captured || []) await sendHome(layer, s, captured);
        if (move.finished_piece) await celebrate(layer, g, colour);
        await wait(MOVE_GAP_MS);
    }
}