# Carnival Crackshot

An all-ages carnival arcade shooting gallery that runs in your browser. Walk a 3D midway at night, step up to the **Mallard Lake Gallery**, pick up the BB gun and knock the ducks off the moving rails before the clock runs out.

![The Carnival Crackshot midway at night](docs/screenshots/midway.png)

## Play

- **WASD** walks the midway. **Shift** lets you hurry. Click the game for mouse capture and look around. **Esc** releases the pointer. Browsers that disable pointer lock still support drag to look.
- **E** starts a round at a booth, boards a ride or buys a snack at a stand. When carrying food, **E** takes a bite.
- **Left mouse**: fire, **right mouse**: aim down sights, **R**: reload
- **M**: music, **Esc**: step away from the booth or leave a ride

A Mallard Lake round lasts 60 seconds with 24 BBs (6 in the gun, 18 spare). Ducks ride four rails, and the higher and smaller the duck, the more it is worth (10, 20, 30 or 40 points). Your personal best is saved in your browser.

### Explore the park

Follow the lamp-lined paths through the arches at either end of the first midway. The west path wraps around the Prize Counter and connects to the far side of the second midway. The east paths beside the Hall of Fame lead to Tiny Tank Rally, Sky Clipper and Golden Gallop.

- Approach a ride sign and press **E** (controller **A**, touch **RIDE**). Look around with the mouse, right stick or a drag. A complete ride returns you to the same entrance. You can also leave early.
- Rattler and Backwoods Bolt reserve the front row for you. Watch the other passengers board, then face the lift automatically.
- In Tiny Tank Rally, use **W/S** to accelerate or reverse, **A/D** to steer within the lane, and **E** for the horn. Touch and controller players can drive with the left stick. Complete one lap through the checkered gates. **Esc** leaves the kart.
- At **Hot Dogs** by the west exit, **Candy Floss** past the Hall of Fame, and **Popcorn** between Lookout and Comet Flyer, press **E** to spend one game ticket. Press **E** to eat each of three bites. Use **BUY** and **EAT** on touchscreens. Snacks are for the current visit and do not enter the prize collection.
- **M** also toggles the carousel music. Ride motors, wind, track noise and the kart horn play independently of music.
- The 60 visitors move between booths, the arcade and ride entrances, sometimes pausing on a bench. Each of the three snack stands has a server. Their play is animated locally and has no effect on your scores, tickets or ability to enter a game.

### Ride materials and assets

The added rides reference the midway's existing oiled walnut, boardwalk, blackened iron and brushed brass GPU textures. The shader in `ride-materials.js` uses each beam's local axes for grain and the sky texture for reflections. `ride-audio.js` synthesizes the ride sounds and the original carousel waltz when you board.

The added bench, lamp, shrub and tree models come from the local Combat game asset library. Sam, Maya and Jordan are adaptations of the Innerscene CC0 character assets from that project. The packed costumes and both detail levels are included in this repository. Repacking is optional and requires the original three evac GLBs. Run `node scripts/guest-pack.mjs "path/to/Combat game/game/assets"` to regenerate the two guests files in `textures/`.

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
