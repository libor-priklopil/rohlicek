# How rohlicek works

The detail behind the [front page](../README.md): [the list](#how-your-list-is-built), [the page](#using-the-page), [what the app changes](#what-the-app-changes-on-your-behalf), [the technical picture](#under-the-hood), [settings](#settings) and [known limits](#known-limits).

## How your list is built

Everything starts from **your delivered Rohlik orders from the last 3 months**, plus today's stock and prices. Orders on the same day count as one shopping trip.

### Which products are due

For every product you bought **at least 3 times** in those 3 months, rohlicek works out:

- **your usual gap**, counted in shopping trips (the median: every order, every 2nd order, every 3rd and so on);
- **when you last bought it**;
- whether it is **due on this trip or the next one**. One trip early is the leeway.

Something you haven't bought for more than twice its usual gap is dropped: you have probably stopped buying it.

Each row says why it is there, for example *every 2nd order · last bought 2 weeks ago*. The label never claims more often than you really bought the thing.

### Used up (voice and typing)

*Selected by default: you asked for these.*

- **What's in it:** the things you said or typed, each matched to **up to three in-stock products**.
- **How they're ranked:** Rohlik's own search relevance, nudged by *you*: products you bought at least 3 times in 3 months move up (*you buy this often*), your Rohlik favourites get a smaller boost, and unfamiliar products are labelled *new to you*. Look-alikes are pushed down (searching "milk" shouldn't return four products from a brand called Milko).
- **Unmatched items wait** as small chips ("Not matched yet") until you refresh or remove them. **Undo** brings back anything you remove by mistake.
- **Language:** English words usually work because the app learns the Czech wording from Rohlik's own search results, but Czech is the most reliable.

### Missing today

*Not selected by default.*

- **What's in it:** items from **Ready to reorder** that Rohlik **can't deliver today** (out of stock, or only on pre-order).
- **What you get:** up to **two in-stock substitutes** of the same kind, closest in price. If there is none, it says so.

### Ready to reorder

*Selected by default.*

- **What's in it:** due products you bought in **at least half** of your trips.
- **How much:** your **typical quantity** for each (the median per trip), so milk shows 4 if you usually take 4.
- **Cheaper swaps:** if a genuinely similar product is on sale and really cheaper, it's offered under the item as a one-tap **Swap**, at most two per item.
  - *Similar* is strict: the same smallest Rohlik category and a shared real word in the name, so a baby-food purée is never swapped for a ready meal.
  - The saving is worked out at today's prices: crowns saved per pack when the pack size is the same, otherwise percent cheaper per kg, litre, piece, metre or wash. If a fair comparison isn't possible, nothing is offered.

### Probably due

*Not selected: you add what you need.*

- **What's in it:** products that are due but that you buy in fewer than half of your trips.
- **At most 10**, those you bought most often first, then the closest to their due time. Anything not available today is skipped.

### Treat yourself

*Not selected by default.*

- **What's in it:** discounted products you **haven't bought in the last 3 months**, from bakery, dairy, sweets and wine. Only items **at least 15% off** and in stock, up to four per category, deepest discount first.
- **Why:** a nudge towards something new, without browsing Rohlik's whole discount feed.

### How good are the suggestions?

The "due" rule was replayed on one household's past orders (46 weekly shops of about 55 products). On average about two thirds of the pre-selected products were really bought (21 of 31), and a bit under half of the offered ones (4.5 of 10). That is one household; yours will differ.

## Using the page

<p>
  <img src="screenshots/desktop.png" width="68%" alt="The list on a wide screen, as picture cards" />
  <img src="screenshots/phone-cs.png" width="22%" alt="The list in Czech on a phone" />
</p>

<sub>Made-up products and prices.</sub>

- **Basket vs. list.** The *basket* is what is in Rohlik. The *list* is what this app proposes.
- **Finishing the shop.** Press **Add to Rohlik basket**, then **Take me to Rohlik**, pick a delivery slot and pay on rohlik.cz.
- **One control per item.** − and + set the quantity. − at 1 skips the item, which stays in place, shaded, with an Add button that restores your usual quantity.
- **Tabs on top.** Sections that need a decision come first, and tabs with item counts jump to each one.
- **Phone and wide screens.** Phones show compact rows. Wider screens show picture cards.
- **Feedback.** The link next to **CS | EN** opens a Google form in the page's language, with the app's version filled in and nothing else.
- **Czech and English.** The **CS | EN** switch changes the whole page at once. It starts in your browser's language (Czech or Slovak browsers get Czech, others English) and remembers your choice. Product names come from Rohlik and are always Czech.
- **Your choices are kept for 30 minutes** after your last change, so a reload shows them without waiting. After that, or when you press Refresh, a new list replaces them.
- **Safe to press twice.** The main button reads the Rohlik basket first, tops products up to your selection and removes only what it added itself, so nothing doubles. It then checks again and lists anything that didn't make it in.
- **Coming back from Rohlik.** The app compares the real basket with what it sent. If a few items were taken out, it names them and offers to put them back. If more than half are gone (usually because you ordered), the button becomes "Get a new list" and nothing is re-added silently.

## What the app changes on your behalf

| Where | What | When |
|---|---|---|
| Your Rohlik basket | Adds products, changes quantities, removes items it added | Only when you press the main button |
| Your Google Keep list | Deletes items that went into the basket | Only after a successful add, and only if you set up voice shopping |
| Your computer | Saves your requests in `server/data/` | When you type or say one |

It never places or pays for an order.

## Under the hood

```mermaid
flowchart LR
  B["Browser or phone<br/>(plain HTML/JS page)"] -->|"HTTP, home network only"| S["Local Node server<br/>(Express)"]
  S -->|"MCP via mcp-remote,<br/>your Rohlik login"| R[("Rohlik.cz")]
  S -.->|"optional: Python helper"| K[("Google Keep")]
```

The page is plain HTML, CSS and JavaScript with no build step. The server is a small Node program that talks to Rohlik through Rohlik's MCP service (`https://mcp.rohlik.cz/mcp`), using the `mcp-remote` package to handle the sign-in. `mcp-remote` stores your Rohlik login in a `.mcp-auth` folder in your home directory, not in this project.

## Settings

All optional, in `server/.env`. This file holds secrets and is never committed to Git. Restart the app after changing it.

| Name | Meaning | Default |
|---|---|---|
| `PORT` | Port the page is served on | `4173` |
| `PEXELS_API_KEY` | Free key from [Pexels](https://www.pexels.com/api/) for the picture on the welcome screen | none (a plain placeholder) |
| `KEEP_EMAIL`, `KEEP_MASTER_TOKEN` | The voice shopping connection, filled in by the setup script | none (voice off) |
| `KEEP_LIST_TITLE` | Title of the Keep note to read | `Shopping list` |
| `KEEP_PYTHON` | Full path to `python.exe`, if the app says Python was not found | `python` |

## Known limits

- The app has to be started by hand and stops when the computer sleeps or the terminal is closed.
- It's built for one household: one Rohlik login, and anyone on your home network can open it.
- Czech Rohlik.cz only.
- Removing a request (the × on its chip, or "Remove this request") doesn't delete it from the Keep list. "Undo" appears in its place until the next new list; for a chip with no card yet, until the page is reloaded.
- A product picked both in "Used up" and further down the list is added with both quantities. The item warns about this.
- Only delivered orders are read. Things you have ordered but not yet received can show up as due again.
- Each product is counted on its own: switching brand or pack size starts its history again.
- Items sold as `1 ks` (one piece) are compared per piece even when their weights differ.
- Swaps come from only the first few search results for your usual item's name, so good ones can be missed. If that search doesn't return the item itself, no swaps are offered. A different flavour from the same brand can still pass as a swap.
- Search often leaves out an unavailable item, so substitutes for it are matched on name and price alone and can be poor.
- Adding to the basket has been checked against a real Rohlik basket with one product, not with a full basket.
- A few technical error messages (for example when Rohlik can't be reached) are shown in English in both languages.
- Screen-reader support has been built to standard patterns but not tried with an actual screen reader.
