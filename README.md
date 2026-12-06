# Habits log

A phone-sized web page for ticking off daily habits, written straight into a
Google Sheet. One file, no build step, no framework.

![the logger on a phone](screenshot.png)

- Tap a habit to tick it. The toggle is instant.
- The strip across the top gives the last seven days, so a missed day can be
  caught up without leaving the screen.
- Each row carries its current streak and its completion rate over the window.
- Add to Home Screen gives it an icon and a full-screen window.

## The page never holds a Google credential

That is the whole design, and it is what took three attempts to get right.

A browser page cannot safely keep a Google credential, and Google keeps
narrowing what a page may do with one: the redirect (implicit) flow is refused
outright for an OAuth client created today, and the popup flow that replaces it
is blocked on iOS unless a tap opened it — which it cannot be when a page is
still loading. Every one of those is a thing that can break later.

So the page holds no credential at all. `Code.gs` is deployed from the sheet
owner's own Google account as an Apps Script web app running **as them**, so it
already has permission to write. The page calls a URL. Nothing expires, nothing
pops up, nobody signs in.

| | |
|---|---|
| `GET <web app url>?key=…&days=30` | `{ok, today, habits, days: {date: [0,1,…]}}` |
| `…&ticks=[{"d","h","v"}]` | writes those ticks, then returns the merged state |

GET rather than POST on purpose: Apps Script answers a web app with a redirect,
and a redirected POST is turned into a GET by the browser, losing both the body
and the reply. A GET survives it, and needs no CORS preflight either.

### Deploying it

1. [script.google.com](https://script.google.com) → **New project**, paste in
   `Code.gs`.
2. Fill in `SHEET_ID` and set `KEY` to a long random string of your own.
3. **Deploy → New deployment → Web app**, *Execute as: Me*, *Who has access:
   Anyone*, then authorise it.

"Anyone" is what lets a phone call it without a Google login, so the URL plus
the key is the credential — **treat the setup link like a password**. Anyone
holding both can read and tick your habits. Rotate by changing `KEY` and
redeploying; old links stop working immediately.

Changing the script later needs **Manage deployments → edit → Version: New
version**, or the live URL keeps serving the old code.

### Pointing the page at it

Open the page once with the endpoint in the URL fragment:

```
https://yourname.github.io/habits-log/#api=<WEB_APP_URL>&key=<KEY>
```

The fragment is the one part of a URL a browser never sends to a server, so the
link does not hand the endpoint to GitHub. The page saves it and strips the
fragment immediately. There is also a form, if you would rather paste.

## Or: served by the habit server

If a local server answers `/habits/state` on the same origin —
`http://your-machine.local:8080/log` — the page uses that instead and needs no
configuring at all. It probes for this before anything else. That server is
part of a separate project (an e-ink calendar and habit panel for two Xteink
e-readers) and is not in this repo.

| | |
|---|---|
| `GET /habits/state?days=30` | `{habits, days: {date: [0,1,…]}, today}` |
| `POST /habits/sync` | `{ticks: [{d, h, v}], days}` → the merged state back |

## A tap cannot be lost

Taps go to `localStorage` first and the network second, so one survives a dead
link and is retried when the connection comes back or the tab is focused. Only
the exact ticks the backend acknowledged are cleared from the queue, so a tap
made while a sync is in flight is not dropped. Anything still queued keeps
showing as done, so the screen never silently reverts under your finger.

## Finding the right cell

Both backends locate rows by matching the sheet's own date column and columns
by matching its header row, rather than by arithmetic — so a sheet that has
been sorted, or had a habit column inserted, still lands the right cell. An
unknown date or habit is skipped rather than guessed at, which also means you
can only tick dates that already exist as rows.

One trap worth knowing if you edit `Code.gs`: Apps Script returns `Date`
objects from another realm, so `v instanceof Date` is **false** for every date
cell. Duck-type on `getTime` instead, or every row is silently skipped and you
get a cheerful empty result. `?key=…&debug=1` dumps what the cells really are.
