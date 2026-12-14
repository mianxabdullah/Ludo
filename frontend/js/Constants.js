// Constants.js: board geometry and values shared by the UI modules.
// These mirror backend/config.py. The UI uses them only to draw, never to decide rules.

export const API = "/api";
// Pacing in milliseconds.
export const ROLL_MS = 800;            // dice tumble before the result is shown
export const CPU_ROLL_DELAY_MS = 450;  // pause before the computer rolls
export const CPU_MOVE_DELAY_MS = 700;  // pause while the computer "thinks" about a move

export const TRACK_SQUARES = 52;
export const START = { red: 0, green: 13, yellow: 26, blue: 39 };
export const SAFE = [0, 8, 13, 21, 26, 34, 39, 47];

export const STEP_YARD = -1;
export const LAST_TRACK_STEP = 50;
export const STEP_FINAL = 56;

// Colours of the seats in order. Two players sit in opposite corners.
export const SEAT_COLOURS = {
    2: ["red", "yellow"],
    3: ["red", "green", "yellow"],
    4: ["red", "green", "yellow", "blue"],
};

// 52 track squares as [column, row] on a 15x15 grid, clockwise from the red start.
export const TRACK = (() => {
    const t = [];
    const add = (c, r) => t.push([c, r]);
    for (let c = 1; c <= 5; c++) add(c, 6);
    for (let r = 5; r >= 0; r--) add(6, r);
    add(7, 0);
    add(8, 0);
    for (let r = 1; r <= 5; r++) add(8, r);
    for (let c = 9; c <= 14; c++) add(c, 6);
    add(14, 7);
    add(14, 8);
    for (let c = 13; c >= 9; c--) add(c, 8);
    for (let r = 9; r <= 14; r++) add(8, r);
    add(7, 14);
    add(6, 14);
    for (let r = 13; r >= 9; r--) add(6, r);
    for (let c = 5; c >= 0; c--) add(c, 8);
    add(0, 7);
    add(0, 6);
    return t;
})();

// Home column squares (steps 51 to 55). Step 56 is the centre.
export const HOME = {
    red: (i) => [1 + i, 7],
    green: (i) => [7, 1 + i],
    yellow: (i) => [13 - i, 7],
    blue: (i) => [7, 13 - i],
};

// Where a finished piece rests, next to the centre of its own side.
export const FINISH = {
    red: [6.2, 7],
    green: [7, 6.2],
    yellow: [7.8, 7],
    blue: [7, 7.8],
};

// Yard corners and the four slots of each yard.
export const YARD = { red: [0, 0], green: [9, 0], yellow: [9, 9], blue: [0, 9] };
export const SLOTS = {
    red: [[1.5, 1.5], [3.5, 1.5], [1.5, 3.5], [3.5, 3.5]],
    green: [[10.5, 1.5], [12.5, 1.5], [10.5, 3.5], [12.5, 3.5]],
    yellow: [[10.5, 10.5], [12.5, 10.5], [10.5, 12.5], [12.5, 12.5]],
    blue: [[1.5, 10.5], [3.5, 10.5], [1.5, 12.5], [3.5, 12.5]],
};