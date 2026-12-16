const { test, expect } = require('@playwright/test');

async function openGame(page) {
  await page.goto('/');
  await expect(page.getByRole('group', { name: 'Sudoku puzzle' })).toBeVisible();
  await expect(page.locator('.sudoku-cell.prefilled')).toHaveCount(34);
  await expect(page.locator('.leaderboard')).toHaveAttribute('data-ready', 'true');
}

function countSolutions(board, limit = 2) {
  let bestCell = null;
  let bestCandidates = null;

  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (board[row][col] !== 0) continue;

      const candidates = [];
      for (let number = 1; number <= 9; number++) {
        let safe = true;
        for (let index = 0; index < 9; index++) {
          if (board[row][index] === number || board[index][col] === number) {
            safe = false;
            break;
          }
        }

        const boxRow = row - row % 3;
        const boxCol = col - col % 3;
        for (let r = boxRow; safe && r < boxRow + 3; r++) {
          for (let c = boxCol; c < boxCol + 3; c++) {
            if (board[r][c] === number) {
              safe = false;
              break;
            }
          }
        }
        if (safe) candidates.push(number);
      }

      if (!candidates.length) return 0;
      if (!bestCandidates || candidates.length < bestCandidates.length) {
        bestCell = [row, col];
        bestCandidates = candidates;
        if (candidates.length === 1) break;
      }
    }
    if (bestCandidates && bestCandidates.length === 1) break;
  }

  if (!bestCell) return 1;

  let solutions = 0;
  const [row, col] = bestCell;
  for (const number of bestCandidates) {
    board[row][col] = number;
    solutions += countSolutions(board, limit - solutions);
    board[row][col] = 0;
    if (solutions >= limit) return solutions;
  }
  return solutions;
}

async function readBoard(page) {
  const values = await page.locator('.sudoku-cell').evaluateAll(cells =>
    cells.map(cell => Number(cell.value) || 0)
  );
  return Array.from({ length: 9 }, (_, row) => values.slice(row * 9, row * 9 + 9));
}

function solveBoard(board) {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (board[row][col] !== 0) continue;
      for (let number = 1; number <= 9; number++) {
        const rowConflict = board[row].includes(number);
        const columnConflict = board.some(line => line[col] === number);
        const boxRow = row - row % 3;
        const boxCol = col - col % 3;
        let boxConflict = false;
        for (let r = boxRow; r < boxRow + 3; r++) {
          for (let c = boxCol; c < boxCol + 3; c++) {
            if (board[r][c] === number) boxConflict = true;
          }
        }
        if (rowConflict || columnConflict || boxConflict) continue;

        board[row][col] = number;
        if (solveBoard(board)) return true;
        board[row][col] = 0;
      }
      return false;
    }
  }
  return true;
}

async function completePuzzle(page) {
  const solution = await readBoard(page);
  expect(solveBoard(solution)).toBe(true);

  const cells = page.locator('.sudoku-cell');
  for (let index = 0; index < 81; index++) {
    if (!(await cells.nth(index).isDisabled())) {
      await cells.nth(index).fill(String(solution[Math.floor(index / 9)][index % 9]));
    }
  }
}

test('generates unique puzzles with the expected clue count at each difficulty', async ({ page }) => {
  await openGame(page);
  const difficulty = page.getByRole('combobox', { name: 'Difficulty' });
  const expectedClues = { Easy: 40, Medium: 34, Hard: 28 };

  for (const [level, clueCount] of Object.entries(expectedClues)) {
    await difficulty.selectOption(level);
    for (let game = 0; game < 2; game++) {
      await expect(page.locator('.sudoku-cell')).toHaveCount(81);
      await expect(page.locator('.sudoku-cell.prefilled')).toHaveCount(clueCount);
      expect(countSolutions(await readBoard(page))).toBe(1);
      if (game === 0) await page.getByRole('button', { name: 'New game' }).click();
    }
  }

  const boxColors = await page.locator('.sudoku-cell').evaluateAll(cells =>
    [...new Set(cells.map(cell => getComputedStyle(cell).backgroundColor))]
  );
  expect(boxColors).toHaveLength(9);
});

test('immediately highlights a conflicting entry', async ({ page }) => {
  await openGame(page);
  const cells = page.locator('.sudoku-cell');
  const board = await readBoard(page);
  let target = null;
  let conflictingNumber = null;

  for (let row = 0; row < 9 && !target; row++) {
    for (let col = 0; col < 9 && !target; col++) {
      if (board[row][col] !== 0) continue;
      for (let index = 0; index < 9; index++) {
        const number = board[row][index] || board[index][col];
        if (number) {
          target = row * 9 + col;
          conflictingNumber = number;
          break;
        }
      }
    }
  }

  expect(target).not.toBeNull();
  await cells.nth(target).fill(String(conflictingNumber));
  await expect(page.getByRole('status')).toContainText('conflicts');
  await expect(cells.nth(target)).toHaveAttribute('aria-invalid', 'true');
  await expect(cells.nth(target)).toHaveCSS('background-color', 'rgb(255, 224, 224)');
});

test('Check highlights an incorrect entry that does not conflict with its row, column, or box', async ({ page }) => {
  await openGame(page);
  const board = await readBoard(page);
  const solution = board.map((row) => row.slice());
  expect(solveBoard(solution)).toBe(true);

  let target = null;
  let wrongNumber = null;
  for (let row = 0; row < 9 && target === null; row++) {
    for (let col = 0; col < 9 && target === null; col++) {
      if (board[row][col] !== 0) continue;
      for (let number = 1; number <= 9; number++) {
        const boxRow = row - row % 3;
        const boxCol = col - col % 3;
        const conflicts = board[row].includes(number) ||
          board.some((line) => line[col] === number) ||
          board.slice(boxRow, boxRow + 3).some((line) =>
            line.slice(boxCol, boxCol + 3).includes(number)
          );
        if (!conflicts && number !== solution[row][col]) {
          target = row * 9 + col;
          wrongNumber = number;
          break;
        }
      }
    }
  }

  expect(target).not.toBeNull();
  const cells = page.locator('.sudoku-cell');
  await cells.nth(target).fill(String(wrongNumber));
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Some entries are incorrect');
  await expect(cells.nth(target)).toHaveAttribute('aria-invalid', 'true');
});

test('saves solve time and hint count and keeps them after reload', async ({ page }) => {
  await openGame(page);
  await page.getByRole('button', { name: 'Hint', exact: true }).click();
  await expect(page.locator('.hint-count')).toHaveText('Hints used: 1');
  await completePuzzle(page);
  await expect(page.getByRole('status')).toHaveText('Congratulations! You solved the puzzle!');
  await expect(page.getByLabel('New Top 10 time! Enter your name:')).toBeVisible();
  await page.getByLabel('New Top 10 time! Enter your name:').fill('Puzzle Pro');
  await page.getByRole('button', { name: 'Save score' }).click();

  await expect(page.locator('.score-notice')).toHaveText('Your score was added to the Top 10.');
  await expect(page.locator('.leaderboard-list')).toContainText('1 hint');
  const savedScore = await page.evaluate(() => JSON.parse(localStorage.getItem('sudoku-top10-v1')).Medium[0]);
  expect(savedScore).toMatchObject({ name: 'Puzzle Pro', hints: 1 });
  await page.reload();
  await expect(page.locator('.leaderboard-list')).toContainText('Puzzle Pro');
  await expect(page.locator('.leaderboard-list')).toContainText('1 hint');
});

test('dark mode persists after reload', async ({ page }) => {
  await openGame(page);
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible();
  await expect(page.locator('.game-panel')).toHaveCSS('background-color', 'rgba(25, 36, 54, 0.96)');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible();
});

test('keeps only the ten fastest scores per difficulty', async ({ page }) => {
  const key = 'sudoku-top10-v1';
  const seededScores = {
    Easy: [],
    Medium: Array.from({ length: 10 }, (_, index) => ({
      name: `Player ${index + 1}`,
      timeSeconds: 300 + index
    })),
    Hard: []
  };
  await page.addInitScript(({ storageKey, value }) => {
    localStorage.setItem(storageKey, JSON.stringify(value));
  }, { storageKey: key, value: seededScores });

  await openGame(page);
  await expect(page.locator('.leaderboard-list li').first()).toContainText('0 hints');
  await completePuzzle(page);
  await page.getByLabel('New Top 10 time! Enter your name:').fill('Fast Player');
  await page.getByRole('button', { name: 'Save score' }).click();

  const leaderboard = page.locator('.leaderboard-list li');
  await expect(leaderboard).toHaveCount(10);
  await expect(leaderboard.first()).toContainText('Fast Player');
  await expect(page.getByText('Player 10', { exact: true })).toHaveCount(0);

  const storedScores = await page.evaluate((storageKey) =>
    JSON.parse(localStorage.getItem(storageKey)), key
  );
  expect(storedScores.Medium).toHaveLength(10);
  expect(storedScores.Medium[0].name).toBe('Fast Player');
  expect(storedScores.Medium.map((score) => score.timeSeconds)).toEqual(
    storedScores.Medium.map((score) => score.timeSeconds).slice().sort((a, b) => a - b)
  );
});
