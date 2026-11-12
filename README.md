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

## Features

- Choose Easy (40 clues), Medium (34 clues), or Hard (28 clues).
- Generate a new puzzle without refreshing the page.
- Each generated puzzle is checked to have exactly one solution.
- Conflicting entries are highlighted immediately.
- Correctly completing the puzzle displays a congratulatory message.
- Track solve times and save the ten fastest scores per difficulty in browser local storage.
- Enter a name when a completed time qualifies for the Top 10.
