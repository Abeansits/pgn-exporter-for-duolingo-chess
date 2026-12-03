```
                   _+_
     \^^^/        (   )        ,^.        [`'`']        .          _
     (   )         ) (        (  '\        |  |        ( )        ( )
      ) (         /   \        |  \        |  |        / \        / \
     /___\       /_____\      /____\      [____]      /___\      (___)

  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##
    ##  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##  ##

          1. e4 e5  2. Nf3 Nc6  ...  every game, one .pgn file
```

# PGN exporter for Duolingo Chess

Download every chess game you've played in Duolingo's chess course as one standard PGN file, ready to import into Lichess, chess.com or any chess app for analysis.

- Games against the bot (Oscar) and against other players
- Moves converted to standard algebraic notation (SAN), with check and mate marks
- Dates, result, how the game ended and opponent rating in the PGN headers
- Each game is replayed and checked against the final position Duolingo saved
- No dependencies, no install, nothing leaves your browser

## How to use

1. Open [duolingo.com](https://www.duolingo.com) in a desktop browser and sign in.
2. Open the developer console (`F12`, or `Cmd+Option+J` on Mac / `Ctrl+Shift+J` on Windows in Chrome).
3. Chrome may block pasting the first time. Type `allow pasting` and press Enter.
4. Paste the whole of [`duolingo-chess-export.js`](duolingo-chess-export.js) and press Enter.
5. Progress shows in the console. When it's done, `duolingo-chess-YYYY-MM-DD.pgn` downloads.

To run it without the automatic download, set `window.__duoNoAutoRun = true` before pasting, then call `await duoChessExport({ download: false })`. It returns `{ pgn, count, problems }`.

## How it works

The script reads your Duolingo session from the page you're already signed in to, lists your chess matches, fetches each one's move history, and builds the PGN locally. It talks only to duolingo.com.

## Caveats

- It uses Duolingo's **unofficial, undocumented** API. Duolingo can change it at any time, and the script may stop working without warning.
- Pasting code into your browser console gives it access to your signed-in session. Read the script before you run it (it's short), and only run copies from a source you trust.
- Use at your own risk.

## Disclaimer

Not affiliated with, endorsed by, or sponsored by Duolingo. Duolingo is a trademark of Duolingo, Inc.

## License

MIT. See [LICENSE](LICENSE).
