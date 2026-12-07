// Api.js: every call to the FastAPI backend. Each function resolves to a full game snapshot.

import { API } from "./Constants.js";

async function request(path, body) {
    let res;
    try {
        res = await fetch(API + path, {
            method: body === undefined ? "GET" : "POST",
            headers: { "Content-Type": "application/json" },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
    } catch {
        throw new Error("Cannot reach the server. Is uvicorn running?");
    }

    let data = null;
    try {
        data = await res.json();
    } catch {
        // Non-JSON body, handled below.
    }
    if (!res.ok) {
        const detail = data && typeof data.detail === "string" ? data.detail : "Invalid request.";
        throw new Error(detail);
    }
    return data;
}

export const getState = () => request("/state");
export const newGame = (body) => request("/new", body);
export const roll = () => request("/roll", {});
export const move = (piece) => request("/move", { piece });
export const cpuStep = () => request("/cpu-step", {});
export const restart = () => request("/restart", {});
export const quit = () => request("/quit", {});