# Security

## Reporting a vulnerability

Please report it privately through GitHub: open the **Security** tab of this repository and choose **Report a vulnerability**. Don't post details in a public issue. This is a personal project, so expect a reply within a few days rather than hours.

Include what you did, what you expected and what happened. Never include real tokens, your `.env` file or your Rohlik order history.

## What the app is and isn't

rohlik.basket is a **local, single-household tool with no login of its own**. It is designed to be reachable only from the computer it runs on and from private home-network addresses.

What it does to protect you:

- Refuses connections from public (internet) addresses.
- Refuses requests whose `Host` is not localhost, a private address or a local computer name (blocks "DNS rebinding").
- Refuses changing requests (`POST`, `DELETE`) that a different website's page sent through your browser (blocks cross-site request forgery).
- Escapes all text it shows, and sends a strict Content-Security-Policy, `X-Frame-Options: DENY`, `nosniff` and `Referrer-Policy: no-referrer`.
- Starts the optional Python helper without a shell, so request text can't become a command.
- Never writes secrets into the project. They live in `server/.env` (ignored by Git).

What it does not do, by design:

- **No authentication.** Anyone on your home network can use it. Don't run it on an untrusted network and **never expose it to the internet** (port forwarding, tunnels, public hosting).
- No protection for the machine itself: someone with access to your computer can read `server/.env` and `server/data/`.

## Out of scope

- Issues that need the app to be exposed to the internet, which is unsupported.
- Weaknesses in Rohlik, Google Keep or the third-party libraries themselves. Report those to their owners. Dependency alerts for this repository are handled by Dependabot.

## Supported versions

Only the latest commit on `main`.
