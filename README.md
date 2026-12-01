# Carnival Crackshot

An all-ages carnival arcade shooting gallery that runs in your browser. Walk a 3D midway at night, step up to the **Mallard Lake Gallery**, pick up the BB gun and knock the ducks off the moving rails before the clock runs out.

![The Carnival Crackshot midway at night](docs/screenshots/midway.png)

## Play

- **WASD**: walk the midway, **drag**: look around
- **E** or **Step up to the booth**: start a round
- **Left mouse**: fire, **right mouse**: aim down sights, **R**: reload
- **M**: music, **Esc**: step away from the booth

A round lasts 45 seconds with 24 BBs (6 in the gun, 18 spare). Ducks ride four rails, and the higher and smaller the duck, the more it is worth (10, 20, 30 or 40 points). Your personal best is saved in your browser.

![Inside the Mallard Lake Gallery](docs/screenshots/booth.png)
![Aiming down sights](docs/screenshots/aiming.png)

## The contest

Carnival Crackshot is our entry in **[OpenGame Game Jam #1](https://opengame.io/jam)**, a $100,000 cash-prize jam for browser games. Every game must be created during the jam (it ran from November 17), and must be a complete, polished, static browser build with a root `index.html`, desktop mouse and keyboard controls, and no logins, installs, ads or payments. Games are judged equally on creativity, depth, fun, performance and visual fidelity, and entries close **December 18, 2026, 11:59 p.m. Pacific**. See the official [OpenGame rules](https://opengame.io/rules) for the authoritative details.

This repository is the public playable demo of our work in progress, hosted on Railway. The jam submission itself is a separate OpenGame deployment.

## How it is being built

- **Engine:** [PlayCanvas](https://playcanvas.com) 2.24 (Engine API), bundled with Vite
- **AI pair programmers:** ChatGPT Codex (Astra 6.2) and Claude Code (Opus 5.5)
- **Art:** the midway, booth, props and BB gun are modeled in Blender; the marquee lettering and title art were made with vector tools
- **Live-streamed:** the first stream, where we started building the game, is on YouTube: [We're Entering the OpenGame Game Jam! Vibe Coding a Carnival Shooting Gallery](https://youtube.com/live/QU4yr8EJrqc)

### Current state, and what comes next

Playable today: the walk-up 3D midway, the Mallard Lake moving-rail gallery with score, ammo, reloads, aim down sights and personal best, and music and sound. The long-term vision includes more attractions (paper silhouette targets, pop-up progression, long range and shotgun skeet), but the jam scope is not locked. Nothing beyond what is listed above as playable should be considered finished.

## Run it locally

```sh
npm install
npm run dev      # development server
npm test         # unit tests
npm run build    # static build into dist/
npm start        # serve dist/ (the same server Railway uses)
```

`npm start` is added in `package.json`; it runs `node server.mjs`, which serves `dist/` on `$PORT` and answers `/health`.

## Credits

Made by [The Makers Workbench](https://themakersworkbench.com) with AI assistance. Third-party assets and licenses are tracked in the project's development records.

Play it live: https://carnivalcrackshot.xyz
