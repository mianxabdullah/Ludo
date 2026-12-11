// Store.js: holds the latest snapshot and tells listeners what changed since the previous one.

let state = null;
let previous = null;
const listeners = new Set();

export const getState = () => state;
export const getPrevious = () => previous;

export function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

// Set reset to true after New Game, Restart or Quit so the diff does not report fake captures.
// Returns a promise that resolves when every listener (including animations) has finished.
export function setState(next, { reset = false } = {}) {
    previous = reset ? null : state;
    const before = previous;
    state = next;
    const diff = diffStates(before, next);
    return Promise.all([...listeners].map(async (fn) => fn(next, diff, before)));
}

// Piece changes between two snapshots. kind is one of: move, enter, finish, captured.
export function diffStates(a, b) {
    if (!a || !b || !a.in_game || !b.in_game) return [];
    if (a.players.length !== b.players.length) return [];

    const changes = [];
    b.players.forEach((player, pi) => {
        player.pieces.forEach((to, piece) => {
            const from = a.players[pi].pieces[piece];
            if (from === to) return;
            let kind = "move";
            if (to === -1) kind = "captured";
            else if (from === -1) kind = "enter";
            else if (to === 56) kind = "finish";
            changes.push({ player: pi, piece, from, to, kind });
        });
    });
    return changes;
}