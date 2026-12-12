# Shadowline Arena

A browser-based tactical multiplayer prototype. The repository starts with a small online arena and a Node.js game server.

## Requirements
- Node.js 20 or newer
- npm

## Run a server on your PC
1. Install Node.js LTS.
2. Download this repository or clone it:
   `git clone https://github.com/veniaminminaj-tech/cs2-but-made-by-me.git`
3. Open a terminal in the project folder.
4. Run `npm install`.
5. Run `npm start`.
6. Open `http://localhost:3000` in your browser.
7. To join from another PC on the same Wi-Fi, open `http://YOUR-PC-LAN-IP:3000` there. Allow Node.js through the Windows Firewall only on your private network.

## How to create an online game server
The game server is the Node.js process in `server/index.js`. It hosts rooms and relays validated player state using Socket.IO. GitHub stores the code; it does not keep the game server running.

For a public server:
1. Choose a hosting service that supports long-running Node.js processes and WebSocket connections.
2. Connect this GitHub repository and select the Node.js runtime.
3. Set the build command to `npm install` and the start command to `npm start`.
4. Set the health-check path to `/health` if the host supports it.
5. Use the public HTTPS address from the host to open the game. WebSocket connections will use the secure transport automatically.
6. Keep the server process running; a static website host such as GitHub Pages cannot host this multiplayer server.

For a private server on your own PC, run `npm start` and share your local network address with players on the same Wi-Fi. Hosting it publicly from home requires router/network configuration and should only be done with an adult's help.

## Current prototype features
- Room codes and up to 10 players per room
- Automatic Alpha/Bravo team assignment
- Basic 3D training arena
- WASD movement and mouse look
- Room chat
- Room-host Friendly Fire setting (the setting is stored and synchronized; damage/gameplay rules are not implemented yet)

## Next development steps
- Server-authoritative round state, scoring, and respawns
- Collision and objective logic
- WebRTC voice chat with push-to-talk and moderation controls
- Dedicated server browser and matchmaking
- Persistent player profiles and anti-cheat protections

This is an early prototype, not a finished competitive shooter.
