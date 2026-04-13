import { useState, useEffect, useRef } from "react";
import io from "socket.io-client";
import "./App.css";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:4000";

function Square({ value, onClick, disabled }) {
  return (
    <button className="square" onClick={onClick} disabled={disabled}>
      {value}
    </button>
  );
}

function App() {
  const [squares, setSquares] = useState(Array(9).fill(null));
  const [xIsNext, setXIsNext] = useState(true);
  const [roomID, setRoomID] = useState("");
  const [joined, setJoined] = useState(false);
  const [role, setRole] = useState(null); // 'X', 'O', or 'viewer'
  
  const socketRef = useRef(null);

  useEffect(() => {
    // Establish connection to backend
    socketRef.current = io(SERVER_URL);

    // Listen for role assignment
    socketRef.current.on("player_assigned", ({ role, squares, xIsNext }) => {
      setRole(role);
      setSquares(squares || Array(9).fill(null));
      setXIsNext(xIsNext !== undefined ? xIsNext : true);
      setJoined(true);
    });

    // Listen for game updates from other players
    socketRef.current.on("update_game", ({ squares, xIsNext }) => {
      setSquares(squares);
      setXIsNext(xIsNext);
    });

    return () => {
      if (socketRef.current) socketRef.current.disconnect();
    };
  }, []);

  const joinRoom = () => {
    if (roomID) {
      socketRef.current.emit("join_room", roomID);
    }
  };

  const handleReset = () => {
    socketRef.current.emit("reset_game", roomID);
  };

  function handleClick(i) {
    const isMyTurn = (xIsNext && role === 'X') || (!xIsNext && role === 'O');
    const winner = calculateWinner(squares);
    
    // Prevent move if square occupied, game won, or not your turn
    if (squares[i] || winner || !isMyTurn) return;

    const nextSquares = squares.slice();
    nextSquares[i] = xIsNext ? "X" : "O";
    const nextXIsNext = !xIsNext;

    setSquares(nextSquares);
    setXIsNext(nextXIsNext);

    // Emit move to server
    socketRef.current.emit("make_move", {
      roomID,
      squares: nextSquares,
      xIsNext: nextXIsNext,
    });
  }

  const winner = calculateWinner(squares);
  const isDraw = !winner && squares.every(Boolean);

  let status;
  if (winner) {
    status = "Winner: " + winner;
  } else if (isDraw) {
    status = "It's a draw!";
  } else if (role === 'viewer') {
    status = "Watching game...";
  } else {
    const isMyTurn = (xIsNext && role === 'X') || (!xIsNext && role === 'O');
    status = isMyTurn ? `Your turn (${role})` : "Waiting for opponent...";
  }

  if (!joined) {
    return (
      <div className="lobby">
        <div className="glass-card">
            <h1>Tic Tac Toe</h1>
            <p>Enter a Room ID to start playing real-time</p>
            <div className="join-container">
            <input
                placeholder="Room Name"
                value={roomID}
                onChange={(e) => setRoomID(e.target.value)}
            />
            <button onClick={joinRoom}>Join Room</button>
            </div>
        </div>
      </div>
    );
  }

  return (
    <div className="game-container">
      <div className="room-info">Room: <span className="highlight">{roomID}</span> | You are: <span className="highlight">{role}</span></div>
      <h1 className="title">Tic-Tac-Toe</h1>
      <p className="status">{status}</p>

      <div className="board">
        {squares.map((value, i) => (
          <Square key={i} value={value} onClick={() => handleClick(i)} />
        ))}
      </div>

      <div className="actions">
        <button className="reset-btn" onClick={handleReset}>
            Reset Game
        </button>
        <button className="leave-btn" onClick={() => window.location.reload()}>
            Leave Room
        </button>
      </div>
    </div>
  );
}

function calculateWinner(squares) {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (squares[a] && squares[a] === squares[b] && squares[a] === squares[c]) {
      return squares[a];
    }
  }
  return null;
}

export default App;
