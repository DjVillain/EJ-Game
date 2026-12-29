# Eva Jane's Little Planet

A storybook game: run, jump and swim around a tiny round planet, collect 50 coins and make friends with 8 horses.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Run | WASD / arrow keys | drag anywhere on the screen |
| Tiptoe | hold Shift | drag gently |
| Jump | Space | Jump button |
| Ride / hop off | E or Enter | Ride button |
| Pause | P or Esc | ⏸ button |

Coins with wings need a jump. Rare ⚡ dash boosts come back 20 seconds after you grab them. A stopwatch times each run and your best is kept. Progress is saved in your browser.

## Run it locally

No build step. Open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
```

## Publish with GitHub Pages

1. Repository **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Pick the `claude/focused-mccarthy-0icpv4` branch and the `/ (root)` folder, then **Save**.

Pages on a private repository needs a paid GitHub plan; on a free plan the repository has to be public.

## Code

- `js/world.js` – planet terrain, scenery, coins and horses
- `js/art.js` – all the artwork, drawn with canvas
- `js/audio.js` – synthesised music and sounds
- `js/game.js` – rendering, controls and game rules
