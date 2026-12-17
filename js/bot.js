// Smart Infinity Tetris AI Bot (Dellacherie / El-Tetris Heuristic + Hold Evaluation)
// Executes smooth, readable step-by-step moves so viewers can easily follow every piece!

import { COLS, TOTAL_ROWS, BUFFER_ROWS, SHAPES } from './tetris.js';

export const BOT_SPEEDS = {
  slow: { label: 'SLOW', spawnPauseMs: 360, stepMs: 175, dropPauseMs: 250 },
  normal: { label: 'NORMAL', spawnPauseMs: 220, stepMs: 115, dropPauseMs: 170 },
  fast: { label: 'FAST', spawnPauseMs: 110, stepMs: 65, dropPauseMs: 95 },
  turbo: { label: 'TURBO', spawnPauseMs: 40, stepMs: 28, dropPauseMs: 40 },
};

export class TetrisBot {
  constructor(game, speedKey = 'normal') {
    this.game = game;
    this.enabled = true;
    this.speedKey = BOT_SPEEDS[speedKey] ? speedKey : 'normal';
    this.actionQueue = [];
    this.timer = 0;
    this.targetPreview = null;
    this.lastPieceRef = null;
  }

  setSpeed(key) {
    if (BOT_SPEEDS[key]) {
      this.speedKey = key;
    }
  }

  resetPlan() {
    this.actionQueue = [];
    this.targetPreview = null;
    this.lastPieceRef = null;
    this.timer = 0;
  }

  update(dtMs) {
    if (!this.enabled || this.game.gameOver || this.game.paused || !this.game.current) {
      return;
    }

    // Re-plan whenever a new piece spawns
    if (this.lastPieceRef !== this.game.current) {
      this.lastPieceRef = this.game.current;
      this.planBestMove();
    }

    const cfg = BOT_SPEEDS[this.speedKey];
    this.timer += dtMs;

    if (this.actionQueue.length === 0) return;

    const nextAction = this.actionQueue[0];
    const needed =
      nextAction === 'wait'
        ? cfg.spawnPauseMs
        : nextAction === 'drop'
        ? cfg.dropPauseMs
        : cfg.stepMs;

    if (this.timer >= needed) {
      this.timer = 0;
      const act = this.actionQueue.shift();
      this._executeAction(act);
    }
  }

  _executeAction(act) {
    switch (act) {
      case 'wait':
        // Brief readable pause when a new piece appears
        break;
      case 'hold':
        this.game.hold();
        this.lastPieceRef = null;
        break;
      case 'rotCW':
        this.game.rotate(1);
        break;
      case 'rotCCW':
        this.game.rotate(-1);
        break;
      case 'left':
        this.game.move(-1, 0);
        break;
      case 'right':
        this.game.move(1, 0);
        break;
      case 'drop':
        this.game.hardDrop();
        break;
    }
  }

  planBestMove() {
    const g = this.game;
    const currentType = g.current.type;

    // 1. Evaluate all placements for current piece
    const bestCurrent = this._findBestPlacement(g.board, currentType);

    // 2. Evaluate Hold piece (if hold wasn't used on this turn)
    let useHold = false;
    if (!g.holdUsed) {
      const holdCandidateType = g.holdPiece !== null ? g.holdPiece : g.nextQueue[0];
      if (holdCandidateType && holdCandidateType !== currentType) {
        const bestHold = this._findBestPlacement(g.board, holdCandidateType);
        if (bestHold && bestCurrent && bestHold.score > bestCurrent.score + 0.85) {
          useHold = true;
        }
      }
    }

    if (useHold) {
      this.actionQueue = ['wait', 'hold'];
      return;
    }

    if (!bestCurrent) {
      this.actionQueue = ['wait', 'drop'];
      return;
    }

    this.targetPreview = bestCurrent;

    // Build smooth animated micro-actions from current piece state to target
    const actions = ['wait'];
    const curRot = g.current.rotation;
    const rotDiff = (bestCurrent.rotation - curRot + 4) % 4;
    if (rotDiff === 1) actions.push('rotCW');
    else if (rotDiff === 2) {
      actions.push('rotCW', 'rotCW');
    } else if (rotDiff === 3) {
      actions.push('rotCCW');
    }

    const dx = bestCurrent.x - g.current.x;
    const stepDir = dx < 0 ? 'left' : 'right';
    for (let i = 0; i < Math.abs(dx); i++) {
      actions.push(stepDir);
    }

    actions.push('drop');
    this.actionQueue = actions;
  }

  _findBestPlacement(board, type) {
    let best = null;
    const maxRot = type === 'O' ? 1 : type === 'I' || type === 'S' || type === 'Z' ? 2 : 4;

    for (let rot = 0; rot < maxRot; rot++) {
      for (let x = -2; x < COLS + 2; x++) {
        let y = BUFFER_ROWS - 2;
        if (!this._isValid(board, type, rot, x, y)) {
          y = BUFFER_ROWS - 3;
          if (!this._isValid(board, type, rot, x, y)) continue;
        }

        while (this._isValid(board, type, rot, x, y + 1)) {
          y++;
        }

        const evalScore = this._evaluatePlacement(board, type, rot, x, y);
        if (best === null || evalScore > best.score) {
          best = { rotation: rot, x, y, score: evalScore };
        }
      }
    }

    return best;
  }

  _isValid(board, type, rot, x, y) {
    const shape = SHAPES[type][rot];
    for (let i = 0; i < 4; i++) {
      const nx = x + shape[i][0];
      const ny = y + shape[i][1];
      if (nx < 0 || nx >= COLS || ny >= TOTAL_ROWS) return false;
      if (ny >= 0 && board[ny][nx] !== null) return false;
    }
    return true;
  }

  _evaluatePlacement(board, type, rot, x, y) {
    const sim = board.slice();
    const shape = SHAPES[type][rot];
    let minPieceRow = TOTAL_ROWS;
    let maxPieceRow = 0;

    for (let i = 0; i < 4; i++) {
      const cx = x + shape[i][0];
      const cy = y + shape[i][1];
      if (cy < 0) return -1e9;
      if (cy < minPieceRow) minPieceRow = cy;
      if (cy > maxPieceRow) maxPieceRow = cy;
      if (sim[cy] === board[cy]) sim[cy] = board[cy].slice();
      sim[cy][cx] = type;
    }

    const landingHeight = TOTAL_ROWS - (minPieceRow + maxPieceRow) * 0.5;

    let cleared = 0;
    const finalBoard = [];
    for (let r = 0; r < TOTAL_ROWS; r++) {
      let full = true;
      for (let c = 0; c < COLS; c++) {
        if (sim[r][c] === null) {
          full = false;
          break;
        }
      }
      if (full) {
        cleared++;
      } else {
        finalBoard.push(sim[r]);
      }
    }
    while (finalBoard.length < TOTAL_ROWS) {
      finalBoard.unshift(new Array(COLS).fill(null));
    }

    let rowTransitions = 0;
    let colTransitions = 0;
    let holes = 0;
    let wellSums = 0;
    const heights = new Array(COLS).fill(0);

    for (let r = 0; r < TOTAL_ROWS; r++) {
      let prevFilled = true;
      for (let c = 0; c < COLS; c++) {
        const filled = finalBoard[r][c] !== null;
        if (filled !== prevFilled) rowTransitions++;
        prevFilled = filled;
        if (filled && heights[c] === 0) {
          heights[c] = TOTAL_ROWS - r;
        }
      }
      if (!prevFilled) rowTransitions++;
    }

    for (let c = 0; c < COLS; c++) {
      let seenBlock = false;
      let prevFilled = false;
      for (let r = 0; r < TOTAL_ROWS; r++) {
        const filled = finalBoard[r][c] !== null;
        if (filled) {
          seenBlock = true;
        } else if (seenBlock) {
          holes++;
        }
        if (r > 0 && filled !== prevFilled) {
          colTransitions++;
        }
        prevFilled = filled;
      }
      if (!prevFilled) colTransitions++;
    }

    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < TOTAL_ROWS; r++) {
        if (finalBoard[r][c] === null) {
          const leftFilled = c === 0 || finalBoard[r][c - 1] !== null;
          const rightFilled = c === COLS - 1 || finalBoard[r][c + 1] !== null;
          if (leftFilled && rightFilled) {
            let depth = 1;
            let rr = r + 1;
            while (rr < TOTAL_ROWS && finalBoard[rr][c] === null) {
              depth++;
              rr++;
            }
            wellSums += depth;
          }
        }
      }
    }

    let bumpiness = 0;
    for (let c = 0; c < COLS - 1; c++) {
      bumpiness += Math.abs(heights[c] - heights[c + 1]);
    }

    const tetrisBonus = cleared === 4 ? 14.0 : cleared === 3 ? 4.5 : 0;

    return (
      -4.500158825082766 * landingHeight +
      3.4181268101392694 * cleared +
      tetrisBonus -
      3.2178882868487753 * rowTransitions -
      9.348695305445199 * colTransitions -
      7.899265427351652 * holes -
      3.3855972247263626 * wellSums -
      0.35 * bumpiness
    );
  }
}
