// Ui.js: screens, side panel, log and messages. Reads a snapshot and updates the DOM.

import { showDice } from "./Dice.js";
import { setActiveYard } from "./Board.js";

export const $ = (id) => document.getElementById(id);

const SCREENS = ["menu", "setup", "game"];
const LOG_LIMIT = 8;

let log = [];
let noticeTimer = null;
let lastTurnKey = null;

// Names come from the player, so they are always escaped before going into innerHTML.
export function esc(text) {
    return String(text).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

export function showScreen(name) {
    SCREENS.forEach((id) => ($(id).hidden = id !== name));
}

export function flash(text) {
    $("notice").textContent = text;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => ($("notice").textContent = ""), 2800);
}

export function clearLog() {
    log = [];
    lastTurnKey = null;
}

export function pushLog(events) {
    (events || []).forEach((e) => log.unshift(e));
    log = log.slice(0, LOG_LIMIT);
}

function hint(s, player) {
    if (s.finished) return "Game over";
    if (s.phase === "move") return player.is_cpu ? "Computer is choosing a piece" : "Pick a highlighted piece";
    return player.is_cpu ? "Computer is rolling" : "Roll the dice";
}

// Plain sentences for screen readers.
export function hintText(s) {
    return hint(s, s.players[s.current]);
}

export function turnText(s) {
    if (s.finished) return `${s.players[s.winner].name} wins the game.`;
    return `${s.players[s.current].name}'s turn. ${hintText(s)}.`;
}

function chips(list, extraClass = "") {
    return list.map((v) => `<span class="roll-chip ${extraClass}">${v}</span>`).join("");
}

function renderBanner(s, player) {
    const shown = s.finished ? s.players[s.winner] : player;
    const banner = $("banner");
    banner.className = "banner " + shown.colour;
    banner.innerHTML = s.finished
        ? `<span class="dot big"></span><div><div class="banner-title">${esc(shown.name)} wins!</div><div class="banner-sub">Game over</div></div>`
        : `<span class="dot big"></span><div><div class="banner-title">${esc(shown.name)}'s turn</div><div class="banner-sub">${hint(s, shown)}</div></div>`;

    // Replay the slide-in only when the turn passes to someone else.
    const key = s.current + ":" + s.finished;
    if (key !== lastTurnKey) {
        lastTurnKey = key;
        banner.classList.remove("pop");
        void banner.offsetWidth;
        banner.classList.add("pop");
    }
}

export function renderPanel(s) {
    const player = s.players[s.current];

    renderBanner(s, player);

    // Board: glow on the active yard and a frame in the active colour.
    const board = $("board");
    board.className = s.finished ? "" : "turn " + player.colour;
    setActiveYard(board, s.finished ? null : player.colour);

    // Dice shows the latest roll. It is dimmed while waiting for the next one.
    showDice($("dice"), s.last_roll);
    $("dice").classList.toggle("stale", s.phase === "roll" && !s.finished);

    // Rolls tray: banked sixes, the roll being played now, and the rolls still to come.
    const banked = s.rolls_collected || [];
    const next = s.phase === "move" ? s.pending_rolls || [] : [];
    let tray = "";
    if (banked.length) tray += `<div class="tray-row"><span class="tray-label">Banked</span>${chips(banked, "banked")}</div>`;
    if (s.phase === "move") tray += `<div class="tray-row"><span class="tray-label">Playing</span>${chips([s.dice_value], "playing")}</div>`;
    if (next.length) tray += `<div class="tray-row"><span class="tray-label">Then</span>${chips(next)}</div>`;
    $("tray").innerHTML = tray;

    // Roll button takes the colour of the active player.
    const canRoll = !s.finished && !player.is_cpu && s.phase === "roll";
    const roll = $("btnRoll");
    roll.disabled = !canRoll;
    roll.textContent = "Roll";
    roll.className = "btn btn-big btn-roll " + player.colour + (canRoll ? " ready" : "");

    // Players
    $("progress").innerHTML = s.players
        .map((q, i) => {
            const { at_start: yard, on_board: track, finished: home } = q.progress;
            const minis =
                '<span class="mini home"></span>'.repeat(home) +
                '<span class="mini board"></span>'.repeat(track) +
                '<span class="mini"></span>'.repeat(yard);
            const active = i === s.current && !s.finished ? " active" : "";
            return `<div class="player ${q.colour}${active}">
        <span class="dot"></span>
        <div>
          <div class="player-name">${esc(q.name)}${q.is_cpu ? '<span class="badge">CPU</span>' : ""}</div>
          <div class="player-sub">Yard ${yard} · Track ${track} · Home ${home}</div>
        </div>
        <div class="minis" aria-hidden="true">${minis}</div>
      </div>`;
        })
        .join("");

    $("log").innerHTML = log.map((t) => `<li>${esc(t)}</li>`).join("");
}