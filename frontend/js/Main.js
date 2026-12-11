// Main.js: wires the buttons, runs the CPU loop and re-renders whenever the state changes.

import * as api from "./Api.js";
import { getState, setState, subscribe } from "./Store.js";
import { initBoard } from "./Board.js";
import { drawPieces } from "./Pieces.js";
import { playMoves } from "./Anim.js";
import { $, esc, showScreen, flash, pushLog, clearLog, renderPanel } from "./Ui.js";
import { initDice, startRoll, settleRoll, cancelRoll } from "./Dice.js";
import { ROLL_MS, CPU_ROLL_DELAY_MS, CPU_MOVE_DELAY_MS, SEAT_COLOURS } from "./Constants.js";

let cpuTimer = null;
let busy = false;

// ---------- state changes ----------

subscribe(async (s, diff, prev) => {
    clearTimeout(cpuTimer);
    if (!s.in_game) {
        showScreen("menu");
        return;
    }
    if (!prev) showScreen("game");

    // Replay the moves of this action before the panel reveals the new turn.
    const sameGame = prev && prev.in_game && prev.players.length === s.players.length;
    if (sameGame && s.moves && s.moves.length) await playMoves($("pieces"), s, s.moves);

    pushLog(s.events);
    renderPanel(s);
    drawPieces($("pieces"), s, onPiece);
    scheduleCpu(s);
});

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

// A roll tumbles the dice, waits for the server, then reveals the result and updates the state.
async function rollAction(fetcher) {
    if (busy) return;
    busy = true;
    const dice = $("dice");
    $("btnRoll").disabled = true;
    $("btnRoll").textContent = "Rolling...";
    startRoll(dice);
    try {
        const [next] = await Promise.all([fetcher(), sleep(ROLL_MS)]);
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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

function sure() {
    const s = getState();
    return (s && s.finished) || confirm("Are you sure?");
}

function onRestart() {
    if (!sure()) return;
    clearLog();
    act(api.restart, { reset: true });
}

function onQuit() {
    if (!sure()) return;
    clearLog();
    act(api.quit, { reset: true });
}

function onNewGame() {
    if (!sure()) return;
    clearTimeout(cpuTimer);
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

function startGame() {
    const multi = setup.mode === "multi";
    const body = {
        mode: setup.mode,
        players: setup.players,
        humans: multi ? setup.humans : 1,
        names: [...$("names").querySelectorAll("input")].map((input) => input.value),
    };
    clearLog();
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

initBoard($("board"));
initDice($("dice"));
api.getState()
    .then((s) => setState(s, { reset: true }))
    .catch(() => showScreen("menu"));