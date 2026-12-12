const path = require("node:path");
const http = require("node:http");
const express = require("express");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.ALLOWED_ORIGIN || "*" },
  pingInterval: 10000,
  pingTimeout: 20000
});

const PORT = Number(process.env.PORT || 3000);
const MAX_PLAYERS = 10;
const TICK_RATE = 20;
const ARENA_LIMIT = 48;
const rooms = new Map();
const MAPS = ["Dust District", "Harbor", "Neon Yard", "Old Town", "Foundry"];
let mapCursor = 0;

app.use(express.static(path.join(__dirname, "..", "public")));
app.get("/health", (_req, res) => res.json({ ok: true, service: "shadowline-arena" }));

function roomFor(code, selectedMap) {
  if (!rooms.has(code)) {
    rooms.set(code, {
      code,
      players: new Map(),
      settings: { friendlyFire: false, mode: "TDM", maxPlayers: MAX_PLAYERS },
      map: MAPS.includes(selectedMap) ? selectedMap : MAPS[mapCursor++ % MAPS.length],
      createdAt: Date.now()
    });
  }
  return rooms.get(code);
}

function publicState(room) {
  return {
    code: room.code,
    settings: room.settings,
    map: room.map,
    players: [...room.players.values()].map(({ id, name, team, x, z, yaw, ready }) =>
      ({ id, name, team, x, z, yaw, ready }))
  };
}

function sendRoom(room) {
  io.to(room.code).emit("state", publicState(room));
}

function cleanName(value) {
  return String(value || "Player").replace(/[^\p{L}\p{N}_ -]/gu, "").trim().slice(0, 16) || "Player";
}

io.on("connection", (socket) => {
  function addPlayer(socket, room, name, reply) {
    const code = room.code;
    if (room.players.size >= room.settings.maxPlayers) return reply({ ok: false, error: "Room is full" });

    const teamA = [...room.players.values()].filter(p => p.team === "A").length;
    const teamB = [...room.players.values()].filter(p => p.team === "B").length;
    const player = {
      id: socket.id,
      name: cleanName(name),
      team: teamA <= teamB ? "A" : "B",
      x: teamA <= teamB ? -8 : 8,
      z: 0,
      yaw: 0,
      ready: false,
      lastUpdate: 0
    };

    socket.join(code);
    socket.data.roomCode = code;
    room.players.set(socket.id, player);
    reply({ ok: true, id: socket.id, roomCode: code, state: publicState(room) });
    sendRoom(room);
  }

  socket.on("join", ({ roomCode, name } = {}, reply = () => {}) => {
    const code = String(roomCode || "PUBLIC").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12) || "PUBLIC";
    addPlayer(socket, roomFor(code), name, reply);
  });

  socket.on("createRoom", ({ name, map } = {}, reply = () => {}) => {
    let code;
    do { code = "ROOM-" + Math.random().toString(36).slice(2, 7).toUpperCase(); }
    while (rooms.has(code));
    const selectedMap = MAPS.includes(map) ? map : MAPS[0];
    addPlayer(socket, roomFor(code, selectedMap), name, reply);
  });

  socket.on("quickJoin", ({ name } = {}, reply = () => {}) => {
    let room = [...rooms.values()].filter(r => r.code !== "TRAINING" && r.players.size < r.settings.maxPlayers).sort((a,b) => b.players.size - a.players.size)[0];
    if (!room) room = roomFor("MATCH-" + Math.random().toString(36).slice(2,7).toUpperCase());
    addPlayer(socket, room, name, reply);
  });

  socket.on("move", (input = {}) => {
    const room = rooms.get(socket.data.roomCode);
    const player = room?.players.get(socket.id);
    if (!player) return;
    const now = Date.now();
    if (now - player.lastUpdate < 35) return;
    player.lastUpdate = now;

    const x = Number(input.x);
    const z = Number(input.z);
    const yaw = Number(input.yaw);
    if (![x, z, yaw].every(Number.isFinite)) return;
    player.x = Math.max(-ARENA_LIMIT, Math.min(ARENA_LIMIT, x));
    player.z = Math.max(-ARENA_LIMIT, Math.min(ARENA_LIMIT, z));
    player.yaw = ((yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    socket.to(room.code).emit("playerMoved", {
      id: player.id, x: player.x, z: player.z, yaw: player.yaw
    });
  });

  socket.on("chat", ({ text } = {}) => {
    const room = rooms.get(socket.data.roomCode);
    const player = room?.players.get(socket.id);
    if (!room || !player) return;
    const message = String(text || "").trim().slice(0, 180);
    if (!message) return;
    io.to(room.code).emit("chat", {
      id: player.id, name: player.name, team: player.team,
      text: message, at: Date.now()
    });
  });

  socket.on("setFriendlyFire", (enabled, reply = () => {}) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.players.size === 0) return reply({ ok: false });
    // Prototype: host/first player controls room settings.
    const hostId = [...room.players.keys()][0];
    if (socket.id !== hostId) return reply({ ok: false, error: "Only room host can change settings" });
    room.settings.friendlyFire = Boolean(enabled);
    sendRoom(room);
    reply({ ok: true });
  });

  socket.on("disconnect", () => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    if (!room) return;
    room.players.delete(socket.id);
    if (room.players.size === 0) rooms.delete(code);
    else sendRoom(room);
  });
});

setInterval(() => {
  for (const room of rooms.values()) sendRoom(room);
}, 1000 / TICK_RATE);

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Shadowline Arena server listening on port ${PORT}`);
});