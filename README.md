# Casino Lite Roulette

[**Play the live demo**](https://casino-lite-roulette.frog157.chatgpt.site) · [Run locally](#run-locally) · [How a spin works](#how-a-spin-works) · [Tests](#tests)

Casino Lite Roulette is a single-player European roulette game built with **Three.js, JavaScript, TypeScript and SQLite**. Place chips on a single-zero table, watch the croupier launch the ball, and review the payout in your spin history. All chips are virtual and have no cash value.

**Try it in a minute.** Open **Learn to play** for a guided spin that leaves your balance untouched. In **Practice**, put one chip on **32** and one on **Red**. Tap **Total bet** to see how the two bets overlap. The server checks both against the same result.

## Play

Choose a chip and tap the layout. The **Straight up** menu lets you select splits, streets, corners and six lines. Gold markers show the eligible positions. **Rebet** restores the last ticket for review. **Spin** submits it.

| Mode | Goal |
| --- | --- |
| Classic | Start with 1,000 chips and unlock table finishes in Club. |
| Practice | Explore coverage and potential payouts with a separate balance. |
| The climb | Reach 150 chips in eight spins. |
| Three wins | Finish ahead on three spins within six rounds. |
| Bullseye | Hit a single-number bet within ten spins. |

Use touch or a mouse, or press **1–6** to choose a chip, **Z** to undo, **C** to clear, **R** to rebet and **Space** to spin. The table menu includes reduced motion and a lightweight Canvas renderer.

## Run locally

Use **Node.js 24 or newer**. Three.js, fonts, audio and the glove mesh are bundled. The local server uses Node's built-in SQLite support, so there are no packages to install.

```sh
git clone https://github.com/Frog-157/CasinoLiteRoulette.git
cd CasinoLiteRoulette
npm start
```

Open [http://127.0.0.1:3001](http://127.0.0.1:3001). If you downloaded the ZIP, run `npm start` from the extracted project folder. Press **Ctrl+C** to stop the server.

### How local play stays separate

The hosted game runs on a Cloudflare Worker with D1 storage. This repository runs a guest-only TypeScript server bound to `127.0.0.1`. It creates a new database at `.data/roulette.sqlite` from [the empty schema](server/schema.sql). The browser keeps a random guest key so the same browser can resume its game.

All requests to `/api/roulette` go to the local server. A Content Security Policy limits network connections to the same origin. The server serves only the public game assets and the local API. The repository excludes hosting credentials, deployment configuration, live saves and account integration. The demo link above opens the hosted game separately.

## How a spin works

A ticket contains positions and chip amounts. The server checks the ticket against **157 legal positions**, the player's balance and a 500-chip limit. It draws one result, calculates the combined payout and saves the new balance and history together. The browser then animates the saved number.

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Game server
    participant D as Database
    B->>S: Ticket, table revision and spin ID
    S->>D: Read the saved table
    D-->>S: Balance and current revision
    S->>S: Validate ticket, draw number and settle bets
    S->>D: Update only if the revision still matches
    alt Update succeeded
        D-->>S: One table updated
        S-->>B: Saved number, balance and spin ID
        B->>B: Animate the winning pocket
    else Another tab already played
        D-->>S: No table updated
        S-->>B: Return the current table
    end
```

### Recovering a lost spin

During testing, a browser that dropped the game cookie could open a fresh table on every reconnect. The local client now keeps a random browser key in local storage. If storage is unavailable, the key lasts for the current page.

Two IDs solve different problems. A **revision** changes every time the server saves the table. If two tabs submit the same revision, only one update can succeed. A **spin ID** identifies a particular ticket. If the response is lost, the browser requests the saved table once and checks the latest spin ID before replaying the animation. It never automatically resubmits that ticket.

### Giving all 37 numbers equal weight

A random byte has 256 possible values. Dividing 256 by 37 leaves 34 extra values, so directly taking the remainder would favor some pockets. The server uses Web Crypto to draw bytes and accepts only values from 0 through 221. That gives each pocket exactly six possible values. It draws again for any byte from 222 through 255.

### Getting the ball into the right pocket

The wheel is arranged in European order, so **32** sits next to **0**. The renderer looks up the winning number's position in that order and converts the index to an angle. As the rotor slows, the ball bounces inward and settles at that angle relative to the rotor. Three.js and the Canvas fallback share the same motion calculations. If the page reloads, the game uses the last saved number to restore the ball.

## Tests

Run `npm test` from the project root. The 38 tests use temporary or in-memory databases and leave local play untouched.

- Check all **5,809** combinations of 157 betting positions and 37 results, plus overlapping bets and zero payouts.
- Simulate **5,000 spins** and compare each balance with an independent calculation.
- Race two tabs, interrupt a response after the save, restart the server and verify the recovered result.
- Check the ball's final position in all 37 pockets during normal, reduced-motion and restored play.
- Verify that the server delivers the game assets and rejects requests for private files and cross-origin moves.

## Where to look in the code

| File | Responsibility |
| --- | --- |
| [server/rules.mjs](server/rules.mjs) | Defines the board, validates positions, calculates payouts and tracks challenge progress. |
| [server/table.mjs](server/table.mjs) | Draws a number and checks the revision before committing a spin. |
| [server/local.ts](server/local.ts) | Serves the game and routes local guest requests. |
| [server/sqlite.mjs](server/sqlite.mjs) | Runs the table queries against a local SQLite file. |
| [public/roulette/connection.js](public/roulette/connection.js) | Keeps the browser key and checks spin receipts after a lost response. |
| [public/roulette/game.js](public/roulette/game.js) | Handles tickets, chip movement, history and the guided lesson. |
| [public/roulette/wheel.js](public/roulette/wheel.js) | Builds the wheel and coordinates the rotor and ball. |
| [public/roulette/croupier.js](public/roulette/croupier.js) | Animates the gloved hand as it picks up and launches the ball. |
| [tests/](tests/) | Covers rules, persistence, browser recovery and wheel alignment. |

## Credits

The game uses [Three.js](public/roulette/vendor/THREE-LICENSE.txt), [Cinzel](public/roulette/vendor/CINZEL-LICENSE.txt) and [Manrope](public/roulette/vendor/MANROPE-LICENSE.txt). The optional [glove builder](art-tools/sculpt-glove.py) uses Python, NumPy and SciPy. The finished mesh is included.

OpenAI Codex assisted with development. Sound generated the original track *Velvet Ace*, room ambience and sound effects.

Also in the series · [Casino Lite Blackjack](https://github.com/Frog-157/CasinoLite)
