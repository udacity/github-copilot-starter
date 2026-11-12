export const DIFFICULTIES = {
  Easy: 40,
  Medium: 34,
  Hard: 28
};

const SIZE = 9;
const EMPTY = 0;

export function createEmptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY));
}

function isSafe(board, row, col, number) {
  for (let index = 0; index < SIZE; index++) {
    if (board[row][index] === number || board[index][col] === number) return false;
  }

  const startRow = row - row % 3;
  const startCol = col - col % 3;
  for (let boxRow = startRow; boxRow < startRow + 3; boxRow++) {
    for (let boxCol = startCol; boxCol < startCol + 3; boxCol++) {
      if (board[boxRow][boxCol] === number) return false;
    }
  }
  return true;
}

function fillBoard(board) {
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      if (board[row][col] !== EMPTY) continue;

      const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9];
      for (let index = numbers.length - 1; index > 0; index--) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [numbers[index], numbers[randomIndex]] = [numbers[randomIndex], numbers[index]];
      }

      for (const number of numbers) {
        if (!isSafe(board, row, col, number)) continue;
        board[row][col] = number;
        if (fillBoard(board)) return true;
        board[row][col] = EMPTY;
      }
      return false;
    }
  }
  return true;
}

function candidatesFor(board, row, col) {
  const candidates = [];
  for (let number = 1; number <= SIZE; number++) {
    if (isSafe(board, row, col, number)) candidates.push(number);
  }
  return candidates;
}

function countSolutions(board, limit) {
  let bestCell = null;
  let bestCandidates = null;

  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      if (board[row][col] !== EMPTY) continue;
      const candidates = candidatesFor(board, row, col);
      if (candidates.length === 0) return 0;
      if (!bestCandidates || candidates.length < bestCandidates.length) {
        bestCell = [row, col];
        bestCandidates = candidates;
        if (candidates.length === 1) break;
      }
    }
    if (bestCandidates?.length === 1) break;
  }

  if (!bestCell) return 1;

  let solutions = 0;
  const [row, col] = bestCell;
  for (const number of bestCandidates) {
    board[row][col] = number;
    solutions += countSolutions(board, limit - solutions);
    board[row][col] = EMPTY;
    if (solutions >= limit) return solutions;
  }
  return solutions;
}

export function hasUniqueSolution(board) {
  if (!Array.isArray(board) || board.length !== SIZE ||
      board.some((row) => !Array.isArray(row) || row.length !== SIZE ||
        row.some((value) => !Number.isInteger(value) || value < EMPTY || value > SIZE))) {
    return false;
  }

  const candidate = board.map((row) => row.slice());
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const number = candidate[row][col];
      if (number === EMPTY) continue;
      candidate[row][col] = EMPTY;
      const safe = isSafe(candidate, row, col, number);
      candidate[row][col] = number;
      if (!safe) return false;
    }
  }

  return countSolutions(candidate, 2) === 1;
}

function shuffle(items) {
  for (let index = items.length - 1; index > 0; index--) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [items[index], items[randomIndex]] = [items[randomIndex], items[index]];
  }
  return items;
}

export function createPuzzle(clueCount) {
  const solution = createEmptyBoard();
  if (!fillBoard(solution)) {
    throw new Error('Unable to generate a complete Sudoku solution.');
  }

  const puzzle = solution.map((row) => row.slice());
  const cells = shuffle(Array.from({ length: SIZE * SIZE }, (_, index) => index));
  let clues = SIZE * SIZE;

  for (const cell of cells) {
    if (clues <= clueCount) break;
    const row = Math.floor(cell / SIZE);
    const col = cell % SIZE;
    const savedValue = puzzle[row][col];
    puzzle[row][col] = EMPTY;
    if (hasUniqueSolution(puzzle)) {
      clues--;
    } else {
      puzzle[row][col] = savedValue;
    }
  }

  if (!hasUniqueSolution(puzzle)) {
    throw new Error('Generated Sudoku puzzle does not have exactly one solution.');
  }

  return { puzzle, solution };
}

export function findConflicts(board) {
  const conflicts = new Set();
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const number = board[row][col];
      if (number === EMPTY) continue;

      for (let otherCol = col + 1; otherCol < SIZE; otherCol++) {
        if (board[row][otherCol] === number) {
          conflicts.add(`${row}-${col}`);
          conflicts.add(`${row}-${otherCol}`);
        }
      }
      for (let otherRow = row + 1; otherRow < SIZE; otherRow++) {
        if (board[otherRow][col] === number) {
          conflicts.add(`${row}-${col}`);
          conflicts.add(`${otherRow}-${col}`);
        }
      }

      const boxRow = row - row % 3;
      const boxCol = col - col % 3;
      for (let compareRow = boxRow; compareRow < boxRow + 3; compareRow++) {
        for (let compareCol = boxCol; compareCol < boxCol + 3; compareCol++) {
          if ((compareRow > row || (compareRow === row && compareCol > col)) &&
              board[compareRow][compareCol] === number) {
            conflicts.add(`${row}-${col}`);
            conflicts.add(`${compareRow}-${compareCol}`);
          }
        }
      }
    }
  }
  return conflicts;
}
