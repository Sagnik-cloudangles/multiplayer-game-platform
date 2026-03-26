# Japanese Classical Poker UI — Mini Style Guide

## Visual principles

- **Quiet luxury**: prioritize legibility; keep motifs subtle and avoid busy layering.
- **Asymmetry with balance**: use negative space; let patterns “breathe”.
- **Material honesty**: washi/paper grain, lacquer-like chips, indigo textiles.

## Color

Use these tokens from [`styles.css`](styles.css:1).

- Background: `--bg-0`, `--bg-1`
- Indigo textile: `--indigo-0 … --indigo-2`
- Sumi ink: `--sumi`
- Washi paper: `--paper`, `--paper-2`
- Gold accents: `--gold`, `--gold-2`

Contrast:

- Text must remain readable over indigo backgrounds; prefer `--text` and reserve gold for emphasis.

## Typography

- Display / headings: `Noto Serif JP` (uppercase, wider tracking) — see [`:root`](styles.css:1)
- UI text: `Inter` for clarity at small sizes.

## Iconography

- Keep icons simple silhouettes (single color, no gradients). Example: [`icon-sound.svg`](assets/svg/icon-sound.svg)

## Motion

- Use *short, deliberate* transitions.
- Dealing: one smooth ease-out; avoid bouncy overshoot.
- Provide **Reduce Motion** toggle (implemented by [`body.rm`](styles.css:431)).

## Sound

- Soft paper/card noise for deals.
- Minimal shamisen-like plucks for UI confirmation.
- Low taiko-like cue for fold/denial.
- Always user-controlled; default off until enabled (see [`createSound()`](src/sound.js:8)).

