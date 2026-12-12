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