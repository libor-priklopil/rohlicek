# Changelog

What changed in each version of rohlicek, newest first.

**Version numbers** are `major.minor`. The second number goes up for new features and fixes. The first goes up only for a big change, such as one that needs you to set something up again.

**To update**, run this in your `rohlicek` folder, then stop the app (Ctrl+C) and start it again:

```bash
git pull
cd server
npm install
```

## 1.1 (4 December 2026)

Suggestions are now based on **what is due**, not just on what you buy most.

### Added
- **Probably due**: a new section (tab "Maybe") with up to 10 products that are due but that you buy less regularly. They are not ticked; add what you need.
- Each product says why it is there, for example *every 2nd order · last bought 2 weeks ago*.

### Changed
- The list is built from **all your delivered orders of the last 3 months**. Orders on the same day count as one shopping trip.
- A product is suggested if you bought it at least 3 times and it is due on this shop or the next. It is dropped if you haven't bought it for more than twice its usual gap.
- **Ready to reorder** (ticked) now holds due products you bought in at least half of your shopping trips.
- **Treat yourself** skips anything you bought in the last 3 months, and products you bought at least 3 times in that time rank higher for your "Used up" requests.
- A list saved in your browser by 1.0 is fetched again.

### Fixed
- Some people saw only a couple of products in **Ready to reorder** despite shopping often. Rohlik's "typical order" covers only your last 10 orders, so the bar was much higher than intended.
- The app no longer says "of 15 orders" about numbers that were counted over 10.
- Tab labels were cut off on very narrow phones in Czech.

### Worth knowing
- Building the list takes a few seconds longer, because there is more to check.
- Orders you have placed but not yet received are not counted, so their products can be suggested again.

## 1.0 (2 December 2026)

The first public version.

- A shopping list built from your Rohlik order history: **Ready to reorder**, **Missing today** with substitutes, **Used up** and **Treat yourself**.
- Cheaper like-for-like swaps for your usual products.
- **Shop by voice** with Google Assistant and Google Keep (optional); items are removed from the Keep list once they are in your basket.
- Puts your selection in your Rohlik basket without doubling quantities, and checks the basket when you come back. It never places an order.
- Czech and English.
- Runs on your own computer, reachable only from your home network.
