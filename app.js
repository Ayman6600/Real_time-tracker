const express = require("express");
const app = express();
const http = require("http");
const socketio = require("socket.io");
const path = require("path");

const server = http.createServer(app);
const io = socketio(server);

// Find an available port
let port = 8080;
server.on("error", (e) => {
  if (e.code === "EADDRINUSE") {
    console.log(`Port ${port} is busy, trying ${port + 1}`);
    port++;
    server.listen(port);
  }
});

app.set("view engine", "ejs");
app.use(express.static(path.join(__dirname, "public")));

// Store connected users
let connectedUsers = new Map();
let codeToUserId = new Map();
let userIdToCode = new Map();

// Store geofences for each user
let userGeofences = new Map();

function broadcastUserList() {
  const users = Array.from(connectedUsers.values()).map((user) => ({
    id: user.id,
    name: user.name || "Anonymous",
  }));
  io.emit("user-list", users);
}

io.on("connection", (socket) => {
  console.log(`User connected: ${socket.id}`);

  // Add user to connected users map
  connectedUsers.set(socket.id, {
    id: socket.id,
    name: "Anonymous",
    latitude: null,
    longitude: null,
    accuracy: null,
    timestamp: Date.now(),
  });

  // Initialize geofences for this user
  userGeofences.set(socket.id, []);

  // Generate and store a friend code
  const code = generateUniqueCode();
  codeToUserId.set(code, socket.id);
  userIdToCode.set(socket.id, code);

  // Broadcast updated user count to all clients
  io.emit("user-count-update", connectedUsers.size);

  // Send current users to newly connected client
  socket.emit("current-users", Array.from(connectedUsers.values()));
  socket.emit(
    "user-list",
    Array.from(connectedUsers.values()).map((u) => ({ id: u.id, name: u.name }))
  );
  broadcastUserList();
  socket.emit("user-code", userIdToCode.get(socket.id));

  // Handle display name updates
  socket.on("set-name", (name) => {
    try {
      if (typeof name !== "string") return;
      const trimmed = name.trim().slice(0, 30);
      if (trimmed.length === 0) return;
      if (connectedUsers.has(socket.id)) {
        const existing = connectedUsers.get(socket.id);
        connectedUsers.set(socket.id, {
          ...existing,
          name: trimmed,
          lastUpdate: Date.now(),
        });
      }
      broadcastUserList();
    } catch (err) {
      console.error("Error setting name:", err);
    }
  });

  // Provide user's own code on request
  socket.on("request-my-code", () => {
    socket.emit("user-code", userIdToCode.get(socket.id));
  });

  // Resolve friend code to user id
  socket.on("add-friend-by-code", (friendCode) => {
    try {
      if (typeof friendCode !== "string") return;
      const codeTrim = friendCode.trim().toUpperCase();
      const friendUserId = codeToUserId.get(codeTrim);
      if (friendUserId && connectedUsers.has(friendUserId)) {
        const friend = connectedUsers.get(friendUserId);
        socket.emit("friend-resolved", {
          code: codeTrim,
          userId: friendUserId,
          name: friend.name || "Anonymous",
        });
      } else {
        socket.emit("friend-resolved", {
          code: codeTrim,
          error: "Invalid or offline code",
        });
      }
    } catch (e) {
      socket.emit("friend-resolved", {
        code: friendCode,
        error: "Error resolving code",
      });
    }
  });

  // Handle geofence creation
  socket.on("create-geofence", (geofenceData) => {
    try {
      if (!userGeofences.has(socket.id)) {
        userGeofences.set(socket.id, []);
      }

      const geofences = userGeofences.get(socket.id);
      geofences.push(geofenceData);
      userGeofences.set(socket.id, geofences);

      // Broadcast to all clients that a geofence was created
      io.emit("geofence-created", {
        userId: socket.id,
        geofence: geofenceData,
      });
    } catch (e) {
      console.error("Error creating geofence:", e);
    }
  });

  // Handle geofence deletion
  socket.on("delete-geofence", (geofenceId) => {
    try {
      if (userGeofences.has(socket.id)) {
        const geofences = userGeofences.get(socket.id);
        const updatedGeofences = geofences.filter((g) => g.id !== geofenceId);
        userGeofences.set(socket.id, updatedGeofences);

        // Broadcast to all clients that a geofence was deleted
        io.emit("geofence-deleted", {
          userId: socket.id,
          geofenceId: geofenceId,
        });
      }
    } catch (e) {
      console.error("Error deleting geofence:", e);
    }
  });

  socket.on("send-location", (data) => {
    const {
      latitude,
      longitude,
      accuracy,
      altitude,
      heading,
      speed,
      timestamp,
    } = data;

    // Validate location data
    if (
      !latitude ||
      !longitude ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      console.log(`❌ Invalid location data from ${socket.id}`);
      return;
    }

    // Update user data with comprehensive location info
    if (connectedUsers.has(socket.id)) {
      connectedUsers.set(socket.id, {
        id: socket.id,
        latitude,
        longitude,
        accuracy: accuracy || 0,
        altitude: altitude || null,
        heading: heading || null,
        speed: speed || null,
        timestamp: timestamp || Date.now(),
        lastUpdate: Date.now(),
      });
    }

    // Broadcast enhanced location data to all clients
    io.emit("receive-location", {
      id: socket.id,
      name: connectedUsers.get(socket.id)?.name || "Anonymous",
      latitude,
      longitude,
      accuracy: accuracy || 0,
      altitude: altitude || null,
      heading: heading || null,
      speed: speed || null,
      timestamp: timestamp || Date.now(),
    });

    console.log(
      `📍 Location update from ${socket.id}: ${latitude.toFixed(
        4
      )}, ${longitude.toFixed(4)} (±${Math.round(accuracy || 0)}m)`
    );
  });

  socket.on("disconnect", () => {
    console.log(`User disconnected: ${socket.id}`);

    // Remove user from connected users map
    connectedUsers.delete(socket.id);
    userGeofences.delete(socket.id);
    const codeOwned = userIdToCode.get(socket.id);
    if (codeOwned) {
      userIdToCode.delete(socket.id);
      codeToUserId.delete(codeOwned);
    }

    // Broadcast user disconnection and updated count
    io.emit("user-disconnect", socket.id);
    io.emit("user-count-update", connectedUsers.size);
    broadcastUserList();
  });
});

app.get("/", (req, res) => {
  res.render("index");
});

server.listen(port, () => {
  console.log(`Real-time tracker server running on port ${port}`);
});

function generateUniqueCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // exclude similar chars
  let code = "";
  do {
    code = Array.from({ length: 6 })
      .map(() => alphabet[Math.floor(Math.random() * alphabet.length)])
      .join("");
  } while (codeToUserId.has(code));
  return code;
}
