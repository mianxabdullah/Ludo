// Pieces.js: draws every piece on the board and marks the ones the active player may move.

import { position } from "./Board.js";

export function drawPieces(layer, s, onPick) {
    layer.innerHTML = "";

    // Group pieces by square so pieces that share one can be spread apart.
    const groups = new Map();
    s.players.forEach((player, pi) =>
        player.pieces.forEach((step, i) => {
            const [c, r] = position(player.colour, step, i);
            const key = c + "," + r;
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push({ pi, i, c, r, colour: player.colour });
        })
    );

    const movable = s.movable || [];
    for (const list of groups.values()) {
        list.forEach((item, k) => {
            const el = document.createElement("button");
            el.type = "button";
            el.className = "piece " + item.colour;
            el.dataset.player = item.pi;
            el.dataset.piece = item.i;
            el.style.left = ((item.c + 0.5) * 100) / 15 + "%";
            el.style.top = ((item.r + 0.5) * 100) / 15 + "%";
            el.style.setProperty("--dx", (k - (list.length - 1) / 2) * 42 + "%");

            const canMove = item.pi === s.current && !s.players[item.pi].is_cpu && movable.includes(item.i);
            if (canMove) el.classList.add("movable");
            el.setAttribute(
                "aria-label",
                `${s.players[item.pi].name}, ${item.colour} piece ${item.i + 1}${canMove ? ", can move" : ""}`
            );
            el.onclick = () => onPick(item.pi, item.i);
            layer.appendChild(el);
        });
    }
}