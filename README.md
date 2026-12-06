# Habits log

A phone-sized web page for ticking off daily habits, written straight into a
Google Sheet. One file, no build step, no framework.

![the logger on a phone](screenshot.png)

- Tap a habit to tick it. The toggle is instant.
- The strip across the top gives the last seven days, so a missed day can be
  caught up without leaving the screen.
- Each row carries its current streak and its completion rate over the window.
- Add to Home Screen gives it an icon and a full-screen window.

## It is only a front end

The page holds no Google credential and never talks to Google. It calls two
endpoints on a small local server, which owns the OAuth token and does the
writing:

| | |
|---|---|
| `GET /habits/state?days=30` | `{habits, days: {date: [0,1,…]}, today}` |
| `POST /habits/sync` | `{ticks: [{d, h, v}], days}` → the merged state back |

That server is part of a separate project (an e-ink calendar and habit panel
for two Xteink e-readers) and is not in this repo. Any server answering those
two endpoints will do.

## A tap cannot be lost

Taps go to `localStorage` first and the network second, so one survives a dead
link and is retried when the connection comes back or the tab is focused. Only
the exact ticks the server acknowledged are cleared from the queue, so a tap
made while a sync is in flight is not dropped. Anything still queued keeps
showing as done, so the screen never silently reverts under your finger.

## Hosting, and the catch

Served by the habit server itself — `http://your-machine.local:8080/log` —
every call is same-origin and nothing needs configuring. **This is the setup
that works.**

Hosted anywhere else, including GitHub Pages, the page cannot reach a server on
`http://`: Pages is HTTPS, and a browser blocks an HTTPS page calling an HTTP
address as mixed content. The page detects this and says so rather than failing
silently, and offers a box to point it at a server over HTTPS — a tunnel, for
instance. Without one, use the server's own URL.

The honest summary: this repo is the source of the page. The GitHub Pages copy
is a preview of the interface, not a working logger.

## Writing back to the sheet

`POST /habits/sync` locates rows by matching the sheet's own date column and
header rather than by arithmetic, so a sheet that has been sorted, or had a
habit column inserted, still lands the right cell. An unknown date or habit is
skipped rather than guessed at — which also means you can only tick dates that
already exist as rows.
