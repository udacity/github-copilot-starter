# Sudoku

A browser-based Sudoku game built with React and Next.js App Router.

## Run the game

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Create and run a production build with:

```bash
npm run build
npm start
```

## Run the tests

Install the Playwright Chromium browser once:

```bash
npx playwright install chromium
```

Run the browser tests with:

```bash
npm test
```

Playwright starts the Next.js development server for the suite. Tests cover puzzle generation and uniqueness at every difficulty, conflict feedback, and successful completion.

Run ESLint with:

```bash
npm run lint
```

## Copilot workflow evidence

Initial passing browser-test run:

```text
npx playwright test --workers=1
Running 6 tests using 1 worker

  ok 1 tests\sudoku.spec.js:110:1 › generates unique puzzles with the expected clue count at each difficulty (1.4s)
  ok 2 tests\sudoku.spec.js:131:1 › immediately highlights a conflicting entry (844ms)
  ok 3 tests\sudoku.spec.js:159:1 › Check highlights an incorrect entry that does not conflict with its row, column, or box (843ms)
  ok 4 tests\sudoku.spec.js:195:1 › saves solve time and hint count and keeps them after reload (2.6s)
  ok 5 tests\sudoku.spec.js:214:1 › dark mode persists after reload (1.3s)
  ok 6 tests\sudoku.spec.js:225:1 › keeps only the ten fastest scores per difficulty (2.3s)

6 passed (21.1s)
```

Suggestion review example:

- **Suggestion:** Skip solution-uniqueness checks when removing clues to make puzzle generation faster.
- **Evaluation:** The generator in [`lib/sudoku.js`](./lib/sudoku.js) preserves a clue whenever its removal would make a puzzle non-unique. The test in [`tests/sudoku.spec.js`](./tests/sudoku.spec.js) verifies uniqueness and the expected clue count at each difficulty.
- **Decision:** Reject this suggestion as stated; it would break the one-solution guarantee. Keep the validation unless a replacement algorithm preserves uniqueness and passes the test.

## Features

- Choose Easy (40 clues), Medium (34 clues), or Hard (28 clues).
- Generate a new puzzle without refreshing the page.
- Each generated puzzle is checked to have exactly one solution.
- Conflicting entries are highlighted immediately.
- Use Hint to fill one empty cell or Check to highlight incorrect entries.
- Switch between light and dark themes; the selected theme is remembered on this device.
- Correctly completing the puzzle displays a congratulatory message.
- Track solve times and save the ten fastest scores per difficulty, including hint counts, in browser local storage.
- Enter a name when a completed time qualifies for the Top 10.
