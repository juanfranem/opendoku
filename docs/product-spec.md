# Product Specification

Functional specification of Opendoku. This document describes the **full vision**. Each feature is tagged with the release phase in which it is planned:

- **[MVP]** — first public release (`v0.1`).
- **[P2]**, **[P3]** … — later phases, see [roadmap.md](roadmap.md).

Visual rules (colours, typography, components, motion) live in [design-system.md](design-system.md). Technical design lives in [architecture.md](architecture.md).

---

## 1. Vision

A modern, clean, minimal and calm Sudoku that lets people play without distractions, on any device, with no account, no ads and no tracking. Anyone can self-host it with one Docker command and install it on their phone, tablet or desktop as an app.

### 1.1 Principles

1. **Simplicity** — every screen has one clear purpose.
2. **The board is the hero** — it always gets the most space and visual weight.
3. **Consistency** — all components share one visual language, in light and dark.
4. **Accessibility** — numbers, buttons and states are easy to identify; colour is never the only signal.
5. **Adaptability** — layout adapts to available space, not just orientation.
6. **Feedback** — every interaction gets an immediate visual response.
7. **Privacy** — data never leaves the device unless the user exports or shares it.

### 1.2 Target platforms

Any modern browser (latest two versions of Chrome, Edge, Firefox, Safari), with first-class support for:

- Phones (portrait and landscape).
- Tablets (portrait and landscape).
- Desktop (mouse + physical keyboard).

Platform limitations to respect:

| Feature        | Limitation                                                                             |
| -------------- | -------------------------------------------------------------------------------------- |
| Install as app | Requires HTTPS (or `localhost`). iOS installs via _Share → Add to Home Screen_ only.   |
| Vibration      | Not available on iOS/Safari. Hide vibration settings where unsupported.                |
| Share image    | File sharing unsupported on some desktop browsers → fall back to text, then clipboard. |
| Storage        | Browsers may evict data; mitigated by persistent storage + backup (see §15.5).         |

---

## 2. Screens and navigation

| #   | Screen               | Phase                        |
| --- | -------------------- | ---------------------------- |
| 1   | Home                 | MVP                          |
| 2   | Difficulty selection | MVP                          |
| 3   | Game                 | MVP                          |
| 4   | Pause (overlay)      | MVP                          |
| 5   | Results              | MVP                          |
| 6   | Settings             | MVP (reduced), full in P2–P3 |
| 7   | Statistics           | P2                           |
| 8   | Daily challenge      | P2                           |
| 9   | Learn techniques     | P5                           |

Navigation stays shallow: every screen is reachable from Home in at most two steps. The browser/system back button must behave like the in-app back button. Leaving the game screen never loses progress (it is auto-saved).

---

## 3. Home [MVP]

Purpose: start playing quickly and reach everything else.

Vertical, centred layout:

1. Game identity (logo/illustration).
2. Title.
3. Primary button **Play**.
4. **Daily challenge** [P2] (hidden until implemented).
5. **Statistics** [P2] (hidden until implemented).
6. **Learn techniques** [P5].
7. **Settings**.

Behaviour of **Play**:

- If an unfinished game exists → offer **Continue** (shows difficulty and elapsed time) and **New game**.
- Otherwise → open difficulty selection.

**Saved games** [P7]: unfinished games are kept side by side, one per slot (D-021): each level of each variant, today's daily challenge, a daily practice replay, the weekly challenge [P8], a technique drill [P8] and an entered or shared puzzle. Continue resumes the most recently played one. When two or more are saved, a **Saved games** button (with their count) opens a list: each row shows the game's title (level, variant or kind), elapsed time and progress; tapping one resumes it.

Daily challenge [P2]: opens today's challenge and shows whether it has been completed.

**App shortcuts** [P6]: the installed app offers two shortcuts on its icon (long press or right click, where the system supports it): **Play** and **Daily challenge**. Play opens the unfinished game if there is one, otherwise Home; Daily challenge opens its screen. They use the address hash (`#open=play`, `#open=daily`), which is removed once read. Their names are in English, because the web app manifest has a single language.

---

## 4. Difficulty selection [MVP]

One card per level, each with icon, name, short description and selected state. Selecting a card starts a new game immediately.

Personal record [P6]: once a level has been won, its card adds the best time and the number of wins ("Best 4:12 · 7 wins"), from the same records as Statistics (classic and diagonal together). 6 × 6 cards show none, as those games are not recorded (D-020).

| Level              | Description               | Techniques required (upper bound)             |
| ------------------ | ------------------------- | --------------------------------------------- |
| Novice             | Perfect to start          | Naked singles, many givens                    |
| Easy               | Relaxing                  | Naked + hidden singles                        |
| Medium             | A balanced challenge      | + pointing/claiming, naked pairs              |
| Hard               | For experienced players   | + hidden pairs/triples, naked triples, X-Wing |
| Expert             | For the most skilled      | + Swordfish, XY-Wing                          |
| Extreme [P4, done] | Needs chains of reasoning | + XYZ-Wing, simple colouring                  |

**Variant** [P5, done]: above the cards, a choice between **Classic** (default), **Diagonal** (X-Sudoku: the two main diagonals must also hold 1–9 once each), **6 × 6** (for children), **Windoku** [P8] (four extra 3 × 3 windows must also hold 1–9 once each) and **Jigsaw** [P8] (the boxes are irregular shapes). The choice is remembered (setting `variant`) and applies to new games, entered puzzles and their share links.

- Diagonal games show the diagonal cells with a light tint and the header says "Expert · Diagonal". Highlights, notes removal, auto-fill, check notes and hints all treat each diagonal as one more unit (hints can say "only place in this diagonal").
- Diagonal puzzles are graded with the same techniques and levels; they are not pre-generated, so starting one may take a moment on slow devices.
- Share links carry `&variant=diagonal`. Daily challenges and the Learn techniques examples stay classic. Statistics and achievements count classic and diagonal games together.
- **Windoku** (D-022): the windows start at the second and sixth rows and columns. They are tinted like the diagonals, every rule treats each window as one more unit (hints can say "only place in this window"), and screen readers say "in a window". Graded, recorded and shared (`&variant=windoku`) like diagonal games.
- **Jigsaw** (D-023): the nine boxes are irregular shapes of nine cells, always the same layout, drawn with the thick box lines (on the board and the print sheet). Every rule treats them as the boxes; hints call them boxes. Graded, recorded and shared (`&variant=jigsaw`) like diagonal games.
- **6 × 6** (D-020): six rows, columns and boxes of 2 rows × 3 columns, digits 1–6. The board, number pad (six keys), notes (six per cell), keyboard (1–6), selection, print sheet and share links (`&variant=six`, 36 digits) follow the smaller board.
  - Only Novice, Easy and Medium are offered, graded on the same scale: Novice needs naked singles (at least 18 clues), Easy also hidden singles (at least 14), Medium the same techniques with fewer clues (at least 10). Harder techniques hardly ever apply on so small a board.
  - 6 × 6 games are not recorded: they do not count in statistics, streaks, personal bests or achievements, so a child's quick games do not mix with 9 × 9 times. The results screen still shows the time, mistakes and hints.
  - Entered puzzles with 6 × 6 chosen take 36 digits (1–6, 0 or . for empty).

Difficulty is defined by the techniques needed to solve the puzzle without guessing, not only by the number of empty cells. Exact grading rules are in [architecture.md](architecture.md#puzzle-generation).

A card whose level already has a saved game (§3) shows "In progress · 3:21" [P7]. Selecting it asks: **Continue** (resumes that game), **New game** (replaces it, after which it is lost) or **Cancel**. Games of other levels are never touched.

---

## 5. Game screen [MVP]

The most important screen. The board takes the maximum space possible without making controls uncomfortable.

### 5.0 Guided first game [P5, done]

The first game of a new player shows four short tips, one at a time, in a card between the game info and the board (beside the board in landscape), never over the board or the controls:

1. "Tap a cell, then a number to fill it."
2. "Notes: turn on Notes to jot down the numbers a cell could hold."
3. "Stuck? Hint fills a cell for you, and says why."
4. "Undo takes back any move."

- Each tip has **Next** (**Got it** on the last) and **Skip tips**. Tips are announced to screen readers.
- Shown only while the player has no finished game and has not finished or skipped the tips before (stored on the device, not in backups). Existing players never see them after updating.

### 5.1 Header

Back · difficulty name · tools · pause · appearance (theme toggle) · settings.
On narrow screens keep back, difficulty, tools and pause visible; move the rest into the pause menu.

**Tools** [P6]: a menu with the game tools, so using them does not need a pause: **Fill in all notes**, **Check notes**, **Check board** (on-completion validation only) and **Clear colours** (only with colour marks). It does not pause the game or hide the board; each tool closes the menu and acts at once.

### 5.2 Game info

Elapsed time · mistakes (`Mistakes: 1/3`, or just the count if unlimited) · hints remaining · progress bar with percentage of the cells to solve [P3, done].

Each number-pad key shows how many of that digit are still to place [P3, done]; a completed digit shows a check instead. Both count like the pad (§7.1): correct cells only with immediate validation, every filled cell on completion.
The mistake counter updates immediately.

### 5.3 Board

- 9 × 9 grid, nine 3 × 3 boxes, clear separation between boxes.
- Always square (1:1).
- Centered numbers using tabular figures.
- Givens (original numbers) are visually distinct from user entries.
- Notes shown as a 3 × 3 mini-grid inside the cell, or as corner and centre notes (§6.3).

### 5.4 Actions row

Undo · Redo · Notes (toggle) · Hint (with remaining-count badge) · Erase. Each action has icon **and** label.

### 5.5 Number pad

Digits 1–9. Each key shows its state:

| State     | Meaning                                                     |
| --------- | ----------------------------------------------------------- |
| Available | Can be placed                                               |
| Selected  | Matches the selected cell's value                           |
| Completed | All nine instances placed correctly — key is dimmed/checked |
| Disabled  | No editable cell selected                                   |

Optionally show how many of each digit remain [P3].

On narrow phones (below 31 rem wide, where nine keys in a row would be under 44 px wide) the keys go in two centred rows, 1–5 and 6–9 [P6]. The board budget leaves room for the second row.

---

## 6. Board behaviour [MVP]

### 6.1 Cell selection

Tapping/clicking a cell:

1. Marks it selected (strongest highlight).
2. Highlights its row, column and 3 × 3 box.
3. Highlights every cell containing the same number.

Highlight toggles are configurable in P2 (§15.2).

### 6.2 Entering numbers

Inputs: on-screen number pad, physical keyboard, and keyboard shortcuts (see [design-system.md](design-system.md#keyboard)).

Shortcuts help [P5, done]: pressing `?` on the game screen, or _Keyboard shortcuts_ in the pause menu, opens a dialog listing every shortcut (the `C` row only while Cell colours is on). The game pauses while it is open, like any dialog over the board; closing it resumes.

On entering a number:

1. Check the cell is editable (not a given, not a hint).
2. Validate according to the validation mode (§7.1).
3. Update the board.
4. Remove that digit from the notes of its row, column and box (on by default in the MVP; becomes a setting in P2). Undo restores those notes.
5. Update progress and number-pad states.
6. Check for completion (§7.3).

Entering the same number already in the cell clears it.

#### Number first [P5, done]

The **Input order** setting (§11.3) offers _Cell first_ (default, described above) and _Number first_:

- Tapping a pad key picks that digit: the key stays marked as selected (pressed for screen readers). Tapping it again, or picking another digit, changes the pick. The pad is usable even with no cell selected.
- With a digit picked, tapping a cell selects it and enters the digit there as described above (or toggles it as a note in notes mode). Tapping a cell that already holds it clears it. Givens and hint cells are only selected.
- With no digit picked, tapping a cell only selects it.
- The identical-number highlight follows the picked digit, so every place where it already is stands out.
- Erase, hint and the keyboard keep acting on the selected cell (keyboard digits still go into it).
- The pick is cleared when a game starts or restarts; it stays picked when the digit is completed.

### 6.3 Notes

- Toggle notes mode with the Notes action (or `N`).
- In notes mode, digits toggle candidates in the selected cell.
- Placing a value hides the cell's notes; erasing the value restores nothing (notes are cleared).
- Erase on a cell with only notes clears all its notes.
- Multi-cell notes [P5, done]: pressing on a cell and dragging across others (mouse, touch or pen) selects them all; so does `Shift` + arrow keys, one cell at a time.
  - While several cells are selected, any digit (pad or keyboard, in either input order and with or without notes mode) toggles that note in all of them as one undoable move: it is removed from all when every empty cell already has it, otherwise added where it is missing. Cells with a value are skipped.
  - Erase clears all of them as one move (asking first when "confirm before erasing" is on and any has content).
  - Hint and Colour act on the last cell reached. Tapping a cell, a plain arrow key, a hint, a new game or a restart go back to a single cell.
  - Selected cells look and are announced as selected; the row, column and box highlight is off while several are selected. Screen readers hear how many cells are selected.
- Auto-fill notes [P2, done]: _Fill in all notes_ in the Tools menu (§5.1) sets every empty cell's notes to the digits not yet used in its row, column and box. One undoable move.
- Check notes [P5, done]: _Check notes_ in the Tools menu marks, until the next move, two kinds of problems in the notes of empty cells:
  - **Impossible notes**: the digit is already on the board in the cell's row, column or box. Any placed digit counts, right or wrong, so the check never gives away a mistake hidden by "Check numbers: At the end". Shown struck through.
  - **Missing number**: the cell has notes, but not its correct digit. The cell gets the error colour and the underline used for mistakes.
  - A notice sums up what was found ("Your notes look fine.", or how many notes conflict and how many cells are missing their number). It does not use a hint and is not recorded.
  - Screen readers hear the same in the cell description ("impossible notes 3 5", "right number missing from notes").
- **Corner and centre notes** [P8, done] (D-026): the **Notes** setting (§11.3) offers _In a grid_ (default, described above) and _Corner and centre_, the notation advanced players use:
  - **Centre notes** are the grid notes drawn as a short row of digits in the middle of the cell: what the cell can hold. Fill in all notes and the "missing number" check use them.
  - **Corner notes** are a second kind, drawn around the edges (corners first, then edges): where a digit can go in a box, for example. They never count as missing the right number.
  - The Notes action goes off → **Centre** → **Corner** → off; its label says which. `Shift` + digit always toggles a corner note.
  - Both kinds behave like grid notes: one undoable move, several cells at once, cleared by a value or Erase, removed from peers when a digit is placed (with that setting on), and impossible ones struck through by Check notes.
  - Screen readers hear "corner notes 2 3, centre notes 1 4".
  - Switching back to _In a grid_ shows the centre notes in the grid again; corner notes are kept, but hidden and not checked until switched back.

### 6.4 Undo / redo

Every change is recorded in a history: place value, erase value, toggle note, clear notes, hint.

- Undo/redo also update mistakes shown on the board and progress.
- **Mistakes counted are never refunded by undo** (the counter tracks mistakes made, not mistakes present).
- **Hints are not refunded by undo**; undoing a hint removes the value but the hint stays counted.
- History is persisted with the game.
- **Bookmark** [P7] (Tools menu): _Set bookmark_ remembers the current point in the history, so the player can try a guess and come back. One per game: setting it again moves it. _Back to bookmark_ (while one is set and the board is not at it) undoes, or redoes, moves until the board is exactly as it was then, as one action; those moves stay available to redo or undo. Mistakes and hints are not refunded. Making a new move after undoing past the bookmark removes it, since the board can no longer get back there. Saved with the game and in backups. A notice confirms each action.
- **Back to the last correct state** [P7] (Tools menu): undoes moves until no wrong number is left on the board, as one action (redo steps forward again). A notice says how many moves were taken back, or that there was nothing to take back. Like _Check board_, it tells whether the board had wrong numbers, also with "Check numbers: At the end".

### 6.5 Erase

Clears value or notes of the selected cell. Never erases givens or hint cells.
Confirm-before-erase is an option [P2, done] (off by default); it only asks when the cell has a value or notes.

### 6.6 Hints

- Default limit: **3 hints per game** (configurable in P2: 0, 1, 3, 5, unlimited).
- If a cell is selected and empty/wrong → fill it with the correct value.
- If no cell is selected → fill the cell the solver would deduce next (easiest logical step) and select it.
- The cell is marked as a hint (distinct colour + icon) and cannot be edited.
- Related notes are updated.
- Hint use is recorded for statistics.
- Confirm-before-hint is an option [P2, done] (off by default).
- Explanatory hints [P4, done]: after a hint, a notice explains why the digit goes there, checked against the correct digits on the board (wrong entries are ignored):
  - "7 can only go here in this box / row / column" (box first, as people usually scan), or
  - "Only 7 fits here: every other number is already in its row, column or box".
  - When an advanced technique (locked candidates, pairs, triples, X-Wing, Swordfish, XY-Wing) is needed first to rule out other options, the notice names it.
  - For a cell the player selected, the explanation is shown only when one of the two simple reasons applies right now; otherwise the plain "Hint placed" announcement is used.
  - The notice stays 8 seconds and is announced to screen readers.
- Step-by-step hints [P5, done]: with **Hints: Step by step** (§11.3), each press of Hint gives a little more help before the digit is revealed:
  1. **Where to look**: the box, row or column that holds the next deduction is highlighted, with "Look at this box / row / column" (and "First rule out other options with {technique}" when one is needed). Skipped when the next step is not a hidden single, or when the player selected an empty or wrong cell (they already chose where to look).
  2. **Which cell**: the cell is selected, with "Which number can only go here in this box / row / column?" or "Only one number fits in this cell. Which one?" (or "Try this cell" when there is no simple reason).
  3. **The digit**: placed exactly like a direct hint, with its explanation.
  - Only the last step uses a hint, so the hint count, the hint limit and statistics work as before; the earlier steps are available only while a hint remains. Confirm-before-hint asks only before the last step.
  - Steps 1 and 2 are announced like the explanation (notice, 8 seconds). The highlight in step 1 is also named in the text, so colour is not the only signal.
  - Any change to the board, or selecting a different cell during step 2, starts the next hint from the beginning.

### 6.7 Cell colours [P5, done]

Two colour marks (A and B) help follow chains of reasoning, as in the simple colouring technique.

- Off by default: the **Cell colours** setting (§11.3) adds a sixth action, **Colour**, to the actions row. The keyboard shortcut `C` works whenever the setting is on.
- Colour cycles the selected cell: no mark → A → B → no mark. Any cell can be marked, givens included.
- A mark is a tint plus a corner shape (circle for A, square for B), so colour is never the only signal; screen readers hear "colour A" / "colour B" in the cell description.
- Marks are saved with the game (also in backups) but are not moves: they are not in the undo history, do not count as input for sounds, and do not end a step-by-step hint.
- _Clear colours_ in the Tools menu (shown when there is any mark) removes them all.

---

## 7. Rules and game states

### 7.1 Validation modes

| Mode                | Behaviour                                                                                      | Phase |
| ------------------- | ---------------------------------------------------------------------------------------------- | ----- |
| Immediate (default) | A value that differs from the solution is shown as an error at once and counts as a mistake.   | MVP   |
| On completion       | No feedback while playing; the player can request a check, and the board is checked when full. | P2 ☑  |

Because every puzzle has a unique solution, "wrong" means "differs from the solution", even if it doesn't yet conflict with another number.

On completion (see decision D-013):

- Wrong digits are neither shown nor counted, so the mistake counter is hidden and the mistake limit never applies; such games record 0 mistakes.
- The number pad marks a digit complete when nine are placed, right or wrong, so it does not give mistakes away.
- _Check board_ (Tools menu) and filling the last empty cell both show how many numbers are wrong and mark them until the next move.
- The game is won when every cell is correct.

### 7.2 Mistake limit

Options: **Unlimited**, **3** (default), **5**, **No mistakes allowed** (the first mistake ends the game).
When the limit is reached: game-over dialog → _Restart_ (same puzzle) or _Quit_. The result is recorded as lost.

### 7.3 Completion

When every cell is correct:

1. Success animation.
2. Stop the timer.
3. Record duration, mistakes, hints, difficulty, date.
4. Persist the result.
5. Show the results screen.

### 7.4 Timer

- Runs only while the game is visible and not paused.
- Pauses automatically when the tab/app goes to background and resumes on return (the pause overlay is shown so the board is not visible while time is stopped).
- Hide the timer [P5, done]: with **Show the timer** off (§11.3), the time (and the "Time to beat" of a challenge) is not shown while playing. It is still measured and recorded, and the results screen and statistics show it as usual.

---

## 8. Pause [MVP]

Overlay with dimmed background; the board digits are hidden so pausing cannot be used to think for free. Actions: **Resume**, **Share puzzle** [P4], **Print puzzle** [P5], **Keyboard shortcuts** [P5, hidden on touch-only devices], **Settings** [P2] (back returns to the paused game), **Restart** (with confirmation), **Quit game** (with confirmation). Restart and Quit use the danger button style. Timer stops while paused. Quitting deletes the game and is not recorded in statistics.

The game tools (fill in notes, check notes, check board, clear colours) moved from this menu to the Tools menu in the header (§5.1) [P6].

---

## 9. Results [MVP]

Shows: success message · time · difficulty · mistakes · hints used · personal best badge when applicable.
Actions: **New game** · **Home** · **Share** · **Watch replay** [P8].

### 9.1 Share [MVP]

- Text, e.g. `Opendoku · Expert · 12:34 · 0 mistakes · 1 hint`.
- Daily challenge [P8]: the text carries the challenge number instead of the level, the same for every player (the first challenge, 29 November 2026, is #1), and ✅ or ❌, e.g. `Opendoku · Daily #123 · ✅ 8:12 · 0 mistakes · 0 hints`. The weekly challenge does the same with its week number: `Opendoku · Weekly #3 · ✅ 24:10 · …`.
- Image: a result card (logo, difficulty, time, mistakes, hints, optional abstract board pattern without digits) rendered on the device.
- Order of attempts: share image + text → share text → copy text to clipboard (with a toast).
- No personal data, no URLs to the instance unless the user adds them.

### 9.2 Solve replay [P8]

**Watch replay** plays the finished game in fast motion in a dialog: from the givens, the board after each move kept in the history (moves taken back are left out), about eight seconds in all, with "Move 12 of 48" below and **Play again** / **Close**. Colour marks are not shown. Only offered on the results screen, right after the game: finished games keep their record, not their moves.

---

## 10. Layout

### 10.1 Portrait (phones)

Order: header → game info → board → actions → number pad. Board width = available width (minus margins), kept square. Actions and pad must fit without scrolling on supported devices; reduce spacing before reducing number size.

### 10.2 Landscape

Two columns:

- **Left:** compact header + board (square, not full width).
- **Right:** time, mistakes, actions, number pad (3 × 3 grid).

### 10.3 Responsive rules

The layout depends on available size and aspect ratio, not only on orientation.

| Situation                  | Layout                                      |
| -------------------------- | ------------------------------------------- |
| Compact phone              | Portrait stack                              |
| Large phone                | Portrait stack                              |
| Phone landscape            | Two columns                                 |
| Tablet portrait            | Portrait stack, board centred with max size |
| Tablet landscape / desktop | Two wide columns                            |

Never distort the board; keep touch targets ≥ 44 px (48 px preferred); never push controls off-screen; never use tiny text.

---

## 11. Settings

Each option has a label and a short description. Changes apply immediately.

### 11.1 MVP settings

| Section    | Option                        | Values                                                                           |
| ---------- | ----------------------------- | -------------------------------------------------------------------------------- |
| Appearance | Theme                         | Light · Dark · System (default)                                                  |
| Language   | Language                      | System (default) · English · Español · Français · Português · Italiano · Deutsch |
| Game       | Mistake limit                 | Unlimited · 3 · 5 · None allowed                                                 |
| Data       | Export backup                 | Downloads a JSON file                                                            |
| Data       | Import backup                 | Loads a JSON file (with confirmation)                                            |
| Data       | Delete saved game / all data  | With confirmation                                                                |
| About      | Version, licence, source link | —                                                                                |

### 11.2 Appearance [P2–P3]

- **Accent colour** (Violet · Blue · Green · Pink) [P2, done]. Applies immediately.
- **Board size** (Small · Normal · Large) [P2, done]. Small uses less of the available space; Large raises the maximum board size. On phones in portrait the board already fills the width, so Large is mostly noticeable on tablets and desktops.
- **Board style** (Classic · Soft) [P3, done]. Classic draws lines; Soft shows rounded cells with small gaps. Applies immediately.

### 11.3 Game [P2]

Done:

- **Mistake limit** (Unlimited · 5 · 3 · None allowed) and **hints per game** (Unlimited · 5 · 3 · 1 · None). Default 3 and 3.
- **Highlight row, column and box** and **highlight identical numbers** (both on by default). Apply immediately, also to the game in progress.
- **Remove notes automatically** (on by default).
- **Check numbers**: Immediately (default) · At the end (§7.1). It also covers the planned "show mistakes" option, which would have meant the same thing.
- **Confirm before erasing** and **confirm before using a hint** (both off by default). Apply immediately.
- **Input order**: Cell first (default) · Number first (§6.2) [P5, done]. Applies immediately, also to the game in progress.
- **Notes**: In a grid (default) · Corner and centre (§6.3) [P8, done]. Applies immediately, also to the game in progress.
- **Hints**: Show the number (default) · Step by step (§6.6) [P5, done]. Applies immediately, also to the game in progress.
- **Cell colours** (off by default): shows the Colour action (§6.7) [P5, done]. Applies immediately; turning it off hides the action but keeps the marks.
- **Show the timer** (on by default): off hides the time while playing (§7.4) [P5, done]. Applies immediately, also to the game in progress.
- **Keep the screen on** (on by default) [P6]: while a game is being played (not paused, page visible) the screen does not dim or lock on its own (Screen Wake Lock API). Hidden where the browser does not support it. Applies immediately.

Rules (validation, mistake limit, hint limit, auto-remove notes) are fixed when a game starts; changing them affects new games only.

### 11.4 Sound and vibration [P3, done]

Master sound (off by default) · sound on input · error sound · success sound (shown while sound is on, each on by default) · vibrate on tap (off) · vibrate on error (on). Vibration options are hidden when unsupported (iOS). Apply immediately.

- "Input" is any move that changes the board (numbers, notes, erase, undo/redo); "error" is a counted mistake; "success" is solving the puzzle. Vibrate on tap also covers solving.
- Sounds are short synthesised tones; no audio files (decision D-011).

### 11.5 Accessibility [P3, done]

- **Number size** (Normal · Large): board values, notes and number-pad digits.
- **High contrast**: darker secondary text and borders, stronger state colours.
- **Reduce motion**: turns off animations and transitions, in addition to the system setting, which is always respected.
- **Larger buttons**: minimum touch target 56 px instead of 48 px.
- Error icons are always on (not a setting).

All off/normal by default; they apply immediately.

### 11.6 Data [MVP + P2]

Export/import backup (MVP) · reset statistics (P2) · delete saved games (MVP) · restore default settings (P2). Destructive actions always require confirmation.

---

## 12. Statistics [P2]

Indicators, filterable by difficulty (All · each level): games played · games won · win rate · total time · average time · best time · current win streak · best win streak · hints used · mistakes made.

Charts [P3, done], following the same difficulty filter:

- **Solve time, latest wins**: one bar per won game (up to the last 20), oldest first. Shown when there is at least one win.
- **Games per week**: finished games in each of the last 8 weeks (Monday to Sunday, device time), including empty weeks.
- Hovering or touching a bar shows its date and value. Screen readers get the same data as a table.

**Where you get stuck** [P8]: below the charts, the techniques behind the hints used, most hinted first ("X-Wing · 4 hints"), following the difficulty filter. Each hint counts for the hardest technique needed before it, else for the single that places its digit; hints with no simple reason count for none. Tapping a technique opens its lesson in Learn techniques (§13.2), scrolled to and open. Shown when at least one counted hint was used; games finished before v0.30 count none.

- Every finished game counts (won or lost; random, daily, practice and drills). Abandoned games do not.
- Average and best time consider won games only. Total time includes lost games.
- A win streak is a run of consecutive won games in the order they finished; a loss resets it.
- Game results are recorded from the MVP onwards, so statistics include games played before the screen shipped.

### 12.1 Achievements [P4, done]

Shown at the end of the Statistics screen ("N of 14"), for all games whatever the difficulty filter. Locked ones show their progress ("41 of 50") when it is a count. The results screen lists the achievements a game just unlocked.

| Achievement   | Requirement                                              |
| ------------- | -------------------------------------------------------- |
| First win     | Win a game                                               |
| Regular       | Win 10 games                                             |
| Dedicated     | Win 50 games                                             |
| Centurion     | Win 100 games                                            |
| On a roll     | Win 5 games in a row                                     |
| Flawless      | Win a game with no mistakes and no hints                 |
| Pure logic    | Win a Hard or harder game with no mistakes and no hints  |
| Quick thinker | Win a Medium or harder game in under 10 minutes          |
| Master        | Win an Expert game                                       |
| Legend        | Win an Extreme game                                      |
| All-rounder   | Win a game at every difficulty from Novice to Expert     |
| Daily player  | Complete a daily challenge                               |
| Weekly habit  | Complete the daily challenge 7 days in a row (best run)  |
| Monthly habit | Complete the daily challenge 30 days in a row (best run) |
| Puzzle hunter | Win a puzzle you entered or opened from a link           |

- Achievements are computed from the finished-game records (decision D-015), so they include earlier games, travel with backups, and reset with "Reset statistics".
- Practice replays of past daily challenges count as wins but not for the daily achievements.
- All-rounder stops at Expert so that adding the Extreme level did not take it away from players who already had it.
- With "Check numbers: At the end" mistakes are not counted (D-013), so such wins count as mistake-free.

---

## 13. Daily challenge [P2]

- One puzzle per calendar day (device local date), identical for every player of the same generator version (seed `daily:YYYY-MM-DD`).
- Difficulty by weekday: Mon/Tue Easy · Wed/Thu Medium · Fri/Sat Hard · Sun Expert.
- Shows today's status (not started · in progress · completed with time). A day counts as completed only when won; after a loss it can be tried again.
- Once completed, today's challenge cannot be replayed ("Come back tomorrow").
- Today's challenge has its own saved game (§3), so starting it never touches other games; it asks for confirmation only when an unfinished challenge of an earlier day would be replaced.
- Calendar history (month view, navigable back in time) marks completed days; current and best participation streaks (consecutive completed days). The current streak is kept until a full day is missed.
- Home shows a "Done today" badge on the Daily challenge button.
- Replaying past days for practice [P3, done]: any day before today in the calendar can be tapped to play that day's puzzle again, after a confirmation (which also warns when an unfinished practice game of another day would be lost). Practice games count in statistics like any finished game, but never count for streaks, the calendar or "Done today". Tapping the day of an unfinished practice game resumes it.
- **Weekly challenge** [P8] (D-025): below today's puzzle, a card "Weekly challenge #N" shows this week's puzzle (Monday to Sunday, device calendar): always Hard, in a variant that rotates each week (Diagonal, Windoku, Classic), the same for every player. It shows the variant, level and status like today's puzzle, with **Play this week's puzzle** / **Continue**, and "Come back next week" once won. It has its own saved game; starting it asks for confirmation only when an unfinished challenge of an earlier week would be replaced. It counts in statistics like any game, but not for daily streaks, the calendar or achievements. Past weeks cannot be replayed.

### 13.1 Entering and sharing puzzles [P4, done]

- **Enter a puzzle** (difficulty screen): paste 81 digits row by row, with `0` or `.` for empty cells; spaces and line breaks are ignored, and a share link is accepted too (keeping its time to beat, if any).
- The puzzle must have at least one empty cell, no repeated number in a row, column or box, and **exactly one solution**; otherwise a clear message says which rule fails.
- Its difficulty is graded like generated puzzles (hardest technique needed); puzzles beyond the implemented techniques count as Extreme. It is played and recorded like any game, with source "custom".
- **Print puzzle** (pause menu) [P5, done] opens the browser's print dialog with a clean sheet: the title (difficulty, and variant if any) and the board with the givens only, no values, notes or colours of the game in progress. Diagonal cells of a diagonal puzzle and window cells of a Windoku puzzle are shaded. The sheet is always black on white, whatever the theme. The browser's own Print command on the game screen prints the same sheet. Hidden where the browser has no print dialog.
- **Share puzzle** (pause menu) shares a link `…/#puzzle=<81 digits>` (0 = empty) with the system share sheet, or copies it.
- Opening a link asks "Play a shared puzzle?" with its difficulty (and warns when an unfinished entered or shared puzzle would be lost). The link part is removed from the address afterwards; invalid links show a message.
- **Beat my time** [P5, done]: after winning any game, the results screen offers **Challenge a friend**, which shares the puzzle link with the winning time added (`…/#puzzle=<81 digits>&time=<seconds>`) and the text "Can you beat my time of 12:34?".
  - Opening such a link shows "Time to beat: 12:34" in the dialog and, while playing, next to the timer.
  - The results screen then says by how much the time was beaten, or how far off it was. A lost game says nothing about it.
  - The time to beat stays with the game (restart keeps it) and its record. It is not checked in any way: there are no leaderboards (D-018).
  - A malformed or out-of-range time is ignored; the puzzle still opens.

### 13.2 Learn techniques [P5, done]

A screen, opened from Home, that explains every solving technique the app uses, with a worked example.

- Techniques are listed from easiest to hardest, grouped by the first level that needs them (Novice … Extreme), each with its name and a two-sentence explanation: what to look for, and what it lets you do.
- Opening a technique shows an example: a real position, generated on the device, where that technique is the easiest next step. The example uses a fixed seed per technique (`learn:<technique>:<n>`), so every player sees the same example on the same generator version, and nothing is bundled or downloaded.
- The example board shows every remaining candidate as notes and marks:
  - the cells that make the deduction (dashed outline, as in step-by-step hints);
  - for simple colouring, the two colours of the chain (colour marks A and B, §6.7);
  - the result: the digit to place (selected cell, digit highlighted in its notes) or the candidates it removes (struck through, as in _Check notes_).
- Screen readers get the same through the cell descriptions plus a sentence that names the result ("Removes 4 from 3 cells." or "Place 7 here.").
- The board is read only. Examples load lazily, one at a time, in the puzzle worker, so the screen opens at once.
- **Practise with a puzzle** [P8] (D-024), under each example, starts a drill: a whole puzzle at the technique's level whose solving path needs that technique, picked at random from ten fixed seeds per technique (`drill:<technique>:<n>`), never the drill just played. The header says "Hard · X-Wing". Drills have their own saved game (§3); starting one while another is unfinished asks first (Continue · New drill · Cancel). They are played and recorded like random games.

---

## 14. Feedback and animation

| Action          | Animation                                    | Duration   |
| --------------- | -------------------------------------------- | ---------- |
| Select cell     | Background change                            | 100–150 ms |
| Enter number    | Fade + slight scale                          | 100–150 ms |
| Mistake         | Short horizontal shake + error colour + icon | 150–250 ms |
| Digit completed | Highlight pulse on its cells                 | 180–250 ms |
| Toggle notes    | State transition                             | 180–250 ms |
| Hint            | Temporary highlight                          | 180–250 ms |
| Game complete   | Success animation                            | ≤ 1 s      |
| Open dialog     | Fade + scale                                 | 200–250 ms |

All motion is disabled or reduced when `prefers-reduced-motion` is set.

---

## 15. Persistence

### 15.1 What is saved

- **Saved games** (one per slot, §3): puzzle, solution, current values, notes, hint cells, colour marks, history (undo/redo stacks), elapsed time, mistakes, hints used, difficulty, seed, generator version, validation mode at start, bookmark.
- **Settings.**
- **Game records:** one per finished game (won or lost).
- **Pre-generated puzzles** (up to 3 per difficulty, cache only — not exported).

### 15.2 When

Auto-save after every move and when the app goes to background. Reopening the app restores the exact state.

### 15.3 Durability

Request persistent storage after the first move of the first game. If the browser denies it, show a one-time, dismissible tip suggesting installing the app or exporting a backup.

### 15.4 Backup

Export/import as described in [architecture.md](architecture.md#backup-format). Importing replaces all data after confirmation; invalid or newer-version files are rejected with a clear message.

Backup reminder [P5, done]: a discreet card at the bottom of Home ("Your games are saved only on this device, and there is no recent backup…") with **Export backup** and **Not now**.

- Shown only when there is at least one finished game, 30 days after the latest of: the first finished game, the last backup exported or imported on this device, the last "Not now".
- Export backup works like the one in Settings; any export or import resets the 30 days.
- The dates are stored on the device only (not in backups). The card is not announced when it appears; it is read in page order.

---

## 16. Accessibility

- WCAG 2.2 AA contrast for text and essential UI in both themes.
- Touch targets ≥ 44 × 44 px (48 preferred).
- Screen reader support (VoiceOver, TalkBack, NVDA): the board is an ARIA grid; each cell announces row, column, value, and state (given, hint, error, notes).
- Every icon button has an accessible name.
- State changes (mistake, completion) are announced via a live region.
- Colour is never the only indicator: errors also show an icon and animation; hints show an icon.
- Respects system font size (sizes in `rem`) and `prefers-reduced-motion`, `prefers-color-scheme`, `prefers-contrast`.
- Full keyboard play (see [design-system.md](design-system.md#keyboard)).

---

## 17. Acceptance criteria (MVP)

- [ ] Light and dark themes, plus following the system.
- [ ] English and Spanish UI, following the device language.
- [ ] Home, difficulty selection, game, pause, results, settings (MVP set).
- [ ] Puzzle generation with a unique solution and technique-based grading for 5 levels.
- [ ] Selection highlights (row, column, box, identical numbers).
- [ ] Notes, undo/redo, hints, erase, mistake counter and limit, timer.
- [ ] Number pad states.
- [ ] Keyboard and screen-reader play.
- [ ] Portrait, landscape, tablet and desktop layouts.
- [ ] Auto-save and exact restore; persistent storage request.
- [ ] Backup export and import.
- [ ] Share result as text and image with fallbacks.
- [ ] Installable PWA, works fully offline after first load, update prompt.
- [ ] Multi-arch Docker image published to GHCR on version tags.
- [ ] Animations and feedback, reduced-motion respected.
