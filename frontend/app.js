// app.js - UI Layer. Draws the state and sends clicks to the API.

const API = "/api";
const START = { red: 0, green: 13, yellow: 26, blue: 39 };
const SAFE = [0, 8, 13, 21, 26, 34, 39, 47]; // same as backend config

// 52 track squares as [column, row] on a 15x15 grid, clockwise from red start.
const TRACK = (() => {
    const t = [];
    const add = (c, r) => t.push([c, r]);
    for (let c = 1; c <= 5; c++) add(c, 6);
    for (let r = 5; r >= 0; r--) add(6, r);
    add(7, 0); add(8, 0);
    for (let r = 1; r <= 5; r++) add(8, r);
    for (let c = 9; c <= 14; c++) add(c, 6);
    add(14, 7); add(14, 8);
    for (let c = 13; c >= 9; c--) add(c, 8);
    for (let r = 9; r <= 14; r++) add(8, r);
    add(7, 14); add(6, 14);
    for (let r = 13; r >= 9; r--) add(6, r);
    for (let c = 5; c >= 0; c--) add(c, 8);
    add(0, 7); add(0, 6);
    return t;
})();

// Home column squares (steps 51..55). Step 56 is the centre.
const HOME = {
    red: (i) => [1 + i, 7],
    green: (i) => [7, 1 + i],
    yellow: (i) => [13 - i, 7],
    blue: (i) => [7, 13 - i],
};
const FINISH = { red: [6.5, 7], green: [7, 6.5], yellow: [7.5, 7], blue: [7, 7.5] };

// Start area slots and yard corners.
const YARD = { red: [0, 0], green: [9, 0], yellow: [9, 9], blue: [0, 9] };
const SLOTS = {
    red: [[2, 2], [4, 2], [2, 4], [4, 4]],
    green: [[10, 2], [12, 2], [10, 4], [12, 4]],
    yellow: [[10, 10], [12, 10], [10, 12], [12, 12]],
    blue: [[2, 10], [4, 10], [2, 12], [4, 12]],
};

let state = null;
let log = [];
let cpuTimer = null;
let noticeTimer = null;

const $ = (id) => document.getElementById(id);

function show(id) {
    ["menu", "setup", "game"].forEach((s) => ($(s).hidden = s !== id));
}

function flash(text) {
    $("notice").textContent = text;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => ($("notice").textContent = ""), 2500);
}

async function api(path, body) {
    const res = await fetch(API + path, {
        method: body === undefined ? "GET" : "POST",
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
        throw new Error(typeof data.detail === "string" ? data.detail : "Invalid request.");
    }
    return data;
}

// ---------- board ----------

function initBoard() {
    const b = $("board");
    b.innerHTML = "";

    const pct = (v) => (v * 100) / 15 + "%";
    const cell = (c, r, cls, text = "") => {
        const d = document.createElement("div");
        d.className = "cell " + cls;
        d.style.left = pct(c);
        d.style.top = pct(r);
        d.textContent = text;
        b.appendChild(d);
    };

    for (const colour in YARD) {
        const y = document.createElement("div");
        y.className = "yard " + colour;
        y.style.left = pct(YARD[colour][0]);
        y.style.top = pct(YARD[colour][1]);
        b.appendChild(y);
        SLOTS[colour].forEach(([c, r]) => {
            const s = document.createElement("div");
            s.className = "slot";
            s.style.left = pct(c);
            s.style.top = pct(r);
            b.appendChild(s);
        });
    }

    const startColour = Object.fromEntries(Object.entries(START).map(([c, v]) => [v, c]));
    TRACK.forEach(([c, r], i) => {
        cell(c, r, startColour[i] || "", SAFE.includes(i) ? "★" : "");
    });

    for (const colour in HOME) {
        for (let i = 0; i < 5; i++) {
            const [c, r] = HOME[colour](i);
            cell(c, r, colour);
        }
    }

    const centre = document.createElement("div");
    centre.className = "centre";
    centre.textContent = "HOME";
    b.appendChild(centre);

    const layer = document.createElement("div");
    layer.id = "pieces";
    b.appendChild(layer);
}

// [column, row] of a piece. Can be fractional for the centre.
function position(colour, step, idx) {
    if (step === -1) return SLOTS[colour][idx];
    if (step <= 50) return TRACK[(START[colour] + step) % 52];
    if (step === 56) return FINISH[colour];
    return HOME[colour](step - 51);
}

function drawPieces(s) {
    const layer = $("pieces");
    layer.innerHTML = "";

    // Group pieces by position so shared squares can be spread out.
    const groups = {};
    s.players.forEach((p, pi) =>
        p.pieces.forEach((step, i) => {
            const [c, r] = position(p.colour, step, i);
            (groups[c + "," + r] ||= []).push({ pi, i, c, r, colour: p.colour });
        })
    );

    const movable = s.movable || [];
    for (const key in groups) {
        const list = groups[key];
        list.forEach((item, k) => {
            const el = document.createElement("button");
            el.className = "piece " + item.colour;
            el.title = `${s.players[item.pi].name} (${item.colour}) piece ${item.i + 1}`;
            el.style.left = ((item.c + 0.5) * 100) / 15 + "%";
            el.style.top = ((item.r + 0.5) * 100) / 15 + "%";
            const dx = (k - (list.length - 1) / 2) * 8;
            el.style.transform = `translate(calc(-50% + ${dx}px), -50%)`;
            if (item.pi === s.current && movable.includes(item.i)) el.classList.add("movable");
            el.onclick = () => onPiece(item.pi, item.i);
            layer.appendChild(el);
        });
    }
}

// ---------- render ----------

function render(s) {
    const p = s.players[s.current];
    $("turn").textContent = s.finished
        ? `${s.players[s.winner].name} wins!`
        : `${p.name}'s turn (${p.colour})`;
    $("dice").textContent = s.last_roll ?? "-";
    $("btnRoll").disabled = s.finished || p.is_cpu || s.phase !== "roll";

    $("progress").innerHTML = s.players
        .map(
            (q, i) => `
      <div class="player-row ${i === s.current ? "active" : ""}">
        <span class="dot ${q.colour}"></span>
        ${q.name} (${q.colour}${q.is_cpu ? ", CPU" : ""}):
        start ${q.progress.at_start} · board ${q.progress.on_board} · done ${q.progress.finished}
      </div>`
        )
        .join("");

    $("log").innerHTML = log.slice(-6).map((t) => `<li>${t}</li>`).join("");
    drawPieces(s);
}

function apply(s) {
    state = s;
    clearTimeout(cpuTimer);
    if (!s.in_game) {
        show("menu");
        return;
    }
    (s.events || []).forEach((e) => log.push(e));
    show("game");
    render(s);
    if (!s.finished && s.players[s.current].is_cpu) {
        cpuTimer = setTimeout(cpuStep, 500);
    }
}

// ---------- actions ----------

async function cpuStep() {
    try {
        apply(await api("/cpu-step", {}));
    } catch (e) {
        flash(e.message);
    }
}

async function onRoll() {
    try {
        apply(await api("/roll", {}));
    } catch (e) {
        flash(e.message);
    }
}

async function onPiece(playerIndex, pieceIndex) {
    if (playerIndex !== state.current) {
        flash("This is not your piece.");
        return;
    }
    try {
        apply(await api("/move", { piece: pieceIndex }));
    } catch (e) {
        flash(e.message);
    }
}

function sure() {
    return state.finished || confirm("Are you sure?");
}

async function onRestart() {
    if (!sure()) return;
    log = [];
    apply(await api("/restart", {}));
}

async function onQuit() {
    if (!sure()) return;
    log = [];
    apply(await api("/quit", {}));
}

function onNewGame() {
    if (!sure()) return;
    clearTimeout(cpuTimer);
    openSetup();
}

// ---------- setup ----------

function openSetup() {
    $("setupError").textContent = "";
    refreshSetup();
    show("setup");
}

function refreshSetup() {
    const multi = $("mode").value === "multi";
    const n = +$("players").value;
    $("humansRow").hidden = !multi;

    if (multi) {
        const old = +$("humans").value || 2;
        $("humans").innerHTML = "";
        for (let i = 2; i <= n; i++) {
            $("humans").add(new Option(i, i));
        }
        $("humans").value = Math.min(Math.max(old, 2), n);
    }

    const h = multi ? +$("humans").value : 1;
    $("names").innerHTML = "";
    for (let i = 0; i < h; i++) {
        const label = document.createElement("label");
        label.innerHTML = `Name ${i + 1}
      <input maxlength="12" placeholder="Player ${i + 1}">`;
        $("names").appendChild(label);
    }
}

async function startGame() {
    const multi = $("mode").value === "multi";
    const body = {
        mode: $("mode").value,
        players: +$("players").value,
        humans: multi ? +$("humans").value : 1,
        names: [...$("names").querySelectorAll("input")].map((i) => i.value),
    };
    try {
        log = [];
        apply(await api("/new", body));
    } catch (e) {
        $("setupError").textContent = e.message;
    }
}

// ---------- wiring ----------

$("btnNew").onclick = openSetup;
$("btnBack").onclick = () => (state && state.in_game ? show("game") : show("menu"));
$("btnQuitMenu").onclick = () => ($("bye").hidden = false);
$("btnRulesMenu").onclick = () => $("rules").showModal();
$("btnRules").onclick = () => $("rules").showModal();
$("btnCloseRules").onclick = () => $("rules").close();
$("mode").onchange = refreshSetup;
$("players").onchange = refreshSetup;
$("humans").onchange = refreshSetup;
$("btnStart").onclick = startGame;
$("btnRoll").onclick = onRoll;
$("btnRestart").onclick = onRestart;
$("btnNewGame").onclick = onNewGame;
$("btnQuit").onclick = onQuit;

initBoard();
api("/state").then(apply).catch(() => show("menu"));