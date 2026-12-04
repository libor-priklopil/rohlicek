# rohlicek

**Your Rohlik shopping, just faster.**

**Version 1.1** · [What's new](CHANGELOG.md) · [How to update](#how-to-update)

[![CI](https://github.com/libor-priklopil/rohlicek/actions/workflows/ci.yml/badge.svg)](https://github.com/libor-priklopil/rohlicek/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

> ## 🧡 Unofficial fan project
>
> rohlicek is made by a Rohlik customer for Rohlik customers. It is **not made, endorsed or supported by Rohlik** or Google. "Rohlik" and its logo belong to their owners. The name is a nod to *rohlíček*, Czech for "little roll".

Weekly grocery shopping is mostly repeat work: finding the same thirty things among thousands of products, one search at a time. **rohlicek does that part for you.** It reads your past [Rohlik.cz](https://www.rohlik.cz) orders, proposes this week's list, lets you adjust it in a few taps, and puts it in your Rohlik basket. You check out on Rohlik as usual, and **the app never places an order.**

## Why

- **It saves time.** You review one ready-made list instead of searching and scrolling for every item. A weekly shop used to take the author's two-person household about an hour, nearly all of it re-finding the same products. With rohlicek it takes about **20 minutes**. That's one household's real before-and-after; yours will depend on how repetitive your shop is.
- **It's personal.** The list comes from *your* orders of the last 3 months: your brands, your usual quantities, how often you buy each thing and when you last did. Nothing generic.
- **You can just say it.** Notice you're out of oat milk? Tell your phone or your kitchen speaker. It's waiting for you, already matched to real products, when you sit down to shop.

<p align="center">
  <img src="docs/screenshots/phone-list.png" width="19%" alt="The proposed list on a phone: tabs, a request you made by voice, a substitute for a missing item" />
  <img src="docs/screenshots/phone-basket.png" width="19%" alt="Ready-to-reorder items with a cheaper swap, and the button showing 11 items in the basket" />
  <img src="docs/screenshots/phone-due.png" width="19%" alt="Probably due: products offered but not ticked, with how often and when you last bought them" />
  <img src="docs/screenshots/phone-cs.png" width="19%" alt="The same list in Czech" />
  <img src="docs/screenshots/desktop.png" width="19%" alt="The same list on a wide screen, as picture cards" />
</p>

<sub>Screenshots use made-up products and prices, not a real order history.</sub>

## Who it's for

rohlicek rests on one assumption: **most households buy broadly the same things week after week**, swap in something else when a favourite is out of stock, and now and then like to treat themselves. The sections of the list map onto exactly that: your usual shop and what's probably due, substitutes for what's missing, things you've just run out of, and a few treats.

**A good fit** if your shop is fairly steady, you reorder the same staples, and you'd rather say "we're out of oat milk" than search for it.

**Not a good fit** if you **frequently change what you buy**: a new recipe plan every week, a different brand each time, rarely the same basket twice. A product is only suggested once you've bought it at least 3 times in 3 months, so with a constantly changing basket the list will be short. The same goes for a new Rohlik account with little order history: there isn't enough to learn from yet.

**Other audiences?** Ideas for who else this could work for, and what it would need to do for them, are very welcome: [open an issue](https://github.com/libor-priklopil/rohlicek/issues).

## Shop by voice

This is the part that makes the shop feel effortless.

> **You:** "Hey Google, add oat milk to my shopping list."
> *(any time, on any device with Google Assistant: a Home or Nest speaker, an Android phone, a watch, the car)*
>
> **rohlicek**, when you sit down to shop: **Used up** shows "oat milk" with up to three real Rohlik products already matched and the best one selected. Your usual brands come first, marked *you buy this often*; unfamiliar ones are marked *new to you*. You swap or skip with one tap, then press **Add to Rohlik basket**.
>
> After the add, the app **deletes those items from your shopping list**, so the list is empty again and never grows forever.

A few details:

- **It collects while you live.** Say things whenever you notice them. Items wait on the list until you shop, so nothing is forgotten.
- **Typing works too.** The **Used up** box does the same thing if you'd rather type.
- **Unclear items wait.** If something can't be matched yet, it sits as a small chip ("Not matched yet") until you refresh or remove it, and **Undo** brings back anything you remove by mistake.
- **Czech is safest.** Rohlik's catalogue is Czech. English words usually work as well, because the app learns the Czech wording from Rohlik's own search results, but Czech is the most reliable.

It uses your Google shopping list (Google Keep) and a throwaway Google account; the [setup is below](#shop-by-voice-with-google-assistant-and-keep). Without it, everything else works and you type requests instead.

## How your list is personalised

Everything starts from the same place: **your delivered Rohlik orders from the last 3 months**, plus today's stock and prices. Orders on the same day count as one shopping trip.

### Which products are due

For every product you bought **at least 3 times** in those 3 months, rohlicek works out:

- **your usual gap**, counted in shopping trips (the median: every order, every 2nd order, every 3rd and so on);
- **when you last bought it**;
- whether it is **due on this trip or the next one**. One trip early is the leeway.

Something you haven't bought for more than twice its usual gap is dropped: you have probably stopped buying it.

Each row says why it is there, for example *every 2nd order · last bought 2 weeks ago*. The label never claims more often than you really bought the thing.

### Ready to reorder (the usual shop)
*Selected by default.*

- **What's in it:** due products you bought in **at least half** of your trips.
- **How much:** your **typical quantity** for each (the median per trip), so milk shows 4 if you usually take 4.
- **Cheaper swaps:** if a *genuinely similar* product is on sale and really cheaper, it's offered under the item as a one-tap **Swap**. "Similar" is strict: the same kind of product (same Rohlik category, and sharing a real word in the name), so a baby-food purée is never swapped for a ready meal. The saving is worked out at today's prices: crowns saved per pack when the pack size is the same, otherwise percent cheaper per kg, litre, piece, metre or wash. If a fair comparison isn't possible, nothing is offered. At most two swaps per item.

### Probably due
*Not selected: you add what you need.*

- **What's in it:** products that are due but that you buy less regularly (in fewer than half of your trips).
- **At most 10**, those you bought most often first, then the closest to their due time. Anything not available today is skipped.

**How good is this?** The rule was replayed on one household's past orders (46 weekly shops of about 55 products). On average about two thirds of the pre-ticked products were really bought (21 of 31), and a bit under half of the offered ones (4.5 of 10). That is one household; yours will differ.

### Missing today
*Not selected by default.*

- **What's in it:** items from **Ready to reorder** that Rohlik **can't deliver today** (out of stock, or only on pre-order).
- **What you get:** up to **two in-stock substitutes** of the same kind, closest in price, so you can pick one with a tap instead of hunting. If there is none, it says so.

### Used up (voice and typing)
*Selected by default: you asked for these.*

- **What's in it:** the things you said or typed, each matched to **up to three in-stock products**.
- **How they're ranked:** Rohlik's own search relevance, nudged by *you*: products you bought at least 3 times in 3 months move up (*you buy this often*), things you've marked as favourites on Rohlik get a smaller boost, and unfamiliar products are labelled *new to you*. Look-alike traps are pushed down (searching "milk" shouldn't return four products from a brand called Milko).

### Treat yourself
*Not selected by default.*

- **What's in it:** discounted products you **haven't bought in the last 3 months**, from four categories: bakery, dairy, sweets and wine. Only items **at least 15% off** and in stock today, up to four per category, deepest discount first.
- **Why:** it's a nudge towards something new and worth trying, without browsing Rohlik's whole discount feed.

Then you press **Add to Rohlik basket**, tap **Take me to Rohlik**, pick a delivery slot and pay on rohlik.cz.

## Runs on your own computer

It runs on your own computer. Nothing is hosted anywhere, and the page is reachable only from that computer and your home network. It talks to Rohlik's MCP service with your own login. The optional Google Keep link relies on an unofficial library that Google can break at any time.

## Good to know

- **Czech and English.** A **CS | EN** switch at the top changes the whole page at once, including notes already on screen. It starts in your browser's language (Czech or Slovak browsers get Czech, everything else English) and remembers your choice. Product names and descriptions come from Rohlik and are always Czech.
- **Basket vs. list.** The *basket* is what is in Rohlik. The *list* is what this app proposes.
- **Opening the page fetches a list straight away**, with placeholder rows while it loads. The list and your choices are saved in that browser for 30 minutes after your last change, so a reload shows them again without waiting. After that, or when you press Refresh, a new list is fetched and replaces your choices.
- **Decisions first, tabs on top.** Sections that need a decision come before settled ones. Once a list exists, tabs with item counts stay at the top of the screen and jump to each section.
- **One control per item.** − and + set the quantity. − at 1 skips the item, which stays in place, shaded, with an Add button that restores your usual quantity. On phones each item is a compact row. Wider screens show picture cards for the long lists and side-by-side cards for "Used up" and "Missing today".
- **Honest swaps.** A cheaper swap is compared with your usual item at today's prices: crowns saved per pack when the pack size is the same, otherwise percent cheaper per kg, litre, piece, metre or wash. Swaps that can't be compared aren't offered. A swap must also be the same kind of product: it has to share a real word with your usual item's name and sit in the same smallest Rohlik category.
- **Safe to click twice.** The main button reads the Rohlik basket first, tops products up to your selection, and removes only what it added itself, so nothing doubles. It then reads the basket again and lists anything that didn't make it in.
- **Coming back after Rohlik.** When you return to the page, it compares the real basket with what it sent. If a few items were taken out, it names them and offers to put them back. If more than half are gone (usually because you ordered), the button becomes "Get a new list" and nothing is re-added silently. The server applies the same rule before writing.

### What the app changes on your behalf

| Where | What | When |
|---|---|---|
| Your Rohlik basket | Adds products, changes quantities, removes items it added | Only when you press the main button |
| Your Google Keep list | Deletes items that went into the basket | Only after a successful add, and only if you set up Keep |
| Your computer | Saves the request inbox in `server/data/` | When you type or voice a request |

It never places or pays for an order.

## How it works

```mermaid
flowchart LR
  B["Browser or phone<br/>(plain HTML/JS page)"] -->|"HTTP, home network only"| S["Local Node server<br/>(Express)"]
  S -->|"MCP via mcp-remote,<br/>your Rohlik login"| R[("Rohlik.cz")]
  S -.->|"optional: Python helper"| K[("Google Keep")]
```

The page is plain HTML, CSS and JavaScript with no build step. The server is a small Node program that talks to Rohlik through Rohlik's MCP service (`https://mcp.rohlik.cz/mcp`), using the `mcp-remote` package to handle the sign-in. Your Rohlik login is stored by `mcp-remote` in a `.mcp-auth` folder in your home directory, not in this project.

## Install on your own computer

**You need**

- [Node.js](https://nodejs.org) **24 or newer** (check with `node -v`)
- [Git](https://git-scm.com), to download the code
- A Rohlik.cz account with some order history (the list is built from it)
- Optional, for Google Keep only: Python 3.12 and a spare Google account (see below)

Written and tested on Windows 11. It should also run on macOS and Linux with the same Node version, but that hasn't been tried.

**1. Get the code.**

```bash
git clone https://github.com/libor-priklopil/rohlicek.git
cd rohlicek/server
```

**2. Install the libraries.**

```bash
npm install
```

**3. Create your settings file.** Copy the example. Every value in it is optional, so you can leave it as it is.

```bash
cp .env.example .env
```

**4. Start the app.**

```bash
npm start
```

The terminal prints the addresses it is listening on. Open <http://127.0.0.1:4173> in your browser.

**5. Sign in to Rohlik (first time only).** When the page first asks for a list, a browser window opens so you can authorise the app with your Rohlik account. After that, it's remembered. If nothing seems to happen, wait up to a minute: the first connection is slow.

To stop the app, press Ctrl+C in the terminal. It does not start by itself; run `npm start` again when you want it.

### Settings (`server/.env`)

| Name | Meaning | Default |
|---|---|---|
| `PORT` | Port the page is served on | `4173` |
| `PEXELS_API_KEY` | Free key from [Pexels](https://www.pexels.com/api/) for the picture on the welcome screen | none (a plain placeholder) |
| `KEEP_EMAIL`, `KEEP_MASTER_TOKEN`, `KEEP_LIST_TITLE` | The voice/Keep link, filled in by the setup script | none (Keep switched off) |
| `KEEP_PYTHON` | Full path to `python.exe`, if the app says Python was not found | `python` |

`.env` holds secrets and is never committed to Git.

### Opening it on your phone

Your computer and phone must be on the same Wi-Fi. At startup the terminal prints a second address such as `http://192.168.1.25:4173`; type that into the phone's browser.

- Type **`http://`**, not `https://`. The app doesn't serve a secure connection, and a phone browser that once remembered `https` for that address shows "sent an invalid response".
- If the page won't load, allow Node.js through the Windows firewall for private networks when Windows asks.

### Shop by voice with Google Assistant and Keep

This part is optional, and it's the nicest way to use the app: you talk, items collect on a list, and the app turns them into real Rohlik products.

**What it feels like**

1. In the kitchen, on your phone or in the car, you say *"Hey Google, add oat milk to my shopping list"*. Any device where Google Assistant can add to your shopping list works, because the list belongs to your Google account, not to the device. It has been tried with a Google Home speaker; phones and other Assistant devices write to the same list.
2. The item appears in Google Keep, on a note called **Shopping list**. You can also type items into that note yourself.
3. Open the app. Each item is matched to up to 3 Rohlik products in the **Used up** section, ready to add.
4. After you press **Add to Rohlik basket**, the app **deletes** those items from the Keep list, so the list stays empty after shopping.

Rohlik's catalogue is in Czech, so items said in Czech match most reliably. Items it can't match yet wait as small chips under "Used up".

**Why a second Google account.** Google offers no official Keep access for personal accounts, so this uses the unofficial [gkeepapi](https://github.com/kiwiz/gkeepapi) library. It needs a token that works like a password for whichever account it belongs to. So you create a spare "throwaway" account and share only the Shopping list note with it. Assistant keeps writing to the list from your main account; the app reads and clears it through the spare one.

> **Use a separate, throwaway Google account.** Share only your shopping list with it, and never use your main account in the setup below.

**Set it up**

1. Create the spare account. In Keep on your main account, open the **Shopping list** note and add the spare account as a collaborator. (Use another title if you like, and set `KEEP_LIST_TITLE` in `.env`.)
2. Install Python 3.12 and open a new terminal: `winget install --source winget Python.Python.3.12`
3. From the `server` folder, install the libraries: `python -m pip install -r keep/requirements.txt`
4. Run the one-time token script and follow the instructions at the top of [get_master_token.py](server/keep/get_master_token.py): `python keep/get_master_token.py`
5. Restart the app and open the page. The line under the title says "Picked up N new items from Google Keep" when it finds something, or "Google Keep sync failed" with the reason when it can't. Press Refresh to see the matches.

The script writes the `KEEP_*` entries into `server/.env`.

## How to update

Already using rohlicek? Open a terminal in your `rohlicek` folder and run these, one after another:

```bash
git pull
cd server
npm install
```

If you use voice shopping, also run this (still in the `server` folder):

```bash
python -m pip install -r keep/requirements.txt
```

Then stop the app (press Ctrl+C where it is running) and start it again with `npm start`. Your settings and your list of requests are kept. [What's new](CHANGELOG.md) describes each version.

## Safety and privacy

Read this before you install, since the app acts on your Rohlik account.

- **It acts as you.** It uses your Rohlik login, and can add to and remove from your basket. It cannot place or pay for an order. Your login is stored by `mcp-remote` in `~/.mcp-auth`, outside this project.
- **It has no password of its own.** Anyone who can reach the page can change your basket. So it only accepts connections from your own computer and private home-network addresses (not the internet), and refuses requests that come from other websites in your browser. **Don't expose it to the internet** (no port forwarding, tunnels or public hosting) and don't run it on a network you don't trust, such as a café or a shared office.
- **Data stays on your computer.** The app talks to Rohlik, and optionally to Pexels (welcome photo), Google Fonts (typeface) and Google Keep. There is no analytics and no server of ours. Your request inbox is saved in `server/data/` and is never committed.
- **Keep needs care.** The optional Google Keep link uses an unofficial library and a token that works like a password. Use a throwaway Google account that only sees your shopping list.
- **Secrets stay out of Git.** `server/.env` is ignored by Git. Never paste its contents into an issue.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Troubleshooting

| What you see | Likely cause and fix |
|---|---|
| `EADDRINUSE` when starting | The app is already running, usually in another terminal. Close that one, or set a different `PORT` in `.env`. |
| `.env: not found` when starting | Step 3 was skipped. Run `cp .env.example .env` in the `server` folder. |
| `node: bad option: --use-system-ca` | Node is older than 24. Install a current Node. |
| Certificate or "unable to verify" errors | Antivirus software that inspects HTTPS traffic. The start script already trusts the system certificate store (`--use-system-ca`); make sure you start with `npm start` rather than calling `node` yourself. |
| The browser sign-in never appears | Wait a minute. If it still doesn't, stop the app, start it again and press Refresh. |
| Keep says Python was not found | Set `KEEP_PYTHON` in `.env` to the full path of `python.exe`. |
| Keep stops working after months | Google changed something. This is the risk of the unofficial library; the rest of the app keeps working. |
| Phone: "sent an invalid response" | The address starts with `https://`. Use `http://`. |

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
| `server/src/index.js` | Web server and routes |
| `server/src/basket.js` | Builds the proposed list |
| `server/src/usedUp.js` | Matches requests to products |
| `server/src/predict.js` | Decides which products are due |
| `server/src/savings.js` | Compares prices for swaps |
| `server/src/cart.js` | Syncs the selection with the Rohlik basket |
| `server/src/mcpClient.js` | The connection to Rohlik |
| `server/src/keepImporter.js`, `server/keep/` | Google Keep reading and clearing |
| `server/.env.example` | Template for your settings |
| `docs/screenshots/` | The pictures in this README |
| `SECURITY.md`, `LICENSE` | How to report a vulnerability; the MIT license |
| `.github/` | Automatic tests and dependency updates |
| `CHANGELOG.md` | What changed in each version |
| `PRD.md` | The original v1 plan (August 2026). This README describes what the app does now. |

## What is never committed

`server/.env` (secrets), `server/data/` (your request inbox and the Keep items already read) and `server/node_modules/` are ignored by Git.

## Known limits

- The app has to be started by hand and stops when the computer sleeps or the terminal is closed.
- It's built for one household: it uses one Rohlik login, and anyone on your home network can open it (see Safety and privacy).
- Czech Rohlik.cz only.
- Removing a request (the × on its chip, or "Remove this request") doesn't delete it from the Keep list. "Undo" appears in its place until the next new list; for a chip with no card yet, until the page is reloaded.
- A product picked both in "Used up" and further down the list is added with both quantities. The item warns about this.
- Only delivered orders are read. If you have ordered but not yet received it, those things can show up as due again.
- Each product is counted on its own: switching brand or pack size starts its history again.
- Items sold as `1 ks` (one piece) are compared per piece even when their weights differ.
- Swaps come from only the first few search results for your usual item's name, so good ones can be missed. If that search doesn't return the item itself, no swaps are offered for it. A different flavour from the same brand can still pass as a swap.
- Search often leaves out an unavailable item, so substitutes for it are matched on name and price alone and can be poor.
- Adding to the basket has been checked against a real Rohlik basket with one product, not with a full basket.
- A few technical error messages (for example when Rohlik can't be reached) come from the server and are shown in English in both languages.
- Screen-reader support has been built to standard patterns but not tried with an actual screen reader.

## Contributing

Issues and pull requests are welcome. Run both test commands above first, and keep changes small. Please don't include real order data, tokens or your `.env` in anything you post.

## License

[MIT](LICENSE). This is an unofficial project and is not affiliated with Rohlik or Google. "Rohlik" and its logo belong to their owners; the page loads the logo from Rohlik's own servers and nothing from Rohlik is included in this repository.
