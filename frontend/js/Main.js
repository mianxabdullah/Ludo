// Main.js: wires the buttons, runs the CPU loop and re-renders whenever the state changes.

import * as api from "./Api.js";
import { getState, setState, subscribe } from "./Store.js";
import { initBoard } from "./Board.js";
import { drawPieces } from "./Pieces.js";
import { playMoves } from "./Anim.js";
import { $, esc, showScreen, flash, pushLog, clearLog, renderPanel, hintText, turnText } from "./Ui.js";
import { initDice, startRoll, settleRoll, cancelRoll } from "./Dice.js";
import { sfx, isMuted, setMuted } from "./Sound.js";
import { initTheme, toggleTheme, getTheme, initCb, toggleCb, getCb } from "./Theme.js";
import { ICONS } from "./Icons.js";
import { askConfirm } from "./Modal.js";
import { toast, clearToasts } from "./Toast.js";
import { showWin, hideWin, resetWin } from "./Win.js";
import { ROLL_MS, CPU_ROLL_DELAY_MS, CPU_MOVE_DELAY_MS, SEAT_COLOURS } from "./Constants.js";

let cpuTimer = null;
let busy = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------- state changes ----------

subscribe(async (s, diff, prev) => {
    clearTimeout(cpuTimer);
    if (!s.in_game) {
        resetWin();
        clearToasts();
        showScreen("menu");
        return;
    }
    if (!prev) {
        showScreen("game");
        clearToasts();
    }

    // Replay the moves of this action before the panel reveals the new turn.
    const sameGame = prev && prev.in_game && prev.players.length === s.players.length;
    if (sameGame && s.moves && s.moves.length) await playMoves($("pieces"), s, s.moves);

    pushLog(s.events);
    renderPanel(s);
    drawPieces($("pieces"), s, onPiece);
    if (sameGame) announce(s);
    speak(s);
    focusMovable(s);

    if (s.finished) {
        // The overlay only appears when the game has just ended, not when a finished game is reloaded.
        if (sameGame && !prev.finished) setTimeout(() => getState() === s && showWin(s), 700);
    } else {
        resetWin();
    }
    scheduleCpu(s);
});

// Turns the notable events of an action into short toasts over the board.
function announce(s) {
    (s.events || []).forEach((text) => {
        if (/captured/i.test(text)) toast(text, "capture");
        else if (/rolled a 6/i.test(text)) toast(text, "six");
        else if (/three sixes/i.test(text)) toast(text, "warn");
        else if (/no possible move/i.test(text)) toast(text, "info");
        else if (/rolls again/i.test(text)) toast(text, "six");
    });
    (s.moves || [])
        .filter((m) => m.finished_piece)
        .forEach((m) => toast(`${s.players[m.player].name} brought a piece home!`, "home"));
}

// Reads the new events and what to do next to screen reader users.
function speak(s) {
    const events = (s.events || []).join(" ");
    $("srLive").textContent = events ? `${events} ${hintText(s)}.` : turnText(s);
}

// After a roll, keyboard users land on the first piece that can move.
function focusMovable(s) {
    if (s.finished || s.phase !== "move" || s.players[s.current].is_cpu) return;
    if (document.querySelector("dialog[open]") || !$("win").hidden) return;
    const pawn = $("pieces").querySelector(".piece.movable");
    if (pawn) pawn.focus({ preventScroll: true });
}

function scheduleCpu(s) {
    clearTimeout(cpuTimer);
    if (s && s.in_game && !s.finished && s.players[s.current].is_cpu && !$("game").hidden) {
        cpuTimer = setTimeout(cpuStep, s.phase === "roll" ? CPU_ROLL_DELAY_MS : CPU_MOVE_DELAY_MS);
    }
}

// Runs one API action. Only one request is in flight at a time.
async function act(fn, { reset = false, onError = flash } = {}) {
    if (busy) return;
    busy = true;
    try {
        await setState(await fn(), { reset });
    } catch (e) {
        onError(e.message);
    } finally {
        busy = false;
    }
}

// Resolves when no request or animation is running, so Restart, Quit and Start are never lost.
function whenIdle() {
    return new Promise((resolve) => {
        const tick = () => (busy ? setTimeout(tick, 40) : resolve());
        tick();
    });
}

// A roll tumbles the dice, waits for the server, then reveals the result and updates the state.
async function rollAction(fetcher) {
    if (busy) return;
    busy = true;
    const dice = $("dice");
    $("btnRoll").disabled = true;
    $("btnRoll").textContent = "Rolling...";
    startRoll(dice);
    sfx.roll();
    try {
        const [next] = await Promise.all([fetcher(), sleep(ROLL_MS)]);
        setTimeout(sfx.land, 300);
        await settleRoll(dice, next.last_roll);
        await setState(next);
    } catch (e) {
        const s = getState();
        cancelRoll(dice, s && s.last_roll);
        if (s && s.in_game) renderPanel(s);
        flash(e.message);
    } finally {
        busy = false;
    }
}

function cpuStep() {
    if (busy) {
        cpuTimer = setTimeout(cpuStep, 100);
        return;
    }
    const s = getState();
    if (s && s.in_game && s.phase === "roll") rollAction(api.cpuStep);
    else act(api.cpuStep);
}

// ---------- game actions ----------

const onRoll = () => rollAction(api.roll);

function onPiece(playerIndex, pieceIndex) {
    const s = getState();
    if (!s || playerIndex !== s.current) {
        flash("This is not your piece.");
        return;
    }
    act(() => api.move(pieceIndex));
}

// A finished game needs no confirmation.
async function sure(options) {
    const s = getState();
    if (s && s.finished) return true;
    return askConfirm(options);
}

async function onRestart() {
    if (!(await sure({ title: "Restart game?", text: "All pieces go back to the yard. The players stay the same.", ok: "Restart" }))) return;
    clearLog();
    hideWin();
    await whenIdle();
    act(api.restart, { reset: true });
}

async function onQuit() {
    if (!(await sure({ title: "Quit game?", text: "The current game will be lost.", ok: "Quit", danger: true }))) return;
    clearLog();
    hideWin();
    await whenIdle();
    act(api.quit, { reset: true });
}

async function onNewGame() {
    if (!(await sure({ title: "Start a new game?", text: "You can change the players first. The current game is lost once you press Start.", ok: "Continue" }))) return;
    clearTimeout(cpuTimer);
    hideWin();
    openSetup();
}

// ---------- setup ----------

const setup = { mode: "single", players: 2, humans: 2, names: [] };

function openSetup() {
    $("setupError").textContent = "";
    renderSetup();
    showScreen("setup");
}

function segment(id, value) {
    $(id).querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.value === String(value))));
}

function bindSegment(id, onChange) {
    $(id).addEventListener("click", (e) => {
        const button = e.target.closest("button[data-value]");
        if (!button) return;
        onChange(button.dataset.value);
    });
}

function humanCount() {
    return setup.mode === "multi" ? setup.humans : 1;
}

function renderSetup() {
    const multi = setup.mode === "multi";
    setup.humans = Math.min(Math.max(setup.humans, 2), setup.players);

    segment("modeSeg", setup.mode);
    segment("playersSeg", setup.players);
    $("humansRow").hidden = !multi;

    if (multi) {
        $("humansSeg").innerHTML = "";
        for (let i = 2; i <= setup.players; i++) {
            const b = document.createElement("button");
            b.type = "button";
            b.setAttribute("role", "radio");
            b.dataset.value = i;
            b.textContent = i;
            $("humansSeg").appendChild(b);
        }
        segment("humansSeg", setup.humans);
    }

    // Keep what was typed before the seats are redrawn.
    $("names")
        .querySelectorAll("input")
        .forEach((input, i) => (setup.names[i] = input.value));

    const colours = SEAT_COLOURS[setup.players];
    const humans = humanCount();
    $("names").innerHTML = colours
        .map((colour, i) =>
            i < humans
                ? `<label class="seat ${colour}"><span class="dot"></span><input maxlength="12" placeholder="Player ${i + 1}" value="${esc(setup.names[i] || "")}" aria-label="Name for ${colour} seat"></label>`
                : `<div class="seat ${colour}"><span class="dot"></span><span class="cpu-name">CPU ${i - humans + 1}</span></div>`
        )
        .join("");
}

async function startGame() {
    const multi = setup.mode === "multi";
    const body = {
        mode: setup.mode,
        players: setup.players,
        humans: multi ? setup.humans : 1,
        names: [...$("names").querySelectorAll("input")].map((input) => input.value),
    };
    clearLog();
    await whenIdle();
    act(() => api.newGame(body), { reset: true, onError: (m) => ($("setupError").textContent = m) });
}

function onBack() {
    const s = getState();
    if (s && s.in_game) {
        showScreen("game");
        scheduleCpu(s);
    } else {
        showScreen("menu");
    }
}

// ---------- toolbar ----------

function renderToolbar() {
    const muted = isMuted();
    $("btnSound").innerHTML = muted ? ICONS.soundOff : ICONS.soundOn;
    $("btnSound").setAttribute("aria-label", muted ? "Turn sound on" : "Mute sound");
    $("btnSound").setAttribute("aria-pressed", String(muted));

    const night = getTheme() === "night";
    $("btnTheme").innerHTML = night ? ICONS.sun : ICONS.moon;
    $("btnTheme").setAttribute("aria-label", night ? "Switch to classic theme" : "Switch to night theme");

    $("btnCb").innerHTML = ICONS.eye;
    $("btnCb").setAttribute("aria-label", "Show shapes and numbers on pieces");
    $("btnCb").setAttribute("aria-pressed", String(getCb()));
}

$("btnSound").onclick = () => {
    setMuted(!isMuted());
    renderToolbar();
};
$("btnCb").onclick = () => {
    toggleCb();
    renderToolbar();
};
$("btnTheme").onclick = () => {
    toggleTheme();
    renderToolbar();
};

// ---------- keyboard ----------

// Space or R rolls. The keys 1 to 4 move that piece when it can move.
document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    if (e.target.closest("input, textarea, select")) return;
    if (document.querySelector("dialog[open]") || !$("win").hidden || $("game").hidden) return;

    const s = getState();
    if (!s || !s.in_game || s.finished || busy || s.players[s.current].is_cpu) return;

    const onControl = e.target.closest("button, a, [role='button']");
    if (e.key.toLowerCase() === "r" || (e.key === " " && !onControl)) {
        if (s.phase === "roll") {
            e.preventDefault();
            onRoll();
        }
    } else if (/^[1-4]$/.test(e.key) && s.phase === "move") {
        const piece = Number(e.key) - 1;
        if ((s.movable || []).includes(piece)) {
            e.preventDefault();
            onPiece(s.current, piece);
        }
    }
});

// ---------- wiring ----------

bindSegment("modeSeg", (v) => {
    setup.mode = v;
    renderSetup();
});
bindSegment("playersSeg", (v) => {
    setup.players = +v;
    renderSetup();
});
bindSegment("humansSeg", (v) => {
    setup.humans = +v;
    renderSetup();
});

$("btnNew").onclick = openSetup;
$("btnBack").onclick = onBack;
$("btnStart").onclick = startGame;
$("btnQuitMenu").onclick = () => ($("bye").hidden = false);
$("btnRulesMenu").onclick = () => $("rules").showModal();
$("btnRules").onclick = () => $("rules").showModal();
$("btnCloseRules").onclick = () => $("rules").close();
$("btnRoll").onclick = onRoll;
$("btnRestart").onclick = onRestart;
$("btnNewGame").onclick = onNewGame;
$("btnQuit").onclick = onQuit;

$("winAgain").onclick = onRestart;
$("winNew").onclick = onNewGame;
$("winMenu").onclick = onQuit;
$("winView").onclick = hideWin;
$("win").addEventListener("keydown", (e) => {
    if (e.key === "Escape") hideWin();
});

initTheme();
initCb();
renderToolbar();
initBoard($("board"));
initDice($("dice"));
api.getState()
    .then((s) => setState(s, { reset: true }))
    .catch(() => showScreen("menu"));