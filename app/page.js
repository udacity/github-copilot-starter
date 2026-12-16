'use client';

import { useEffect, useRef, useState } from 'react';
import { createEmptyBoard, createPuzzle, DIFFICULTIES, findConflicts } from '../lib/sudoku';

const SCORE_STORAGE_KEY = 'sudoku-top10-v1';
const SCORE_LIMIT = 10;
const THEME_STORAGE_KEY = 'sudoku-theme-v1';

function emptyScores() {
  return Object.fromEntries(Object.keys(DIFFICULTIES).map((level) => [level, []]));
}

function formatTime(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const clock = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return hours ? `${hours}:${clock}` : clock;
}

function parseScores(rawScores) {
  const parsed = JSON.parse(rawScores);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Saved leaderboard data has an invalid format.');
  }

  const scores = emptyScores();
  for (const level of Object.keys(DIFFICULTIES)) {
    const records = parsed[level] ?? [];
    if (!Array.isArray(records) || records.some((record) =>
      !record ||
      typeof record.name !== 'string' ||
      !record.name.trim() ||
      !Number.isInteger(record.timeSeconds) ||
      record.timeSeconds < 0 ||
      (record.hints !== undefined && (!Number.isInteger(record.hints) || record.hints < 0))
    )) {
      throw new Error(`Saved ${level.toLowerCase()} leaderboard data is invalid.`);
    }

    scores[level] = records
      .map((record) => ({
        name: record.name.trim().slice(0, 20),
        timeSeconds: record.timeSeconds,
        hints: record.hints ?? 0
      }))
      .sort((a, b) => a.timeSeconds - b.timeSeconds)
      .slice(0, SCORE_LIMIT);
  }
  return scores;
}

function SudokuCell({ row, col, value, prefilled, completed, conflict, onChange }) {
  const classes = ['sudoku-cell'];
  if (prefilled) classes.push('prefilled');
  if (conflict) classes.push('incorrect');

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[1-9]"
      maxLength={1}
      className={classes.join(' ')}
      value={value === 0 ? '' : String(value)}
      disabled={prefilled || completed}
      aria-label={`Row ${row + 1}, column ${col + 1}`}
      aria-invalid={conflict ? 'true' : undefined}
      onChange={(event) => {
        const digit = event.target.value.replace(/[^1-9]/g, '').slice(-1);
        onChange(row, col, digit ? Number(digit) : 0);
      }}
    />
  );
}

function SudokuBoard({ board, initialBoard, conflicts, completed, onCellChange }) {
  return (
    <div id="sudoku-board" role="group" aria-label="Sudoku puzzle">
      {board.map((row, rowIndex) => (
        <div className="sudoku-row" key={rowIndex}>
          {row.map((value, colIndex) => (
            <SudokuCell
              key={colIndex}
              row={rowIndex}
              col={colIndex}
              value={value}
              prefilled={initialBoard[rowIndex][colIndex] !== 0}
              completed={completed}
              conflict={conflicts.has(`${rowIndex}-${colIndex}`)}
              onChange={onCellChange}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export default function SudokuGame() {
  const [difficulty, setDifficulty] = useState('Medium');
  const [board, setBoard] = useState(createEmptyBoard);
  const [initialBoard, setInitialBoard] = useState(createEmptyBoard);
  const [solution, setSolution] = useState(null);
  const [message, setMessage] = useState('');
  const [completed, setCompleted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [hintCount, setHintCount] = useState(0);
  const [checkedErrors, setCheckedErrors] = useState(new Set());
  const [scores, setScores] = useState(emptyScores);
  const [scoresReady, setScoresReady] = useState(false);
  const [scoresError, setScoresError] = useState('');
  const [pendingScore, setPendingScore] = useState(null);
  const [playerName, setPlayerName] = useState('');
  const [nameError, setNameError] = useState('');
  const [scoreNotice, setScoreNotice] = useState('');
  const [isDark, setIsDark] = useState(false);
  const [themeError, setThemeError] = useState('');
  const startedAt = useRef(null);
  const conflicts = findConflicts(board);
  const incorrectCells = new Set([...conflicts, ...checkedErrors]);

  function startGame(nextDifficulty = difficulty) {
    const game = createPuzzle(DIFFICULTIES[nextDifficulty]);
    startedAt.current = Date.now();
    setDifficulty(nextDifficulty);
    setInitialBoard(game.puzzle.map((row) => row.slice()));
    setBoard(game.puzzle.map((row) => row.slice()));
    setSolution(game.solution);
    setMessage('');
    setCompleted(false);
    setElapsedSeconds(0);
    setHintCount(0);
    setCheckedErrors(new Set());
    setPendingScore(null);
    setPlayerName('');
    setNameError('');
    setScoreNotice('');
  }

  function handleCellChange(row, col, value, hintsUsed = hintCount) {
    if (completed) return;

    const nextBoard = board.map((line) => line.slice());
    nextBoard[row][col] = value;
    setBoard(nextBoard);
    setCheckedErrors(new Set());

    const nextConflicts = findConflicts(nextBoard);
    if (nextConflicts.size > 0) {
      setMessage('That number conflicts with another cell.');
      return;
    }

    setMessage('');
    const isFull = nextBoard.every((line) => line.every((cell) => cell !== 0));
    const isSolved = isFull && solution && nextBoard.every((line, rowIndex) =>
      line.every((cell, colIndex) => cell === solution[rowIndex][colIndex])
    );

    if (isSolved) {
      const timeSeconds = Math.floor((Date.now() - startedAt.current) / 1000);
      setCompleted(true);
      setMessage('Congratulations! You solved the puzzle!');
      setElapsedSeconds(timeSeconds);
      setScoreNotice('');

      const levelScores = scores[difficulty];
      if (scoresReady && !scoresError &&
          (levelScores.length < SCORE_LIMIT || timeSeconds < levelScores[SCORE_LIMIT - 1].timeSeconds)) {
        setPendingScore({ difficulty, timeSeconds, hints: hintsUsed });
      } else {
        setPendingScore(null);
        setScoreNotice(scoresError
          ? 'Your time could not be added because the leaderboard is unavailable.'
          : 'Your time did not make this difficulty’s Top 10.');
      }
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Generate a random puzzle after hydration to keep server and client markup consistent.
    startGame('Medium');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- The initial puzzle is intentionally created only once.
  }, []);

  useEffect(() => {
    try {
      const savedScores = window.localStorage.getItem(SCORE_STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Hydrate persisted scores after the client mounts.
      if (savedScores) setScores(parseScores(savedScores));
    } catch (error) {
      setScoresError(error instanceof Error
        ? error.message
        : 'The saved leaderboard could not be loaded.');
    } finally {
      setScoresReady(true);
    }
  }, []);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark') {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Synchronize the initial theme with the persisted browser preference.
        setIsDark(true);
        document.documentElement.dataset.theme = 'dark';
      }
    } catch (error) {
      setThemeError(error instanceof Error
        ? `The theme preference could not be loaded: ${error.message}`
        : 'The theme preference could not be loaded.');
    }
  }, []);

  useEffect(() => {
    if (!solution || completed) return undefined;
    const timer = window.setInterval(() => {
      if (startedAt.current !== null) {
        setElapsedSeconds(Math.floor((Date.now() - startedAt.current) / 1000));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [solution, completed]);

  function saveScore(event) {
    event.preventDefault();
    const name = playerName.trim().slice(0, 20);
    if (!name) {
      setNameError('Enter a name to save your score.');
      return;
    }
    if (!pendingScore || scoresError) return;

    const nextScores = {
      ...scores,
      [pendingScore.difficulty]: [
        ...scores[pendingScore.difficulty],
        { name, timeSeconds: pendingScore.timeSeconds, hints: pendingScore.hints }
      ].sort((a, b) => a.timeSeconds - b.timeSeconds).slice(0, SCORE_LIMIT)
    };

    try {
      window.localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(nextScores));
      setScores(nextScores);
      setPendingScore(null);
      setPlayerName('');
      setNameError('');
      setScoreNotice('Your score was added to the Top 10.');
    } catch (error) {
      setPendingScore(null);
      setScoresError(error instanceof Error
        ? `Your score could not be saved: ${error.message}`
        : 'Your score could not be saved.');
    }
  }

  function giveHint() {
    if (!solution || completed) return;

    for (let row = 0; row < board.length; row++) {
      const col = board[row].indexOf(0);
      if (col !== -1) {
        const nextHintCount = hintCount + 1;
        setHintCount(nextHintCount);
        handleCellChange(row, col, solution[row][col], nextHintCount);
        return;
      }
    }
  }

  function checkEntries() {
    if (!solution || completed) return;

    const errors = new Set();
    board.forEach((row, rowIndex) => row.forEach((value, colIndex) => {
      if (value !== 0 && value !== solution[rowIndex][colIndex]) {
        errors.add(`${rowIndex}-${colIndex}`);
      }
    }));
    setCheckedErrors(errors);
    setMessage(errors.size
      ? 'Some entries are incorrect. Check the highlighted cells.'
      : 'All filled entries are correct.');
  }

  function toggleTheme() {
    const nextTheme = isDark ? 'light' : 'dark';
    document.documentElement.dataset.theme = nextTheme;
    setIsDark(nextTheme === 'dark');
    setThemeError('');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch (error) {
      setThemeError(error instanceof Error
        ? `Theme changed, but the preference could not be saved: ${error.message}`
        : 'Theme changed, but the preference could not be saved.');
    }
  }

  const statusClass = completed
    ? 'message success'
    : conflicts.size || checkedErrors.size
      ? 'message error'
      : 'message';

  return (
    <main className="game">
      <header className="game-header">
        <p className="eyebrow">NUMBER LOGIC</p>
        <h1>Sudoku</h1>
        <p className="subtitle">Fill every row, column, and 3 × 3 box with numbers 1–9.</p>
        <button type="button" className="theme-button" onClick={toggleTheme}>
          Switch to {isDark ? 'light' : 'dark'} mode
        </button>
      </header>
      <section className="game-panel" aria-label="Sudoku game">
        <div className="game-toolbar">
          <label className="difficulty-control">
            <span>Difficulty</span>
            <select
              value={difficulty}
              onChange={(event) => startGame(event.target.value)}
              aria-label="Difficulty"
            >
              {Object.keys(DIFFICULTIES).map((level) => (
                <option key={level} value={level}>{level}</option>
              ))}
            </select>
          </label>
          <span className="clue-count">{DIFFICULTIES[difficulty]} starting numbers</span>
          <span className="timer" aria-label="Elapsed time" data-testid="elapsed-time">
            {formatTime(elapsedSeconds)}
          </span>
        </div>
        <SudokuBoard
          board={board}
          initialBoard={initialBoard}
          conflicts={incorrectCells}
          completed={completed}
          onCellChange={handleCellChange}
        />
        <div className="game-footer">
          <p id="message" className={statusClass} role="status" aria-live="polite">
            {message}
          </p>
          <div className="game-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={giveHint}
              disabled={completed || board.every((row) => row.every((cell) => cell !== 0))}
            >
              Hint
            </button>
            <button type="button" className="secondary-button" onClick={checkEntries} disabled={completed}>
              Check
            </button>
            <button type="button" className="new-game-button" onClick={() => startGame()}>
              New game
            </button>
          </div>
        </div>
        <p className="hint-count" aria-live="polite">Hints used: {hintCount}</p>
        {completed && (
          <p className="completion-time">Solved in {formatTime(elapsedSeconds)}.</p>
        )}
        {pendingScore && (
          <form className="score-entry" onSubmit={saveScore}>
            <label htmlFor="player-name">New Top 10 time! Enter your name:</label>
            <div className="score-entry-controls">
              <input
                id="player-name"
                type="text"
                value={playerName}
                maxLength={20}
                autoComplete="nickname"
                onChange={(event) => {
                  setPlayerName(event.target.value);
                  setNameError('');
                }}
              />
              <button type="submit" className="new-game-button">Save score</button>
            </div>
            {nameError && <p className="message error" role="alert">{nameError}</p>}
          </form>
        )}
        {scoreNotice && <p className="score-notice" role="status">{scoreNotice}</p>}
        {scoresError && <p className="message error" role="alert">{scoresError}</p>}
        {themeError && <p className="message error" role="alert">{themeError}</p>}
      </section>
      <section className="leaderboard" aria-labelledby="leaderboard-title" data-ready={scoresReady}>
        <div className="leaderboard-heading">
          <div>
            <p className="eyebrow">PERSONAL BESTS</p>
            <h2 id="leaderboard-title">{difficulty} Top 10</h2>
          </div>
          <span className="leaderboard-caption">Fastest solve times on this device</span>
        </div>
        {!scoresReady ? (
          <p className="leaderboard-empty">Loading scores…</p>
        ) : scores[difficulty].length === 0 ? (
          <p className="leaderboard-empty">No scores yet. Complete a puzzle to set a record.</p>
        ) : (
          <ol className="leaderboard-list">
            {scores[difficulty].map((score, index) => (
              <li key={`${score.name}-${score.timeSeconds}-${index}`}>
                <span className="leaderboard-rank">{index + 1}</span>
                <span className="leaderboard-name">{score.name}</span>
                <span className="leaderboard-hints">{score.hints} {score.hints === 1 ? 'hint' : 'hints'}</span>
                <time className="leaderboard-time">{formatTime(score.timeSeconds)}</time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
