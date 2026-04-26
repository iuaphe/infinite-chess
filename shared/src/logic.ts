export type Color = 1 | -1;
export const WHITE: Color = 1;
export const BLACK: Color = -1;

export interface PieceState {
  dj?: number;
}

export interface Piece {
  x: number;
  y: number;
  p: PieceTemplate;
  state: PieceState;
}

export interface PieceTemplate {
  id: number;
  name: string;
  color: Color;
  image: string;
  moves: MoveRule;
  takes: MoveRule;
  done: (x1: number, y1: number, x2: number, y2: number, color: Color, piece: Piece, board: BoardState) => void;
}

export type MoveRule = (x1: number, y1: number, x2: number, y2: number, color: Color, piece: Piece, board: BoardState) => boolean;

export class BoardState {
  pieces: Piece[] = [];
  primes: number[] = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];

  constructor() {}

  pieceAt(x: number, y: number): Piece | undefined {
    return this.pieces.find(p => p.x === x && p.y === y);
  }

  vacant(x: number, y: number): boolean {
    return this.pieceAt(x, y) === undefined;
  }

  blocking(x: number, y: number, color: Color): boolean {
    const p = this.pieceAt(x, y);
    if (!p) return false;
    return p.p.color === color;
  }

  createPiece(x: number, y: number, template: PieceTemplate): Piece {
    const state: PieceState = {};
    if (template.name === '') {
      state.dj = 1;
    }
    const piece = { x, y, p: template, state };
    this.pieces.push(piece);
    return piece;
  }
}

function abs(a: number): number { return Math.abs(a); }
function max(a: number, b: number): number { return Math.max(a, b); }
function sqrt(a: number): number { return Math.sqrt(a); }

export function combinePowers(list: MoveRule[]): MoveRule {
  return function(x1, y1, x2, y2, color, piece, board) {
    for (let i = 0; i < list.length; i++) {
      if (list[i](x1, y1, x2, y2, color, piece, board)) return true;
    }
    return false;
  }
}

export const pawn: MoveRule = (x1, y1, x2, y2, color, piece, board) => {
  return (((y2 - y1) * color === 2 && piece.state['dj'] === 1) || (y2 - y1) * color === 1) && x1 - x2 === 0 && board.vacant(x1, y1 + 1 * color);
}

export const pawn_takes: MoveRule = (x1, y1, x2, y2, color, piece, board) => {
  return (y2 - y1) * color === 1 && abs(x1 - x2) === 1;
}

export const pawn_done = (x1: number, y1: number, x2: number, y2: number, color: Color, piece: Piece, board: BoardState) => pawn_done_impl(x1, y1, x2, y2, color, piece, board);

export const rook: MoveRule = (x1, y1, x2, y2, color, piece, board) => {
  if (!(x1 === x2 || y1 === y2)) return false;
  const stepX = x1 === x2 ? 0 : x1 < x2 ? 1 : -1;
  const stepY = y1 === y2 ? 0 : y1 < y2 ? 1 : -1;
  const iterations = max(abs(x2 - x1), abs(y2 - y1));
  for (let i = 1; i < iterations; i++) {
    if (board.blocking(x1 + stepX * i, y1 + stepY * i, color) || !board.vacant(x1 + stepX * i, y1 + stepY * i)) return false;
  }
  return true;
}

export const knight: MoveRule = (x1, y1, x2, y2, color, piece, board) => {
  return (abs(x1 - x2) === 2 && abs(y1 - y2) === 1) || (abs(x1 - x2) === 1 && abs(y1 - y2) === 2);
}

export const bishop: MoveRule = (x1, y1, x2, y2, color, piece, board) => {
  if (!(abs(x1 - x2) === abs(y1 - y2))) return false;
  const stepX = x1 < x2 ? 1 : -1;
  const stepY = y1 < y2 ? 1 : -1;
  const iterations = abs(x2 - x1);
  for (let i = 1; i < iterations; i++) {
    if (board.blocking(x1 + stepX * i, y1 + stepY * i, color) || !board.vacant(x1 + stepX * i, y1 + stepY * i)) return false;
  }
  return true;
}

export const queen = combinePowers([rook, bishop]);

export const king: MoveRule = (x1, y1, x2, y2, color, piece, board) => {
  return abs(x1 - x2) <= 1 && abs(y1 - y2) <= 1;
}
export const guard = king;

export const hawk: MoveRule = (x1, y1, x2, y2, color, piece, board) => {
  return (abs(x1 - x2) === abs(y1 - y2) && (abs(x1 - x2) === 2 || abs(x1 - x2) === 3))
  || (x1 === x2 && (abs(y2 - y1) === 2 || abs(y2 - y1) === 3))
  || (y1 === y2 && (abs(x2 - x1) === 2 || abs(x2 - x1) === 3));
}

export const amazon = combinePowers([queen, knight]);
export const chancellor = combinePowers([rook, knight]);
export const princess = combinePowers([bishop, knight]);

const rose_pairs = [[1,2], [3,3], [5,2], [4, 0], [4, 4], [6,0]];
export const rose: MoveRule = (x1, y1, x2, y2, color, piece, board) => {
  const dx = abs(x1 - x2);
  const dy = abs(y1 - y2);
  for (let i = 0; i < rose_pairs.length; i++) {
    if ((dx === rose_pairs[i][0] && dy === rose_pairs[i][1])
    ||  (dx === rose_pairs[i][1] && dy === rose_pairs[i][0])) return true;
  }
  return false;
}

export const witch: MoveRule = (x1, y1, x2, y2, color, piece, board) => {
  if ((abs(x1 - x2) === abs(y1 - y2) && (abs(x1 - x2) === 2))
  || (x1 === x2 && abs(y1 - y2) === 2)
  || (y1 === y2 && abs(x1 - x2) === 2)) return true;
  if (knight(x1, y1, x2, y2, color, piece, board)) return true;

  let valid = false;
  if ((abs(x1 - x2) === abs(y1 - y2))) {
    valid = true;
    const stepX = x1 < x2 ? 1 : -1;
    const stepY = y1 < y2 ? 1 : -1;
    const iterations = abs(x2 - x1);
    for (let i = 1; i < iterations; i++) {
      if (!board.vacant(x1 + stepX * i, y1 + stepY * i)) {
        valid = false;
        break;
      }
    }
  }
  if ((x1 === x2 || y1 === y2)) {
    valid = true;
    const stepX = x1 === x2 ? 0 : x1 < x2 ? 1 : -1;
    const stepY = y1 === y2 ? 0 : y1 < y2 ? 1 : -1;
    const iterations = max(abs(x2 - x1), abs(y2 - y1));
    for (let i = 1; i < iterations; i++) {
      if (!board.vacant(x1 + stepX * i, y1 + stepY * i)) {
        valid = false;
        break;
      }
    }
  }
  return valid;
}

export const pegasus = combinePowers([hawk, knight]);

export const huygen: MoveRule = (x1, y1, x2, y2, color, piece, board) => {
  for (let i = 0; i < board.primes.length; i++) {
    if (x1 === x2 && abs(y1 - y2) === board.primes[i]) return true;
    if (y1 === y2 && abs(x1 - x2) === board.primes[i]) return true;
  }
  return false;
}

export const superp: MoveRule = (x1, y1, x2, y2, color, piece, board) => {
  return sqrt((x1 - x2) * (x1 - x2) + (y1 - y2) * (y1 - y2)) % 1 < 0.0001;
}

export function createTemplate(id: number, name: string, image: string, moves: MoveRule, color: Color): PieceTemplate {
  return { id, name, image, moves, takes: moves, done: () => {}, color };
}

export function createTemplateSpecial(id: number, name: string, image: string, moves: MoveRule, takes: MoveRule, done: PieceTemplate['done'], color: Color): PieceTemplate {
  return { id, name, image, moves, takes, done, color };
}

export const templates: Record<string, PieceTemplate> = {};

export function initTemplates() {
  if (Object.keys(templates).length > 0) return;
  templates.wp = createTemplateSpecial(0, "", "wp", pawn, pawn_takes, pawn_done, WHITE);
  templates.bp = createTemplateSpecial(1, "", "bp", pawn, pawn_takes, pawn_done, BLACK);
  templates.wr = createTemplate(2, "R", "wr", rook, WHITE);
  templates.br = createTemplate(3, "R", "br", rook, BLACK);
  templates.wn = createTemplate(4, "N", "wn", knight, WHITE);
  templates.bn = createTemplate(5, "N", "bn", knight, BLACK);
  templates.wb = createTemplate(6, "B", "wb", bishop, WHITE);
  templates.bb = createTemplate(7, "B", "bb", bishop, BLACK);
  templates.wq = createTemplate(8, "Q", "wq", queen, WHITE);
  templates.bq = createTemplate(9, "Q", "bq", queen, BLACK);
  templates.wk = createTemplate(10, "K", "wk", king, WHITE);
  templates.bk = createTemplate(11, "K", "bk", king, BLACK);
  templates.wh = createTemplate(12, "H", "wh_new", hawk, WHITE);
  templates.bh = createTemplate(13, "H", "bh_new", hawk, BLACK);
  templates.wg = createTemplate(14, "G", "wg_new_new", guard, WHITE);
  templates.bg = createTemplate(15, "G", "bg_new_new", guard, BLACK);
  templates.wc = createTemplate(16, "C", "wc", chancellor, WHITE);
  templates.bc = createTemplate(17, "C", "bc", chancellor, BLACK);
  templates.wpr = createTemplate(18, "P", "wpr", princess, WHITE);
  templates.bpr = createTemplate(19, "P", "bpr", princess, BLACK);
  templates.wro = createTemplate(20, "R", "wro", rose, WHITE);
  templates.bro = createTemplate(21, "R", "bro", rose, BLACK);
  templates.ww = createTemplateSpecial(22, "W", "ww", witch, () => false, () => {}, WHITE);
  templates.bw = createTemplateSpecial(23, "W", "bw", witch, () => false, () => {}, BLACK);
  templates.wa = createTemplate(26, "A", "wa", amazon, WHITE);
  templates.ba = createTemplate(27, "A", "ba", amazon, BLACK);
  templates.whu = createTemplate(28, "H", "whu", huygen, WHITE);
  templates.bhu = createTemplate(29, "H", "bhu", huygen, BLACK);
}

export const pawn_done_impl = (x1: number, y1: number, x2: number, y2: number, color: Color, piece: Piece, board: BoardState) => {
  piece.state['dj'] = 0;
  if (color === WHITE && y2 >= 8) piece.p = templates.wq;
  else if (color === BLACK && y2 <= 1) piece.p = templates.bq;
}

export function validateMove(board: BoardState, fromX: number, fromY: number, toX: number, toY: number, currentTurn: Color): boolean {
  if (fromX === toX && fromY === toY) return false;

  const piece = board.pieceAt(fromX, fromY);
  if (!piece) return false;
  if (piece.p.color !== currentTurn) return false;

  const targetPiece = board.pieceAt(toX, toY);
  if (targetPiece && targetPiece.p.color === currentTurn) return false;

  let valid = false;
  if (!targetPiece) {
    valid = piece.p.moves(fromX, fromY, toX, toY, currentTurn, piece, board);
  } else {
    valid = piece.p.takes(fromX, fromY, toX, toY, currentTurn, piece, board);
  }

  return valid;
}

export function applyMove(board: BoardState, fromX: number, fromY: number, toX: number, toY: number): boolean {
  const piece = board.pieceAt(fromX, fromY);
  if (!piece) return false;

  const targetPieceIndex = board.pieces.findIndex(p => p.x === toX && p.y === toY);
  if (targetPieceIndex !== -1) {
    board.pieces.splice(targetPieceIndex, 1);
  }

  piece.p.done(fromX, fromY, toX, toY, piece.p.color, piece, board);

  piece.x = toX;
  piece.y = toY;

  return true;
}

export function setupStandardPieces(board: BoardState) {
    board.pieces = [];
    const backRowW = [templates.wr, templates.wn, templates.wb, templates.wq, templates.wk, templates.wb, templates.wn, templates.wr];
    const backRowB = [templates.br, templates.bn, templates.bb, templates.bq, templates.bk, templates.bb, templates.bn, templates.br];
    for(let i=1; i<=8; i++) {
        board.createPiece(i, 2, templates.wp);
        board.createPiece(i, 7, templates.bp);
        board.createPiece(i, 1, backRowW[i-1]);
        board.createPiece(i, 8, backRowB[i-1]);
    }
}

export function hydrateBoard(boardPieces: any[]): Piece[] {
  return boardPieces.map((p: any) => {
    // Find the matching template by id or image name since functions are lost in JSON serialization
    const template = Object.values(templates).find(t => t.id === p.p.id || t.image === p.p.image);
    if (template) {
      return {
        ...p,
        p: template
      };
    }
    return p;
  });
}
