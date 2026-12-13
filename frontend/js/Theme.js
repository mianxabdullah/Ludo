// Theme.js: classic and night themes. The choice is remembered between visits.

const KEY = "ludo.theme";
const THEMES = ["classic", "night"];
const BAR_COLOUR = { classic: "#0d0f2e", night: "#03040c" };

function apply(theme) {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", BAR_COLOUR[theme]);
}

export function getTheme() {
    return document.documentElement.dataset.theme || "classic";
}

export function initTheme() {
    let theme = "classic";
    try {
        theme = localStorage.getItem(KEY) || theme;
    } catch {
        // Storage can be blocked. The default theme is used.
    }
    if (!THEMES.includes(theme)) theme = "classic";
    apply(theme);
    return theme;
}

export function toggleTheme() {
    const next = getTheme() === "classic" ? "night" : "classic";
    apply(next);
    try {
        localStorage.setItem(KEY, next);
    } catch {
        // Not saved, still applied for this visit.
    }
    return next;
}

// Colour-blind aids: shapes and numbers on pawns and yards.
const CB_KEY = "ludo.cb";

export const getCb = () => document.documentElement.dataset.cb === "on";

export function initCb() {
    try {
        if (localStorage.getItem(CB_KEY) === "1") document.documentElement.dataset.cb = "on";
    } catch {
        // Storage can be blocked. The aids start off.
    }
}

export function toggleCb() {
    const on = !getCb();
    if (on) document.documentElement.dataset.cb = "on";
    else delete document.documentElement.dataset.cb;
    try {
        localStorage.setItem(CB_KEY, on ? "1" : "0");
    } catch {
        // Not saved, still applied for this visit.
    }
    return on;
}