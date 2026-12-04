# What's new in rohlicek

The newest version is at the top. A new second number (1.1, 1.2) means improvements and fixes. A new first number (2.0) means a big change.

## 1.1 (4 December 2026)

**Better recommendations for the things you order regularly**

The app now looks at how often you buy each item and when you last bought it, and recommends it when it's likely time to buy it again. It learns from your orders of the last 3 months.

### New
- **Probably due:** up to 10 more items you might need, found under the "Maybe" tab. They aren't selected, so you only add what you want.
- **See why an item is there**, for example *every 2nd order · last bought 2 weeks ago*.

### Improved
- **Ready to reorder** now shows items that are due and that you buy in at least half of your shopping trips. They are already selected for you.
- **Treat yourself** only suggests things you haven't bought in the last 3 months.
- **Used up:** things you've bought several times recently are more likely to be offered first.

### Fixed
- Some people saw only a few items in **Ready to reorder**, even though they order often.
- The numbers showing how often you had bought an item were wrong.
- On small phones, some tab names were cut off in Czech.

### Good to know
- Your list takes a few seconds longer to appear.
- If you've placed an order that hasn't arrived yet, its items may be recommended again.
- Your list may look different the first time you open it after updating.

## 1.0 (2 December 2026)

**The first version**

- **A shopping list made from your past orders**, with your usual items, replacements for anything out of stock and a few discounted treats.
- **Add things by voice** using Google Assistant (optional), or type them in.
- **Cheaper alternatives** to your usual items when there is a fair one on sale.
- **One button fills your Rohlik basket.** You check out on Rohlik as usual; the app never places an order.
- **Czech and English.**
- Runs on your own computer and can be used from your phone at home.

## How to update

Open a terminal in your `rohlicek` folder and run these three commands, one after another. Then stop the app (press Ctrl+C where it is running) and start it again.

```bash
git pull
cd server
npm install
```
