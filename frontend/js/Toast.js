// Toast.js: short messages that appear over the board and fade away.

const MAX_TOASTS = 3;
const LIFE_MS = 2600;

export function toast(text, kind = "info") {
    const box = document.getElementById("toasts");
    if (!box) return;
    while (box.children.length >= MAX_TOASTS) box.firstChild.remove();

    const el = document.createElement("div");
    el.className = "toast " + kind;
    el.textContent = text;
    box.appendChild(el);

    setTimeout(() => {
        el.classList.add("out");
        setTimeout(() => el.remove(), 300);
    }, LIFE_MS);
}

export function clearToasts() {
    const box = document.getElementById("toasts");
    if (box) box.innerHTML = "";
}