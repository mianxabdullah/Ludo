# main.py
# FastAPI routes. Only passes requests to the controller.
# Run (inside backend/): uvicorn main:app --reload

from pathlib import Path
from typing import List, Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from controller import Controller, GameError

# Windows can map .js to text/plain through its registry, and browsers refuse to run
# ES modules served that way. These types are set explicitly so the result never
# depends on the machine.
FRONTEND_TYPES = {
    ".js": "text/javascript",
    ".css": "text/css",
    ".html": "text/html",
    ".svg": "image/svg+xml",
}


class FrontendFiles(StaticFiles):
    def file_response(self, full_path, *args, **kwargs):
        response = super().file_response(full_path, *args, **kwargs)
        media_type = FRONTEND_TYPES.get(Path(str(full_path)).suffix.lower())
        if media_type:
            response.headers["content-type"] = media_type + "; charset=utf-8"
        return response

app = FastAPI(title="Ludo")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

game = Controller()  # one game at a time


class NewGame(BaseModel):
    mode: Literal["single", "multi"]
    players: int
    humans: int = 1
    names: List[str] = []


class Move(BaseModel):
    piece: int


def run(action, *args):
    try:
        return action(*args)
    except GameError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/state")
def get_state():
    return game.snapshot()


@app.post("/api/new")
def new_game(body: NewGame):
    return run(game.new_game, body.mode, body.players, body.humans, body.names)


@app.post("/api/restart")
def restart():
    return run(game.restart)


@app.post("/api/quit")
def quit_game():
    return run(game.quit)


@app.post("/api/roll")
def roll():
    return run(game.roll)


@app.post("/api/move")
def move(body: Move):
    return run(game.move, body.piece)


@app.post("/api/cpu-step")
def cpu_step():
    return run(game.cpu_step)


# Serve the frontend (step 7). Must stay last.
FRONTEND = Path(__file__).resolve().parent.parent / "frontend"
if FRONTEND.exists():
    app.mount("/", FrontendFiles(directory=FRONTEND, html=True), name="frontend")