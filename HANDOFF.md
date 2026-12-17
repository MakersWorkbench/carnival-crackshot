# Carnival Crackshot · Play

Extract the entire ZIP first. The game is already built. Use a desktop browser with WebGL 2.

**Windows x64** — Double-click **Play Carnival.cmd**. The portable ZIP includes the Node.js runtime in `runtime\node.exe`. No installation is needed when this file is present. The launcher starts a local server and opens a separate Microsoft Edge window with GPU acceleration requested. Allow the park to finish loading. F8 toggles the frame counter. The separate browser profile and scores stay on this computer under `%LOCALAPPDATA%\Carnival Crackshot Play`.

**Mac, Linux or packages without the Windows runtime** — Use [Node.js](https://nodejs.org/) 22 or newer. Open a terminal in the extracted folder and run `node server.mjs`. Leave it running and open [the game](http://127.0.0.1:4394/?fps) in a hardware-accelerated browser. Ctrl+C stops the foreground server. On Mac and Linux scores are under `~/.carnival-crackshot-play`. Opening index.html directly cannot serve the models or ticket wallet.

Pick a handle. Click to capture the mouse, use WASD to walk, Shift to hurry, and E at a sign to play or ride. Esc releases the pointer or steps away. Games earn tickets. Hot dogs, candy floss and popcorn cost one game ticket each. Press E to take each bite. Use Tab for the Prize Locker, M for music and O for settings and credits.

Scores and tickets are local to this copy and browser profile. A new copy starts empty. Keep your browser data and Locker key private. Online fonts may fall back to local fonts without an internet connection.

## Credits and notices

Original game by [The Makers Workbench](https://github.com/MakersWorkbench/carnival-crackshot). This is an independently modified playtest build. The in-game Credits include the original team and supporters. Guest and staff models were adapted from Innerscene’s CC0 characters. Furniture and planting reuse assets from the Combat game library.

See the notices folder for PlayCanvas, Cannon.js, meshoptimizer, Basis Universal and the Node.js license when the runtime is included. The original source checkout contained no top-level license. This package grants no new rights to the game or its art, music, names or third-party assets. Check with the original maintainers before distributing it further.
