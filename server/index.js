const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Store game state in memory
let rooms = {};

io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    // Join a private game room
    socket.on("join_room", (roomID) => {
        socket.join(roomID);

        // Initialize room if it doesn't exist
        if (!rooms[roomID]) {
            rooms[roomID] = {
                players: [],
                squares: Array(9).fill(null),
                xIsNext: true
            };
        }

        const room = rooms[roomID];
        let role = null;

        // Assign 'X' to first player, 'O' to second, everyone else is a viewer
        if (room.players.length === 0) {
            role = 'X';
            room.players.push({ id: socket.id, role: 'X' });
        } else if (room.players.length === 1) {
            role = 'O';
            room.players.push({ id: socket.id, role: 'O' });
        } else {
            role = 'viewer';
        }

        // Send current state and assigned role back to the user
        socket.emit("player_assigned", { 
            role, 
            squares: room.squares, 
            xIsNext: room.xIsNext 
        });

        console.log(`User ${socket.id} joined room ${roomID} as ${role}`);
    });

    // Handle a player making a move
    socket.on("make_move", ({ roomID, squares, xIsNext }) => {
        if (rooms[roomID]) {
            rooms[roomID].squares = squares;
            rooms[roomID].xIsNext = xIsNext;
            // Broadcast the board update to all other players in the room
            socket.to(roomID).emit("update_game", { squares, xIsNext });
        }
    });

    // Handle game reset
    socket.on("reset_game", (roomID) => {
        if (rooms[roomID]) {
            rooms[roomID].squares = Array(9).fill(null);
            rooms[roomID].xIsNext = true;
            // Notify everyone in the room to reset
            io.in(roomID).emit("update_game", { 
                squares: rooms[roomID].squares, 
                xIsNext: rooms[roomID].xIsNext 
            });
        }
    });

    socket.on("disconnect", () => {
        console.log("User disconnected:", socket.id);
        // Remove player from they room they were in
        for (const roomID in rooms) {
            rooms[roomID].players = rooms[roomID].players.filter(p => p.id !== socket.id);
            // Cleanup empty rooms
            if (rooms[roomID].players.length === 0) {
                delete rooms[roomID];
            }
        }
    });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log(`Game Server running on http://localhost:${PORT}`));
