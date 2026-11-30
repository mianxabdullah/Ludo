# Ludo: Web Game with a FastAPI Backend

A web-based Ludo board-race game for 2 to 4 players. Each seat can be a human or a computer player. The browser draws the board, and a FastAPI server holds the Game State and enforces every rule.

Built for **Software Engineering & Project Management (Fall 2026)**, Department of Data Science, University of the Punjab (Section BSDSF24M, Instructor: Dr. Shahid Manzoor).

Related deliverables: D1 (Group Agreement), D2 (Requirements Elicitation), D3 (System Requirements Specification, Ludo Game Component).

## Team

| Member | Student ID |
|---|---|
| Ahad Ali Saeed | BSDSF24M031 |
| Sufyan Ahmad (Team Lead) | BSDSF24M018 |
| Abdullah Ayub | BSDSF24M029 |

## Features

- Two modes: **Single Player** (1 human vs computer players) and **Multiplayer** (2 or more humans on the same screen, remaining seats are computer players)
- 2, 3 or 4 players with colours red, green, yellow, blue (2 players sit in opposite corners)
- Names of 1 to 12 characters, duplicate names rejected, empty names become "Player N"
- Fair virtual dice (1 to 6), generated on the server
- Automatic move when only one move is possible, highlighted pieces when there is a choice
- Capture, safe squares, exact roll to finish, extra rolls
- Three-sixes rule (every complete group of three consecutive sixes is cancelled)
- Computer player with a simple priority: finish > capture > leave start > furthest piece
- Live progress panel (pieces at start, on board, finished) for every player
- Clear messages for invalid actions, with the game left unchanged
- Winner announcement, Restart, New Game and Quit during play and after the game
- Rules summary from the menu and the game screen

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript (no framework) |
| Backend | Python 3, FastAPI, Uvicorn, Pydantic |
| Communication | JSON over HTTP (REST) |
| Storage | None. Game State lives in server memory |

## Project Structure

```
Project/
├── backend/
│   ├── config.py        # All game settings in one place
│   ├── dice.py          # Dice Module
│   ├── state.py         # Game State (players, pieces, turn, winner)
│   ├── rules.py         # Rules Engine
│   ├── cpu.py           # CPU Player
│   ├── controller.py    # Game Controller (turn flow)
│   └── main.py          # FastAPI routes + static file serving
├── frontend/
│   ├── index.html       # Menu, setup, game screen, rules dialog
│   ├── style.css
│   └── app.js           # UI Layer
└── README.md
```

## Getting Started

### Requirements

- Python 3.10 or newer
- pip

### Install

```bash
python -m pip install fastapi uvicorn
```

### Run

Start the server from inside the `backend` folder:

```bash
cd backend
python -m uvicorn main:app --reload
```

Open **http://127.0.0.1:8000/** in your browser. FastAPI serves the `frontend/` folder at `/`.

Interactive API docs are available at **http://127.0.0.1:8000/docs**.

> **Windows note:** if `uvicorn` or `pip` is "not recognized", use `python -m uvicorn` and `python -m pip` as shown above. The commands must be run from `backend/`, because `main.py` is in that folder.

## How to Play

1. Click **New Game**.
2. Choose Single Player or Multiplayer, the number of players, and (in Multiplayer) the number of humans.
3. Enter names and click **Start Game**.
4. On your turn click **Roll**.
5. If one move is possible, it is made automatically. If several are possible, click one of the highlighted pieces.
6. The first player to bring all 4 pieces to the centre wins.

Computer players roll and move automatically about half a second apart.

## Game Rules

1. Each player has 4 pieces, all in the start area at the beginning.
2. Seats play in a fixed clockwise order. The first player is chosen at random.
3. On a turn the player rolls the dice once.
4. A piece leaves the start area only on a **6** and is placed on its own start square.
5. A piece on the track moves clockwise by the number rolled.
6. If only one move is possible the game makes it. Otherwise a human chooses, and the computer chooses by itself.
7. If no move is possible, the turn passes to the next player.
8. A piece needs an **exact roll** to reach the final destination.
9. Landing on a square with an opponent's piece **captures** it, and it returns to its start area.
10. Pieces on **safe squares** cannot be captured. Pieces can share a safe square.
11. A player never captures their own pieces. There are no blocking pairs.
12. Pieces in the home column cannot be captured.
13. A player rolls again after a **six**, after a **capture** and after a **piece reaches the final destination**. Extra rolls from a capture or a finish are taken after the current sequence of rolls has been played.
14. **Three-sixes rule.** Sixes are counted while they keep coming. When a different number appears, every complete group of three consecutive sixes is cancelled and only the remaining rolls are played.
    - `6, 6, 6, 4` plays only the `4`
    - Six sixes then `5` plays only the `5`
    - `6, 6, 6, 6, 3` plays one `6` and then the `3`
15. The first player with all 4 pieces at the final destination wins.
16. Restart, New Game and Quit are available at any point.

### Board parameters (defaults in `config.py`)

| Parameter | Value |
|---|---|
| Track | 52 squares, numbered 0 to 51 clockwise |
| Start squares | 0 (red), 13 (green), 26 (yellow), 39 (blue) |
| Star squares | 8, 21, 34, 47 |
| Safe squares | 0, 8, 13, 21, 26, 34, 39, 47 |
| Piece path | step -1 = start area, 0 = start square, 1 to 50 = track, 51 to 56 = home column, 56 = final destination |
| Exact finish | a piece at step `p` can use roll `r` only if `p + r <= 56` |

## Architecture

The game is split into six components. The browser only draws and sends clicks. The server decides everything.

```
Browser (frontend)                   FastAPI server (backend)
┌────────────────┐   HTTP / JSON   ┌───────────────────────────────┐
│   UI Layer     │ <────────────>  │ main.py (routes)              │
│ index.html     │                 │        │                      │
│ style.css      │                 │   Game Controller             │
│ app.js         │                 │    ├── Dice Module            │
└────────────────┘                 │    ├── Rules Engine           │
                                   │    ├── CPU Player             │
                                   │    └── Game State             │
                                   └───────────────────────────────┘
```

| Component | File | Responsibility |
|---|---|---|
| UI Layer | `frontend/app.js` | Draws board, pieces, dice, progress and messages. Sends actions to the API. Applies no rules. |
| Game Controller | `backend/controller.py` | Setup, turn order, roll/move flow, extra rolls, restart, new game, quit |
| Game State | `backend/state.py` | Seats, piece positions, current turn, winner |
| Dice Module | `backend/dice.py` | Random integer 1 to 6 using `random.SystemRandom` |
| Rules Engine | `backend/rules.py` | Valid moves, move check with reason, capture, finish, win, three-sixes cancel |
| CPU Player | `backend/cpu.py` | Chooses one valid move by priority. Uses the same dice and rules as a human |

### Turn flow

```
Roll
 ├─ 6?  -> store it, roll again
 └─ other number -> cancel complete groups of three sixes
                    -> play the kept rolls one by one
                         ├─ no valid move   -> "no possible move"
                         ├─ one valid move  -> move automatically
                         └─ several moves   -> player (or CPU) chooses
                    -> capture / piece finished?  -> extra roll after the sequence
                    -> all 4 pieces finished?      -> winner, game over
                    -> otherwise pass turn to next seat
```

## API Reference

Base URL: `http://127.0.0.1:8000/api`. All responses are the full game snapshot. Errors return HTTP 400 with `{"detail": "message"}`.

| Method | Route | Body | Purpose |
|---|---|---|---|
| GET | `/state` | none | Current game snapshot |
| POST | `/new` | `{"mode": "single" or "multi", "players": 2-4, "humans": n, "names": [..]}` | Start a new game |
| POST | `/roll` | none | Active human rolls the dice |
| POST | `/move` | `{"piece": 0-3}` | Active human moves a piece |
| POST | `/cpu-step` | none | One computer action (a roll or a move) |
| POST | `/restart` | none | Restart with the same settings |
| POST | `/quit` | none | End the game, back to the menu |

### Snapshot fields

| Field | Meaning |
|---|---|
| `in_game` | `false` when no game is running |
| `players` | name, colour, `is_cpu`, `pieces` (list of steps), `progress` |
| `current` | index of the active player |
| `phase` | `roll`, `move` or `over` |
| `movable` | piece indices the active player may choose |
| `last_roll` | last dice value shown |
| `events` | messages produced by the last action |
| `winner`, `finished` | result of the game |

### Example

```bash
curl -X POST http://127.0.0.1:8000/api/new \
  -H "Content-Type: application/json" \
  -d '{"mode":"single","players":2,"names":["Abdullah"]}'
```

## Configuration

All values that can change are in `backend/config.py` (NFR 5.6.1): number of players, pieces per player, track length, start and safe squares, final step, and the number of consecutive sixes that cancel (`SIX_CANCEL_GROUP`). The CPU pace is set by the 500 ms timer in `frontend/app.js`.

## Quick Tests

Run these inside `backend/`.

```bash
# Dice is fair (each value near 10000)
python -c "import dice, collections; print(collections.Counter(dice.roll() for _ in range(60000)))"

# Three-sixes rule. Expected: [4] [5] [6, 3] [2]
python -c "import rules; print(rules.resolve_rolls(3,4), rules.resolve_rolls(6,5), rules.resolve_rolls(4,3), rules.resolve_rolls(0,2))"

# CPU prefers finishing. Expected: 2
python -c "from state import GameState; import cpu, rules; g=GameState([{'name':'A','is_cpu':True},{'name':'B','is_cpu':True}]); g.current=0; g.players[0].pieces=[10,-1,50,-1]; print(cpu.choose_piece(g,6,rules.valid_moves(g,6)))"
```

## Mapping to D3 Requirements

| D3 requirement | Where it is implemented |
|---|---|
| REQ-PLAYER1.1 Start a new game | `index.html` menu, `app.js` |
| REQ-PLAYER2.1 Mode, seats, names | `controller.new_game`, setup screen |
| REQ-PLAYER5.1 Rules summary | Rules dialog in `index.html` |
| REQ-PLAYER6.1 Roll the dice | `dice.py`, `controller._do_roll` |
| REQ-PLAYER7.1 Move a piece | `controller._advance`, `rules.apply_move` |
| REQ-PLAYER8.1 Turn management | `state.next_turn`, turn banner in `app.js` |
| REQ-PLAYER9.1 Reject invalid moves | `rules.check_move`, `GameError` messages |
| REQ-PLAYER10.1 Capture | `rules.apply_move` |
| REQ-PLAYER12.1 Progress and redraw | `state.Player.progress`, `render()` in `app.js` |
| REQ-PLAYER13.1 Computer player | `cpu.py`, `controller.cpu_step` |
| REQ-PLAYER15.1 Announce winner | `rules.apply_move`, `controller._do_move` |
| REQ-PLAYER16.1 Restart, New Game, Quit | `controller.restart`, `controller.quit`, control buttons |
| NFR 5.6.1 Rules only in Rules Engine | `rules.py`, `config.py` |
| NFR 5.7.1 Fair dice, CPU has no advantage | `dice.py`, `cpu.py` |

## Deviation from D3

D3 specified a fully client-side game with no server (NFR 5.2.1, Section 3.4). This implementation moves the back end (Game Controller, Rules Engine, Dice Module, CPU Player, Game State) to a FastAPI server, while keeping the same six components and responsibilities. The UI Layer still applies no rules. The component split, rules and requirement behaviour are unchanged. Only the deployment changed, so the game now needs the Python server running instead of being a static page.

## Known Limitations

- One game at a time. The server keeps a single shared game, so all browser tabs see the same game.
- Multiplayer is hot-seat (humans share one screen). It is not online multiplayer.
- Game State is in memory only. Restarting the server clears the game, and refreshing the page resumes the running game.
- No automated test suite yet. Only the quick tests above.
- The "Quit" button on the main menu only shows a closing message, since a web page cannot close the tab by itself.

## Possible Future Work

- Per-game IDs and WebSockets for real online multiplayer
- Automated tests with `pytest` for the Rules Engine
- Smarter CPU strategy (safe-square awareness)
- Sound effects and piece animations