import '../styles.css';

export const metadata = {
  title: 'Sudoku',
  description: 'Play a colorful Sudoku puzzle with selectable difficulty.'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
