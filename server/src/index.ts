import express from 'express';
import { createServer } from 'http';
import { Server, Socket } from 'socket.io';
import { BoardState, setupStandardPieces, validateMove, applyMove, initTemplates, Color, WHITE, BLACK, Piece, hydrateBoard } from 'shared';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

initTemplates();

interface Player {
  id: string;
  color: Color;
}

interface GameRoom {
  id: string;
  players: Player[];
  board: BoardState;
  turn: Color;
}

const rooms: Record<string, GameRoom> = {};

function generateRoomId() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

io.on('connection', (socket: Socket) => {
  console.log('User connected:', socket.id);

  socket.on('createRoom', (callback) => {
    const roomId = generateRoomId();
    const board = new BoardState();
    setupStandardPieces(board);

    rooms[roomId] = {
      id: roomId,
      players: [{ id: socket.id, color: WHITE }],
      board: board,
      turn: WHITE
    };

    socket.join(roomId);
    callback({ roomId, color: WHITE });
    console.log(`Room ${roomId} created by ${socket.id}`);
  });

  socket.on('createRoomCustom', (initialPieces: Piece[], callback) => {
    const roomId = generateRoomId();
    const board = new BoardState();
    board.pieces = hydrateBoard(initialPieces);

    rooms[roomId] = {
      id: roomId,
      players: [{ id: socket.id, color: WHITE }],
      board: board,
      turn: WHITE
    };

    socket.join(roomId);
    callback({ roomId, color: WHITE });
    console.log(`Custom Room ${roomId} created by ${socket.id}`);
  });

  socket.on('joinRoom', (roomId: string, callback) => {
    const room = rooms[roomId];
    if (!room) {
      return callback({ error: 'Room not found' });
    }

    if (room.players.length >= 2) {
      return callback({ error: 'Room is full' });
    }

    const assignedColor = room.players[0].color === WHITE ? BLACK : WHITE;
    room.players.push({ id: socket.id, color: assignedColor });
    socket.join(roomId);

    callback({ roomId, color: assignedColor, board: room.board.pieces, turn: room.turn });
    io.to(roomId).emit('gameStart', { board: room.board.pieces, turn: room.turn });
    console.log(`User ${socket.id} joined room ${roomId}`);
  });

  socket.on('makeMove', (roomId: string, fromX: number, fromY: number, toX: number, toY: number, callback) => {
    const room = rooms[roomId];
    if (!room) return callback({ error: 'Room not found' });

    const player = room.players.find(p => p.id === socket.id);
    if (!player) return callback({ error: 'Not in room' });

    if (room.turn !== player.color) return callback({ error: 'Not your turn' });

    if (validateMove(room.board, fromX, fromY, toX, toY, room.turn)) {
      applyMove(room.board, fromX, fromY, toX, toY);
      room.turn = room.turn === WHITE ? BLACK : WHITE;
      io.to(roomId).emit('updateBoard', { board: room.board.pieces, turn: room.turn, move: { fromX, fromY, toX, toY } });
      callback({ success: true });
    } else {
      callback({ error: 'Invalid move' });
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    for (const roomId in rooms) {
      const room = rooms[roomId];
      room.players = room.players.filter(p => p.id !== socket.id);
      if (room.players.length === 0) {
        delete rooms[roomId];
      } else {
        io.to(roomId).emit('playerDisconnected');
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
