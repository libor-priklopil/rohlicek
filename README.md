# rohlicek

**English** · [Čeština](README.cs.md)

**Your Rohlik shopping, just faster.**

rohlicek learns what you usually buy and when, proposes this week's list, and adds it to your [Rohlik.cz](https://www.rohlik.cz) basket. In the author's two-person household, the weekly shop went **from about an hour to 20 minutes**.

You check the list. You pay on Rohlik. **The app never places an order.**

> 🧡 **Unofficial fan project.** Made by a Rohlik customer, not made, endorsed or supported by Rohlik or Google. Free and open source.

**[Is it for you?](#is-it-for-you)** · **[Install](#install)** · **[Voice shopping](#voice-shopping)** · **[What's new in 1.2](CHANGELOG.md)** · **[How to update](#how-to-update)**

<p align="center">
  <img src="docs/screenshots/phone-list.png" width="31%" alt="The proposed list on a phone, with something asked for by voice and a substitute for a missing item" />
  &nbsp;
  <img src="docs/screenshots/phone-basket.png" width="31%" alt="Usual items ready to reorder, with a cheaper swap and the basket button" />
  &nbsp;
  <img src="docs/screenshots/phone-due.png" width="31%" alt="Products that are probably due, with how often and when you last bought them" />
</p>

<p align="center"><sub>Made-up products and prices, not a real order history.</sub></p>

## What you get

- 🛒 **A list that's already filled in.** Your brands and your usual quantities, based on the last 3 months of your orders. You review it instead of searching for every item.
- 🎙️ **Shopping by voice.** Notice you're out of oat milk? Say it. It's waiting for you, matched to real products, when you sit down to shop.
- 💡 **Help where shopping gets annoying.** Substitutes when a favourite is out of stock, cheaper swaps when there's a fair one, and a few discounted treats to try.

In Czech or English, on your computer or your phone.

## Is it for you?

**Yes, if** your shop is fairly steady: you reorder the same staples, swap in something else when one is missing, and now and then treat yourself.

**Probably not, if** you buy something different every week. A product is only suggested after you've bought it at least 3 times in 3 months, so a changing basket or a new Rohlik account gives a short list.

**What you need**

- A Rohlik.cz (Czech) account with some order history.
- A computer you run the app on yourself. It's written and tested on Windows 11; macOS and Linux should work but haven't been tried.
- [Node.js](https://nodejs.org) 24 or newer and [Git](https://git-scm.com), both free.
- Being comfortable pasting a few commands into a terminal, or [an AI coding assistant to do it with you](#install-with-claude-code-or-codex).

Think it could work for other kinds of shoppers? [Open an issue](https://github.com/libor-priklopil/rohlicek/issues): ideas are very welcome.

## Install

Follow the five steps below, or [let Claude Code or Codex do it](#install-with-claude-code-or-codex).

**1. Download the app.**

```bash
git clone https://github.com/libor-priklopil/rohlicek.git
cd rohlicek/server
```

**2. Install what it depends on.**

```bash
npm install
```

**3. Create your settings file.** You can leave it as it is.

```bash
cp .env.example .env
```

**4. Start it.**

```bash
npm start
```

**5. Open <http://127.0.0.1:4173>.** The first time, a browser window asks you to sign in to Rohlik and allow the app. The first connection can take up to a minute.

To stop the app, press Ctrl+C in the terminal. It doesn't start by itself: run `npm start` in the `server` folder whenever you want to shop.

### Install with Claude Code or Codex

If you use [Claude Code](https://code.claude.com/docs/en/quickstart) or [OpenAI Codex](https://developers.openai.com/codex/cli/), it can do the steps for you. Both are separate products with their own accounts and costs. Open it in the folder where you want the app and paste this:

```text
Help me install rohlicek (https://github.com/libor-priklopil/rohlicek) on this computer.
Read its README first. Check that Git and Node.js 24 or newer are installed, and ask me
before installing anything. Then follow the Install steps, start the app and tell me which
address to open. I will sign in to Rohlik myself. Never ask me for passwords or tokens,
and don't open or print server/.env after creating it. Keep the app on my home network only.
If I want voice shopping, guide me through it, but I will run get_master_token.py myself
in my own terminal.
```

Check each command before you approve it. An app started by the assistant may stop when you close that session: start it again later with `npm start` in the `server` folder.

### Use it on your phone

With the app running on your computer and the phone on the same Wi-Fi, type the second address the terminal prints (such as `http://192.168.1.25:4173`) into the phone's browser. Use `http://`, not `https://`. If the page won't load, allow Node.js through the Windows firewall for private networks.

## Voice shopping

> **"Hey Google, add oat milk to my shopping list."**

Say it whenever you notice. Next time you open rohlicek, oat milk is waiting under **Used up**, matched to up to three Rohlik products, the ones you often buy moved up. Add it to your basket and rohlicek clears it from your Google list.

- **Tested with** a Google Home speaker and an Android phone. Other devices that add to the same Google list should work too.
- **Czech item names match best,** because Rohlik's catalogue is Czech. English words usually work. Which languages you can *speak* depends on your assistant.
- **Optional.** Without it, type what you've run out of into the **Used up** box.

### Set up voice shopping

This takes more effort than the install: it needs Python and a spare Google account.

1. **On your Android phone, use Google Keep for lists.** If the assistant asks which app to use (for example Google Keep or Samsung Notes), choose **Google Keep**.
2. **Create a spare "throwaway" Google account.** In Keep on your main account, open the **Shopping list** note and add the spare account as a collaborator.
3. **Install Python 3.12**, then open a new terminal:
   ```bash
   winget install --source winget Python.Python.3.12
   ```
4. **Install the voice libraries** from the `server` folder:
   ```bash
   python -m pip install -r keep/requirements.txt
   ```
5. **Connect the spare account.** Follow the instructions at the top of [get_master_token.py](server/keep/get_master_token.py), then run:
   ```bash
   python keep/get_master_token.py
   ```
6. **Restart the app and try it.** Add something by voice, open the page and press Refresh.

> **Why a spare account?** Google has no official way for an app to read a personal Keep list, so rohlicek uses the unofficial [gkeepapi](https://github.com/kiwiz/gkeepapi) library. It needs a token that works like a password for the whole account. **Never use your main account**, and share only the shopping list with the spare one. Google can break this connection at any time; the rest of the app would keep working.

## How your list is built

It starts from your delivered orders of the last 3 months, plus today's stock and prices. A product is **due** when you've bought it at least 3 times and your usual rhythm says it's time, now or on your next order.

| Section | What's in it | Already selected? |
|---|---|---|
| **Used up** | What you said or typed | Yes |
| **Missing today** | Your regulars that Rohlik can't deliver today, with up to two substitutes | No |
| **Ready to reorder** | Due products you buy in at least half your shopping trips | Yes |
| **Probably due** | Up to 10 other due products | No |
| **Treat yourself** | Things at least 15% off that you haven't bought lately | No |

Expect to adjust it. Replayed on one household's past orders, about two thirds of the pre-selected products were really bought.

[The full rules, and how the app behaves →](docs/how-it-works.md)

## Safety and privacy

The app acts on your Rohlik account, so read this first.

- **It can change your basket, not order.** It uses your own Rohlik login to add and remove products. It cannot place or pay for an order.
- **It stays at home.** It runs on your computer and accepts connections only from that computer and your home network.
- **It has no password of its own.** Anyone on that network can use it. **Don't put it on the internet** (no port forwarding, tunnels or public hosting) and don't run it on a network you don't trust.
- **No tracking.** There is no analytics and no server of ours. The app talks to Rohlik and Google Fonts, and, only if you set them up, Google Keep and Pexels (a welcome photo).
- **Feedback is up to you.** The **Feedback** link at the top of the page opens a Google form. The app adds only its version number to the link, nothing about your orders or basket, and nothing is submitted unless you press the button on the form.
- **Your secrets stay private.** Your Rohlik login is kept outside the project folder. Settings in `server/.env` are never uploaded to GitHub; don't paste them into an issue.

More detail, and how to report a vulnerability: [SECURITY.md](SECURITY.md).

## How to update

Open a terminal in your `rohlicek` folder and run these, one after another:

```bash
git pull
cd server
npm install
```

If you use voice shopping, also run this (still in the `server` folder):

```bash
python -m pip install -r keep/requirements.txt
```

Then stop the app (Ctrl+C) and start it again with `npm start`. Your settings and requests are kept.

## Troubleshooting

<details>
<summary><b>Common problems and fixes</b></summary>

| What you see | What to do |
|---|---|
| `EADDRINUSE` when starting | The app is already running, usually in another terminal. Close that one, or set a different `PORT` in `server/.env`. |
| `.env: not found` | Install step 3 was skipped. Run `cp .env.example .env` in the `server` folder. |
| `node: bad option: --use-system-ca` | Your Node.js is too old. Install version 24 or newer. |
| Certificate or "unable to verify" errors | Usually antivirus software inspecting web traffic. Start the app with `npm start`, not by calling `node` yourself. |
| The Rohlik sign-in never appears | Wait a minute, then stop the app, start it again and press Refresh. |
| Phone says "sent an invalid response" | The address starts with `https://`. Use `http://`. |
| Voice items don't arrive | Check they appear in Google Keep, on the note shared with the spare account. If your note has another title, set `KEEP_LIST_TITLE` in `server/.env`. |
| "Python was not found" | Set `KEEP_PYTHON` in `server/.env` to the full path of `python.exe`. |
| Voice worked for months, then stopped | Google probably changed something. The rest of the app keeps working. |

All settings are listed in [How it works](docs/how-it-works.md#settings).

</details>

## Contributing

Something missing or annoying? The **Feedback** link in the app is the quickest way to say so, no GitHub account needed. Issues and pull requests are welcome too. See [CONTRIBUTING.md](CONTRIBUTING.md) for tests and project layout.

## License

[MIT](LICENSE). Not affiliated with Rohlik or Google. "Rohlik" and its logo belong to their owners; the page loads the logo from Rohlik's own servers, and nothing from Rohlik is included in this repository. The name is a nod to *rohlíček*, Czech for "little roll".

[![CI](https://github.com/libor-priklopil/rohlicek/actions/workflows/ci.yml/badge.svg)](https://github.com/libor-priklopil/rohlicek/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
