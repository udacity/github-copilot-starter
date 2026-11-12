'use client';

import { useEffect, useRef, useState } from 'react';
import { createEmptyBoard, createPuzzle, DIFFICULTIES, findConflicts } from '../lib/sudoku';

const SCORE_STORAGE_KEY = 'sudoku-top10-v1';
const SCORE_LIMIT = 10;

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
      record.timeSeconds < 0
    )) {
      throw new Error(`Saved ${level.toLowerCase()} leaderboard data is invalid.`);
    }

    scores[level] = records
      .map((record) => ({ name: record.name.trim().slice(0, 20), timeSeconds: record.timeSeconds }))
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
  const [scores, setScores] = useState(emptyScores);
  const [scoresReady, setScoresReady] = useState(false);
  const [scoresError, setScoresError] = useState('');
  const [pendingScore, setPendingScore] = useState(null);
  const [playerName, setPlayerName] = useState('');
  const [nameError, setNameError] = useState('');
  const [scoreNotice, setScoreNotice] = useState('');
  const startedAt = useRef(null);
  const conflicts = findConflicts(board);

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
    setPendingScore(null);
    setPlayerName('');
    setNameError('');
    setScoreNotice('');
  }

  function handleCellChange(row, col, value) {
    if (completed) return;

    const nextBoard = board.map((line) => line.slice());
    nextBoard[row][col] = value;
    setBoard(nextBoard);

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
        setPendingScore({ difficulty, timeSeconds });
      } else {
        setPendingScore(null);
        setScoreNotice(scoresError
          ? 'Your time could not be added because the leaderboard is unavailable.'
          : 'Your time did not make this difficulty’s Top 10.');
      }
    }
  }

  useEffect(() => {
    startGame('Medium');
  }, []);

  useEffect(() => {
    try {
      const savedScores = window.localStorage.getItem(SCORE_STORAGE_KEY);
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
        { name, timeSeconds: pendingScore.timeSeconds }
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

  const statusClass = completed
    ? 'message success'
    : conflicts.size
      ? 'message error'
      : 'message';

  return (
    <main className="game">
      <header className="game-header">
        <p className="eyebrow">NUMBER LOGIC</p>
        <h1>Sudoku</h1>
        <p className="subtitle">Fill every row, column, and 3 × 3 box with numbers 1–9.</p>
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
          conflicts={conflicts}
          completed={completed}
          onCellChange={handleCellChange}
        />
        <div className="game-footer">
          <p id="message" className={statusClass} role="status" aria-live="polite">
            {message}
          </p>
          <button type="button" className="new-game-button" onClick={() => startGame()}>
            New game
          </button>
        </div>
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
                <time className="leaderboard-time">{formatTime(score.timeSeconds)}</time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
