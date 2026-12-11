// Dice.js: a 3D CSS dice. initDice builds it, showDice sets a face, startRoll and settleRoll animate a roll.

const PIPS = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
};

// Fixed tilt so the top and side of the cube stay visible, then the rotation that brings a face to the front.
const TILT = "rotateX(-24deg) rotateY(-30deg)";
const FACE = {
    1: "rotateX(0deg) rotateY(0deg)",
    2: "rotateY(-90deg)",
    3: "rotateX(-90deg)",
    4: "rotateX(90deg)",
    5: "rotateY(90deg)",
    6: "rotateY(180deg)",
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const cubeOf = (el) => el.querySelector(".cube");
const poseOf = (value) => TILT + " " + FACE[value || 1];

export function initDice(el) {
    el.innerHTML = "";
    const cube = document.createElement("div");
    cube.className = "cube";
    for (let v = 1; v <= 6; v++) {
        const face = document.createElement("div");
        face.className = "face f" + v;
        for (let i = 0; i < 9; i++) {
            const pip = document.createElement("span");
            pip.className = "pip" + (PIPS[v].includes(i) ? " on" : "");
            face.appendChild(pip);
        }
        cube.appendChild(face);
    }
    el.appendChild(cube);
    showDice(el, null);
}

// Instant face change. Ignored while a roll animation is running.
export function showDice(el, value) {
    if (el._rolling) return;
    const cube = cubeOf(el);
    if (!cube) return;
    cube.style.transform = poseOf(value);
    el.classList.toggle("blank", !value);
    el.setAttribute("aria-label", value ? `Dice shows ${value}` : "Dice, not rolled yet");
}

export function startRoll(el) {
    el._rolling = true;
    el.classList.remove("fresh", "blank");
    el.setAttribute("aria-label", "Dice rolling");
    if (!reducedMotion()) el.classList.add("tumbling");
}

export async function settleRoll(el, value) {
    const cube = cubeOf(el);
    el.classList.remove("tumbling", "blank");
    el._rolling = false;

    const final = poseOf(value);
    cube.style.transform = final;
    if (!reducedMotion()) {
        const spin = cube.animate(
            [{ transform: TILT + " rotateX(320deg) rotateY(400deg) rotateZ(25deg)" }, { transform: final }],
            { duration: 520, easing: "cubic-bezier(0.2, 0.8, 0.25, 1)" }
        );
        el.animate(
            [
                { transform: "translateY(0)" },
                { transform: "translateY(-16px)", offset: 0.35 },
                { transform: "translateY(0)", offset: 0.65 },
                { transform: "translateY(-5px)", offset: 0.82 },
                { transform: "translateY(0)" },
            ],
            { duration: 520 }
        );
        await spin.finished.catch(() => { });
    }

    el.setAttribute("aria-label", `Dice shows ${value}`);
    el.classList.add("fresh");
    clearTimeout(el._freshTimer);
    el._freshTimer = setTimeout(() => el.classList.remove("fresh"), 1500);
}

// Stops a roll that failed and restores the previous face.
export function cancelRoll(el, value) {
    el.classList.remove("tumbling");
    el._rolling = false;
    showDice(el, value);
}