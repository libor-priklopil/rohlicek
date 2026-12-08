# Contributing to rohlicek

Issues and pull requests are welcome, including ideas for kinds of shoppers the app doesn't serve well yet. Run both test commands first and keep changes small. Please don't include real order data, tokens or your `.env` in anything you post.

For how the app behaves, see [How it works](docs/how-it-works.md).

The front page exists in English ([README.md](README.md)) and Czech ([README.cs.md](README.cs.md)). If you change one, change the other too.

## Tests

From the `server` folder:

```bash
npm test
```

```bash
node --test ../public/*.test.js
```

These cover the logic, using stand-ins for Rohlik and Keep. They don't check styling or call the real services.

## Project layout

| Path | Contents |
|---|---|
| `public/` | The web page: plain HTML, CSS and JavaScript, no build step |
| `public/basketLogic.js` | Screen logic that can be tested without a browser |
| `public/savedBasket.js` | Saving and restoring the list in the browser |
| `public/feedback.js` | The address of the feedback forms |
| `server/src/index.js` | Web server and routes |
| `server/src/basket.js` | Builds the proposed list |
| `server/src/usedUp.js` | Matches requests to products |
| `server/src/predict.js` | Decides which products are due |
| `server/src/savings.js` | Compares prices for swaps |
| `server/src/cart.js` | Syncs the selection with the Rohlik basket |
| `server/src/mcpClient.js` | The connection to Rohlik |
| `server/src/keepImporter.js`, `server/keep/` | Google Keep reading and clearing |
| `server/.env.example` | Template for your settings |
| `docs/` | The "How it works" page and the screenshots |
| `CHANGELOG.md` | What changed in each version |
| `SECURITY.md`, `LICENSE` | How to report a vulnerability; the MIT license |
| `.github/` | Automatic tests and dependency updates |
| `PRD.md` | The original v1 plan (August 2026), kept for history |

## What is never committed

`server/.env` (secrets), `server/data/` (your requests and the Keep items already read) and `server/node_modules/` are ignored by Git.
