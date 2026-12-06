# Habits log

A phone-sized web page for ticking off daily habits, written straight into a
Google Sheet. One file, no build step, no framework.

![the logger on a phone](screenshot.png)

- Tap a habit to tick it. The toggle is instant.
- The strip across the top gives the last seven days, so a missed day can be
  caught up without leaving the screen.
- Each row carries its current streak and its completion rate over the window.
- Add to Home Screen gives it an icon and a full-screen window.

## Two ways to run it

The page works out which one applies by asking its own origin for
`/habits/state` before it does anything else.

**Hosted anywhere — GitHub Pages included.** The page talks to the Google
Sheets API itself, with a token the browser gets from Google sign-in. Nothing
sits in between. It needs two things pasted into its setup panel once:

| | |
|---|---|
| Google OAuth client ID | a **Web application** client from your own Google Cloud project |
| Sheet ID | the long id in the sheet's URL |

Both are kept in `localStorage` on that phone and nowhere else. The access
token lives in memory only and is never written down. The page asks for
`drive.file` first — the narrow scope, which only ever reaches files the app
itself touches. If Google refuses to show the sheet under it, the page says so
and offers a box for the wider `spreadsheets` scope rather than quietly asking
for more than it needs.

Rather than typing a 72-character client ID on a phone, the page accepts a
setup link and keeps nothing in the address bar:

```
https://yourname.github.io/habits-log/#id=<CLIENT_ID>&sheet=<SHEET_ID>&tab=Habits
```

The fragment is the one part of a URL a browser never sends to a server, so
opening that link does not hand the ids to GitHub. The page saves them and
strips the fragment immediately.

Setting up the client ID, once:

1. Google Cloud console → **APIs & Services → Credentials**.
2. **Create credentials → OAuth client ID → Web application**. A Desktop
   client will not work; the browser flow refuses it.
3. Under **Authorised JavaScript origins** add the exact origin the page is
   served from, for example `https://yourname.github.io`. No path, no trailing
   slash.
4. Make sure the **Google Sheets API** is enabled for the project.
5. Copy the client ID into the page.

**Served by the habit server.** If a small local server is answering on the
same origin — `http://your-machine.local:8080/log` — the page uses it instead
and never mentions Google: that server already holds the credential and does
the writing.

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
the exact ticks the backend acknowledged are cleared from the queue, so a tap
made while a sync is in flight is not dropped. Anything still queued keeps
showing as done, so the screen never silently reverts under your finger.

## Finding the right cell

Both paths locate rows by matching the sheet's own date column and columns by
matching its header row, rather than by arithmetic — so a sheet that has been
sorted, or had a habit column inserted, still lands the right cell. An unknown
date or habit is skipped rather than guessed at, which also means you can only
tick dates that already exist as rows.

Dates come back from the API as serial numbers counted from 1899-12-30, and
ticks as booleans; the page converts both rather than asking the API to format
them, because a formatted date depends on the sheet's locale and a serial does
not.
