const SIZE = 4;
const WIN_VALUE = 2048;

const boardElement = document.getElementById("board");
const scoreElement = document.getElementById("score");
const bestScoreElement = document.getElementById("best-score");
const restartButton = document.getElementById("restart-btn");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayMessage = document.getElementById("overlay-message");
const overlayButton = document.getElementById("overlay-btn");

let board = [];
let score = 0;
let bestScore = Number(localStorage.getItem("bestScore2048") || 0);
let hasWon = false;
let gameOver = false;

// Build static background cells and one dynamic tile layer for smooth updates.
for (let i = 0; i < SIZE * SIZE; i += 1) {
  const cell = document.createElement("div");
  cell.className = "cell";
  boardElement.appendChild(cell);
}

const tileLayer = document.createElement("div");
tileLayer.className = "tile-layer";
boardElement.appendChild(tileLayer);

bestScoreElement.textContent = String(bestScore);

function emptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function randomEmptyCell() {
  const empty = [];
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      if (board[row][col] === 0) empty.push({ row, col });
    }
  }
  if (!empty.length) return null;
  return empty[Math.floor(Math.random() * empty.length)];
}

function spawnTile(isInitial = false) {
  const cell = randomEmptyCell();
  if (!cell) return;
  board[cell.row][cell.col] = Math.random() < 0.9 ? 2 : 4;
  render([{ ...cell, type: isInitial ? "none" : "new" }]);
}

function startGame() {
  board = emptyBoard();
  score = 0;
  hasWon = false;
  gameOver = false;
  overlay.classList.add("hidden");
  updateScore(0);
  spawnTile(true);
  spawnTile(true);
  render();
}

function updateScore(delta) {
  score += delta;
  scoreElement.textContent = String(score);
  if (score > bestScore) {
    bestScore = score;
    bestScoreElement.textContent = String(bestScore);
    localStorage.setItem("bestScore2048", String(bestScore));
  }
}

function render(animated = []) {
  tileLayer.textContent = "";
  const animationMap = new Map(
    animated.map((item) => [`${item.row}-${item.col}`, item.type])
  );

  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const value = board[row][col];
      if (!value) continue;

      const tile = document.createElement("div");
      tile.classList.add("tile", `tile-${value > WIN_VALUE ? "super" : value}`);
      const type = animationMap.get(`${row}-${col}`);
      if (type === "new") tile.classList.add("new");
      if (type === "merged") tile.classList.add("merged");

      const x = `calc(${col} * (var(--size) + var(--gap)))`;
      const y = `calc(${row} * (var(--size) + var(--gap)))`;
      tile.style.transform = `translate(${x}, ${y})`;
      tile.textContent = String(value);
      tileLayer.appendChild(tile);
    }
  }
}

function rotateLeft(matrix) {
  const out = emptyBoard();
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      out[SIZE - c - 1][r] = matrix[r][c];
    }
  }
  return out;
}

function moveLeft() {
  const animated = [];
  let changed = false;
  let gained = 0;

  for (let row = 0; row < SIZE; row += 1) {
    const values = board[row].filter((v) => v !== 0);
    const merged = [];

    for (let i = 0; i < values.length; i += 1) {
      if (values[i] === values[i + 1]) {
        const sum = values[i] * 2;
        merged.push(sum);
        gained += sum;
        animated.push({ row, col: merged.length - 1, type: "merged" });
        i += 1;
      } else {
        merged.push(values[i]);
      }
    }

    while (merged.length < SIZE) merged.push(0);

    for (let col = 0; col < SIZE; col += 1) {
      if (board[row][col] !== merged[col]) changed = true;
      board[row][col] = merged[col];
    }
  }

  return { changed, gained, animated };
}

function applyMove(direction) {
  if (gameOver) return;

  // Convert any move to left move by rotating board.
  const turns = {
    left: 0,
    up: 1,
    right: 2,
    down: 3,
  }[direction];

  for (let i = 0; i < turns; i += 1) board = rotateLeft(board);

  const result = moveLeft();

  for (let i = 0; i < (4 - turns) % 4; i += 1) board = rotateLeft(board);

  if (!result.changed) return;

  updateScore(result.gained);
  spawnTile();
  render(result.animated);

  if (!hasWon && board.some((row) => row.some((v) => v === WIN_VALUE))) {
    hasWon = true;
    showOverlay("You Win!", "Great job — you reached 2048! Keep going?");
  } else if (!movesAvailable()) {
    gameOver = true;
    showOverlay("Game Over", "No more valid moves. Try again!");
  }
}

function movesAvailable() {
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const current = board[row][col];
      if (current === 0) return true;
      if (row < SIZE - 1 && current === board[row + 1][col]) return true;
      if (col < SIZE - 1 && current === board[row][col + 1]) return true;
    }
  }
  return false;
}

function showOverlay(title, message) {
  overlayTitle.textContent = title;
  overlayMessage.textContent = message;
  overlay.classList.remove("hidden");
}

window.addEventListener("keydown", (event) => {
  const map = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right",
  };

  const direction = map[event.key];
  if (!direction) return;
  event.preventDefault();
  applyMove(direction);
});

let touchStartX = 0;
let touchStartY = 0;

boardElement.addEventListener(
  "touchstart",
  (event) => {
    const touch = event.changedTouches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
  },
  { passive: true }
);

boardElement.addEventListener("touchend", (event) => {
  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchStartX;
  const dy = touch.clientY - touchStartY;

  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;

  if (Math.abs(dx) > Math.abs(dy)) {
    applyMove(dx > 0 ? "right" : "left");
  } else {
    applyMove(dy > 0 ? "down" : "up");
  }
});

restartButton.addEventListener("click", startGame);
overlayButton.addEventListener("click", startGame);

startGame();
