# Copilot instructions

## Project structure

- This is a JavaScript Sudoku game using the Next.js App Router, React, and Playwright.
- Keep page and browser-interaction code in `app/`; `app/page.js` is a client component.
- Keep Sudoku generation and rule helpers in `lib/sudoku.js`.
- Global application styles live in `styles.css`.
- Browser tests live in `tests/` and use Playwright.

## Implementation guidance

- Reuse the helpers in `lib/sudoku.js` rather than duplicating Sudoku validation or generation logic.
- Keep browser-only APIs such as `localStorage` in client-side code and handle unavailable or invalid stored data explicitly.
- Preserve accessible labels, status announcements, and keyboard-operable controls when changing the UI.
- Keep changes focused and avoid editing generated output such as `.next/`.

## Verification

- Run `npm run lint` for ESLint checks.
- Run `npm test` for the Playwright browser suite.
- Run `npm run build` to verify the production build.
