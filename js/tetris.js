// Core SRS 10x20 Tetris Engine with 7-Bag, Hold, Ghost Piece, Combos & Infinity Mode

export const COLS = 10;
export const VISIBLE_ROWS = 20;
export const BUFFER_ROWS = 4;
export const TOTAL_ROWS = VISIBLE_ROWS + BUFFER_ROWS;

export const PIECE_TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

// Standard SRS shapes in 4 rotation states (0, 1, 2, 3)
export const SHAPES = {
  I: [
    [[0, 1], [1, 1], [2, 1], [3, 1]],
    [[2, 0], [2, 1], [2, 2], [2, 3]],
    [[0, 2], [1, 2], [2, 2], [3, 2]],
    [[1, 0], [1, 1], [1, 2], [1, 3]],
  ],
  O: [
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
  ],
  T: [
    [[1, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [1, 2]],
    [[1, 0], [0, 1], [1, 1], [1, 2]],
  ],
  S: [
    [[1, 0], [2, 0], [0, 1], [1, 1]],
    [[1, 0], [1, 1], [2, 1], [2, 2]],
    [[1, 1], [2, 1], [0, 2], [1, 2]],
    [[0, 0], [0, 1], [1, 1], [1, 2]],
  ],
  Z: [
    [[0, 0], [1, 0], [1, 1], [2, 1]],
    [[2, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [1, 2], [2, 2]],
    [[1, 0], [0, 1], [1, 1], [0, 2]],
  ],
  J: [
    [[0, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [2, 2]],
    [[1, 0], [1, 1], [0, 2], [1, 2]],
  ],
  L: [
    [[2, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [1, 2], [2, 2]],
    [[0, 1], [1, 1], [2, 1], [0, 2]],
    [[0, 0], [1, 0], [1, 1], [1, 2]],
  ],
};

// SRS Wall Kick tables (JLSTZ vs I)
const WALL_KICKS_JLSTZ = {
  '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
};

const WALL_KICKS_I = {
  '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
};

export class TetrisGame {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.highScore = Number(localStorage.getItem('ai_tetris_highscore') || 0);
    this.bestLines = Number(localStorage.getItem('ai_tetris_bestlines') || 0);
    this.round = 1;
    this.reset(false);
  }

  reset(incrementRound = true) {
    if (incrementRound) this.round += 1;
    this.board = Array.from({ length: TOTAL_ROWS }, () => Array(COLS).fill(null));
    this.bag = [];
    this.nextQueue = [];
    this.holdPiece = null;
    this.holdUsed = false;

    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.combo = -1;
    this.maxCombo = 0;
    this.backToBack = false;
    this.piecesPlaced = 0;
    this.tetrisCount = 0;
    this.startTime = performance.now();

    this.gameOver = false;
    this.paused = false;
    this.dropTimer = 0;

    this._refillQueue();
    this.spawnNext();
    this.cb.onReset?.(this);
  }

  _refillQueue() {
    while (this.nextQueue.length < 6) {
      if (this.bag.length === 0) {
        this.bag = [...PIECE_TYPES];
        for (let i = this.bag.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
        }
      }
      this.nextQueue.push(this.bag.pop());
    }
  }

  spawnNext() {
    this._refillQueue();
    const type = this.nextQueue.shift();
    this._refillQueue();
    this.holdUsed = false;

    const piece = {
      type,
      rotation: 0,
      x: 3,
      y: BUFFER_ROWS,
    };

    if (!this.isValid(piece.type, piece.rotation, piece.x, piece.y)) {
      piece.y = BUFFER_ROWS - 1;
      if (!this.isValid(piece.type, piece.rotation, piece.x, piece.y)) {
        this.current = piece;
        this.gameOver = true;
        this._saveRecords();
        this.cb.onGameOver?.(this);
        return false;
      }
    }

    this.current = piece;
    this.dropTimer = 0;
    this.cb.onSpawn?.(this.current);
    return true;
  }

  getCells(type, rotation, x, y) {
    const shape = SHAPES[type][rotation];
    return shape.map(([dx, dy]) => [x + dx, y + dy]);
  }

  isValid(type, rotation, x, y, board = this.board) {
    const shape = SHAPES[type][rotation];
    for (let i = 0; i < 4; i++) {
      const nx = x + shape[i][0];
      const ny = y + shape[i][1];
      if (nx < 0 || nx >= COLS || ny >= TOTAL_ROWS) return false;
      if (ny >= 0 && board[ny][nx] !== null) return false;
    }
    return true;
  }

  getGhostY() {
    if (!this.current) return 0;
    let gy = this.current.y;
    while (this.isValid(this.current.type, this.current.rotation, this.current.x, gy + 1)) {
      gy++;
    }
    return gy;
  }

  move(dx, dy) {
    if (this.gameOver || this.paused || !this.current) return false;
    const nx = this.current.x + dx;
    const ny = this.current.y + dy;
    if (this.isValid(this.current.type, this.current.rotation, nx, ny)) {
      this.current.x = nx;
      this.current.y = ny;
      if (dy > 0) this.score += 1;
      this.cb.onMove?.(dx, dy, this.current);
      return true;
    }
    return false;
  }

  rotate(dir = 1) {
    if (this.gameOver || this.paused || !this.current) return false;
    const p = this.current;
    if (p.type === 'O') return true;
    const from = p.rotation;
    const to = (from + dir + 4) % 4;
    const key = `${from}>${to}`;
    const kicks = p.type === 'I' ? WALL_KICKS_I[key] : WALL_KICKS_JLSTZ[key];

    for (const [kx, ky] of kicks) {
      if (this.isValid(p.type, to, p.x + kx, p.y + ky)) {
        p.rotation = to;
        p.x += kx;
        p.y += ky;
        this.cb.onRotate?.(p);
        return true;
      }
    }
    return false;
  }

  hold() {
    if (this.gameOver || this.paused || !this.current || this.holdUsed) return false;
    const curType = this.current.type;
    if (this.holdPiece === null) {
      this.holdPiece = curType;
      this.spawnNext();
    } else {
      const swap = this.holdPiece;
      this.holdPiece = curType;
      this.current = {
        type: swap,
        rotation: 0,
        x: 3,
        y: BUFFER_ROWS,
      };
      this.dropTimer = 0;
    }
    this.holdUsed = true;
    this.cb.onHold?.(this.holdPiece, this.current);
    return true;
  }

  hardDrop() {
    if (this.gameOver || this.paused || !this.current) return 0;
    const startY = this.current.y;
    const endY = this.getGhostY();
    const dist = endY - startY;
    this.current.y = endY;
    this.score += dist * 2;

    const landedCells = this.getCells(
      this.current.type,
      this.current.rotation,
      this.current.x,
      this.current.y
    );

    this.cb.onHardDrop?.({
      type: this.current.type,
      cells: landedCells,
      distance: dist,
    });

    this._lockPiece();
    return dist;
  }

  _lockPiece() {
    const p = this.current;
    const cells = this.getCells(p.type, p.rotation, p.x, p.y);

    let aboveVisible = true;
    for (const [cx, cy] of cells) {
      if (cy >= 0 && cy < TOTAL_ROWS) {
        this.board[cy][cx] = p.type;
      }
      if (cy >= BUFFER_ROWS) aboveVisible = false;
    }

    this.piecesPlaced += 1;
    this.cb.onLock?.({ type: p.type, cells });

    // Check cleared lines
    const clearedRows = [];
    const clearedBlocks = [];
    for (let r = 0; r < TOTAL_ROWS; r++) {
      if (this.board[r].every((cell) => cell !== null)) {
        clearedRows.push(r);
        for (let c = 0; c < COLS; c++) {
          clearedBlocks.push({ x: c, y: r, type: this.board[r][c] });
        }
      }
    }

    if (clearedRows.length > 0) {
      // Remove cleared rows and prepend empty rows
      for (const r of clearedRows) {
        this.board.splice(r, 1);
        this.board.unshift(Array(COLS).fill(null));
      }

      const count = clearedRows.length;
      this.combo += 1;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;

      const basePoints = [0, 100, 300, 500, 800][count] || 1200;
      const isTetris = count >= 4;
      const b2bMult = isTetris && this.backToBack ? 1.5 : 1.0;
      const comboBonus = this.combo > 0 ? this.combo * 50 * this.level : 0;
      const gained = Math.round(basePoints * this.level * b2bMult + comboBonus);

      this.score += gained;
      this.lines += count;
      if (isTetris) {
        this.tetrisCount += 1;
        this.backToBack = true;
      } else {
        this.backToBack = false;
      }

      const prevLevel = this.level;
      this.level = Math.floor(this.lines / 10) + 1;

      this._saveRecords();

      this.cb.onLineClear?.({
        rows: clearedRows,
        blocks: clearedBlocks,
        count,
        combo: this.combo,
        isTetris,
        backToBack: isTetris && b2bMult > 1,
        points: gained,
      });

      if (this.level > prevLevel) {
        this.cb.onLevelUp?.(this.level);
      }
    } else {
      this.combo = -1;
    }

    if (aboveVisible) {
      this.gameOver = true;
      this._saveRecords();
      this.cb.onGameOver?.(this);
      return;
    }

    this.spawnNext();
  }

  // Interactive hook (ready for TikTok Live Gifts / TikFinity!)
  addGarbageLines(count = 1) {
    if (this.gameOver) return;
    const hole = Math.floor(Math.random() * COLS);
    for (let i = 0; i < count; i++) {
      this.board.shift();
      const row = Array(COLS).fill('G');
      row[hole] = null;
      this.board.push(row);
    }
    // Keep current piece valid
    if (this.current) {
      while (
        this.current.y > 0 &&
        !this.isValid(this.current.type, this.current.rotation, this.current.x, this.current.y)
      ) {
        this.current.y -= 1;
      }
    }
    this.cb.onGarbage?.(count);
  }

  getGravityMs() {
    // Smooth speed curve
    return Math.max(80, 750 - (this.level - 1) * 45);
  }

  update(dtMs) {
    if (this.gameOver || this.paused) return;
    this.dropTimer += dtMs;
    const gravity = this.getGravityMs();
    if (this.dropTimer >= gravity) {
      this.dropTimer = 0;
      if (!this.move(0, 1)) {
        this._lockPiece();
      }
    }
  }

  _saveRecords() {
    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem('ai_tetris_highscore', String(this.highScore));
    }
    if (this.lines > this.bestLines) {
      this.bestLines = this.lines;
      localStorage.setItem('ai_tetris_bestlines', String(this.bestLines));
    }
  }
}
