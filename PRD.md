# Rohlik Shopping Automation — PRD v1

> **Historical document.** This is the original plan from before the app was built. What the app does today, and how to install it, is in the [README](README.md); some details here, such as Google Keep, voice requests and the list wording, came later.

**Owner:** libor-priklopil
**Date:** 2026-08-05
**Status:** Draft v1

## Recommendation

Build v1 as a small custom web app using Claude Code (not Lovable), connecting directly to Rohlik's official MCP server (`mcp.rohlik.cz/mcp`, OAuth). Claude Code is itself a native MCP client, so the integration and the UI can be built together instead of bolting MCP access onto a no-code frontend after the fact — this resolves the riskiest open question from the original approach. Target: a usable v1 by the end of this week that replaces at least one real weekly shop.

## 1. Problem Statement

Weekly grocery shopping on Rohlik currently takes about an hour for a two-person household, most of it spent re-entering recurring items from memory and browsing for extras without a clear view of what's on sale. Rohlik's existing AI assistant (Maia) can act on natural-language requests but has no visual surface, making it hard to compare options, scan deals, or make fast purchasing decisions. The cost of not solving this is ongoing weekly time loss and higher spend from missed deals and impulse/unplanned extras.

## 2. Goals

- Cut weekly shopping time from ~60 min to ~10 min for the two initial users.
- **Repeat purchases:** automatically detect and pre-fill items due for replenishment, based on past frequency and quantity, before the household actually runs out.
- **Discount substitutions:** flag when a cheaper or on-sale alternative exists for something already in the regular basket (e.g., discounted tomatoes vs. the usual ones), so it can be swapped in.
- **Serendipitous discovery:** surface an easy-to-browse feed of interesting discounted items outside the usual basket (fancy pastry, nicer yogurt, dried fruit) for optional add.
- Ship a working v1 this week.

## 3. Non-Goals (v1)

- Recipe-based meal planning — named as a "later" goal, not v1.
- Multi-household or public-facing product — GitHub sharing is a future nice-to-have.
- Full automated checkout — v1 assembles the cart; final order confirmation stays a manual step (also required by Rohlik's MCP terms).
- Support for other Rohlik Group markets (Knuspr, Gurkerl, etc.) — Czech Rohlik.cz only.

## 4. Users

- **Primary (v1):** a two-person household — the shoppers and initial testers.
- **Future (not v1):** other households, if the project is shared publicly via GitHub.

## 5. User Stories

**Repeat purchases**
- As a household shopper, I want frequently-bought items (milk, custard) automatically queued for reorder based on past frequency and quantity, so I don't have to remember and re-add them every week.
- As a household shopper, I want the system to estimate when we're about to run out based on typical consumption pace, so items appear just before we need them — not too early, not too late.
- As a household shopper, I want to skip or adjust an auto-queued item ("we still have milk"), so wrong predictions don't clutter the cart.

**Discount substitutions**
- As a household shopper, I want to see when a cheaper or discounted alternative exists for something we usually buy, so I can swap it in without hunting for it.
- As a household shopper, I want substitution suggestions limited to genuinely comparable items (same category/use), so I'm not shown irrelevant "deals."

**Serendipitous discovery**
- As a household shopper, I want a quick visual feed of interesting discounted items outside our usual basket, so I can spot something worth trying without browsing the full catalog.
- As a household shopper, I want to add a serendipitous item to the cart in one action, so discovery doesn't eat into the 10-minute goal.

**Trust**
- As a household shopper, I want to see why an item was suggested ("you buy this every ~8 days, last bought 9 days ago" / "20% off the version you usually buy"), so I trust the automation instead of double-checking it.

*(Cold-start / thin-history fallback deliberately deferred — see Requirements P2. The household has rich existing purchase history, so this isn't a v1 concern.)*

## 6. Requirements

### P0 — this week's v1
- **Visual-first UI:** every suggested item, in all three categories, renders as a product card (image, name, price, discount badge if relevant) — never a plain text list. This is the core differentiator vs. Rohlik's Maia.
- **Product detail pull-through:** clicking any card opens a detail view (full image, description, unit price, any quality/rating signal Rohlik exposes) so the item can be verified before adding — across repeat, substitution, and discovery items alike.
- **Inline accept/skip/adjust control on every suggested item** (repeat, substitution, discovery), before anything hits the cart. Without this, the auto-fill is a black box and v1 isn't usable.
- **Repeat purchase queue:** computed from order history (frequency + typical quantity per item), surfaced as a reviewable list.
- **Discount substitution surface:** cross-references current discounts against the household's usual basket, shown as usual item vs. discounted alternative with price delta.
- **Serendipitous discovery feed:** visual grid of discounted items outside the usual basket, one-tap add.
- **Cart review + manual send to Rohlik for checkout** — no auto-checkout (matches the non-goal and Rohlik's MCP terms).
- **Connects to Rohlik via the official MCP server**, under the owner's own account, with Claude Code acting as the MCP client driving the app.

Acceptance criteria:
- Given any suggested item (any category), when displayed, then it shows a product image, name, and price — text-only rows are not acceptable.
- Given a product card, when clicked, then a detail view opens with image, description, and unit price before the user decides to add it.
- Given any suggested item, when reviewed, then the user can accept, skip, or adjust it before it is added to the cart.

### P1 — fast follow
- "Why suggested" explanation on repeat and substitution items.
- Lightweight spend comparison (this basket vs. typical spend).

### P2 — later, if scaling beyond the household
- Graceful cold-start / fallback logic for thin purchase history.
- Multi-user support and repo polish for public GitHub sharing.
- Recipe-based meal planning.

## 7. Success Metrics

**Leading (first 2-4 uses)**
- Time to complete weekly shop: target ~10 min, down from ~60 min baseline (self-timed).
- Accept rate on auto-queued repeat items (low accept rate = bad predictions).
- Accept rate on discount substitutions (signals relevance, not noise).

**Lagging (first month)**
- Weekly spend trend vs. pre-tool baseline — flat or down, since lower spend was a named goal.
- Still using it after 4 weeks instead of reverting to Rohlik's own app/site — the real retention signal for a 2-person tool.

Given the scale (2 users), track with a simple shared log rather than instrumented analytics.

## 8. Open Questions / Risks

- *[Non-blocking, resolved direction]* Original concern was bridging a no-code (Lovable) frontend to MCP, since MCP expects an LLM-host client. Building with Claude Code instead resolves this — Claude Code is a native MCP client. Still open: exact shape of v1 (a standalone app Claude Code builds with its own MCP-calling backend, vs. Claude Code running as the live agent behind a lightweight UI layer).
- *[Blocking, product]* Rohlik's official MCP tool list isn't fully published — need to confirm it exposes order history granular enough to compute purchase frequency, and whether discounted items are directly queryable or must be inferred from search. This determines whether the official MCP alone is sufficient or whether logic needs to be built in-app.
- *[Non-blocking, product]* "Due for reorder" logic undefined — start with a simple average-days-between-purchases heuristic for v1, refine later.
- *[Non-blocking, legal]* Rohlik's MCP ToS calls the service "experimental" and reserves the right to restrict/discontinue it anytime. Not a v1 concern, but relevant before any public GitHub sharing.

## 9. Timeline / Phasing

- This week: PRD (done) → confirm MCP access/tool coverage → build P0 with Claude Code → dogfood on a real shop.
- No external deadline; success = a working v1 that replaces at least one real weekly shop by end of week.
- P1s follow once dogfooding surfaces friction; P2s only revisited if there's appetite to scale beyond the household.

## Sources

- [Rohlík MCP Server docs](https://www.rohlik.cz/mcp-docs)
- [tomaspavlin/rohlik-mcp on GitHub](https://github.com/tomaspavlin/rohlik-mcp)
