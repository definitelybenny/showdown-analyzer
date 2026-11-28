# Future work: multi-device sync, and how this script fits with the owner's other scripts

Status: **notes only, nothing here is built.** Written 2026-11-28 from a conversation with the owner so we can pick it up later.

There are two separate problems. Both came up while using the Analyzer day to day.

---

## 1. Overlap with the owner's other Tampermonkey scripts

### What the owner said
- Some of the features suggested for the Analyzer already exist in other scripts they run while playing. Example: the **team sheet viewer** (open team sheet at team preview) already lives in their **Showdown restyler** script.
- The bigger concern: running three scripts that each do something different is clumsy. Maybe they should be combined into one, or two. Or maybe separate is fine because they genuinely do different jobs.
- The Mock Regional helper is one of those other scripts. The "Analyzer" tab button was made to look like its tab.

### Notes and suggestions (proposals, not decisions)
- **Do not rebuild what another script already does.** The team preview cheat sheet idea (item/ability/moves per opposing Pokemon from the open team sheet) is dropped from the Analyzer plan because the restyler has it. If it is ever wanted here, the better move is for the restyler to read Analyzer data (see below), not for the Analyzer to draw a second one.
- **Split by responsibility, not by script.** A workable split:
  - *Data*: capture, parse, store, stats. This is the Analyzer's job and it is the part that is expensive to duplicate.
  - *Look and feel on the battle screen*: restyler, overlays, team sheet viewer.
  - *Tournament-specific tools*: Mock Regional helper.
- **Only one script should hook the client's receive/send.** The Analyzer wraps `PS.receive`/`PS.send` (new client) and `app.receive`/`app.send` (classic client) to record battles. Two scripts doing the same thing is the likeliest source of slowdowns and odd bugs. If another script already does its own capture, check it before adding more.
- **Let other scripts read the Analyzer instead of re-parsing.** `window.__showdownAnalyzer` already exposes `{repo, capture, version}`. A small, documented, read-only API (current live game, finished games, set history, rival history) would let the restyler or Mock Regional helper show Analyzer data without duplicating any parsing. This is cheaper than merging everything into one script and keeps each script small.
- **Merging into one script** is still an option if the others are small. The cost is a bigger bundle, one shared update cycle, and every feature loads even when unwanted. If merged, use per-module toggles in Settings.

### Next step when we pick this up
Ask the owner for a short list of what each of their scripts does (name, one line each). Then decide per feature: stays where it is, moves here, or becomes a shared API. Do this **before** building the Bo3 "Remember" screen or any other overlay, so we do not build something that already exists.

---

## 2. Sharing stats across devices (desktop, laptop, work laptop, phone)

### What the owner said
- They play on several devices: desktop and laptop at home, a work laptop at the office, and mostly their phone during the day. Daytime grinding is mostly on the phone.
- They want every device's games to feed **one shared set of stats**.
- Preferred starting point: **a local setup, with the home desktop acting as the main server** and the other devices sending data to it. Longer term this could become a proper database, but they do not want to invest in that yet.
- The **work laptop** should save games locally for a while, then **push them when it is back on the home network** and Showdown is open. (They described it as: save locally, and when I get home and open Showdown, it pushes the games over.)
- Not asking for this to be built now. Asking for it to be written down.

### What already helps (in the repo today)
- Games are keyed by `roomid` (a Showdown battle id), so the same game recorded on two devices is the same record. Merging is a union by `roomid`.
- Every game record has `updatedAt`, and `mergeRecords` in `src/store/repo.js` already does "newer wins, and user fields (`notes`, `reviewed`, `tags`) fall back to the other side when empty".
- Settings > Data can already **export** and **import** JSON, and import has a merge mode. This is a manual stopgap that works right now: export on one device, import (merge) on another.
- Raw logs are stored with every game, so stats can always be rebuilt (`reparseAll`).

### What is missing
- No `deviceId` or origin on records.
- No "has this been synced" marker or outbox.
- Deleting a game on one device would not propagate (no tombstones), so a deleted game could come back after a sync.
- Notes edited on two devices: whole-record `updatedAt` can lose one side's edit. Per-field timestamps for `notes`/`reviewed`/`tags` would fix it.
- No network code at all. The script currently runs `@grant none` in the page world and makes no requests except to Showdown's replay server.

### Suggested design (proposal)
Keep the sync layer behind a small interface so the target can change later:

```
SyncTarget: push(records[]) -> {accepted ids}, pull(sinceCursor) -> {records[], cursor}
```

1. **Home server**: a tiny Node (or Deno) service in a `server/` folder, run on the desktop. Stores games in SQLite or one JSON file. Endpoints: batch upsert (`POST /sync`) and "changes since cursor" (`GET /sync?since=`). Same merge rules as `mergeRecords`. A shared secret token is set in Analyzer settings.
2. **Outbox on each device**: a `syncedAt` marker (or an `outbox` store) in IndexedDB. Games get pushed on startup, on game save, and on a timer. If the server cannot be reached the games just stay queued. This is exactly the **work laptop** behaviour the owner asked for: play offline all day, and the queue drains when the desktop becomes reachable. Pushes are idempotent, so retries are safe.
3. **Pull**: each device also pulls games other devices pushed, so every device sees the full stats.
4. **Later: swap the target for a hosted database** (Supabase, Cloudflare D1, Firestore, or similar) behind the same interface, without touching the rest of the code.

### Problems to solve before building
- **Browsers block an HTTPS page from calling a plain `http://` LAN address** (mixed content), and Showdown is HTTPS. Options: use Tampermonkey's `GM_xmlhttpRequest` with an `@connect` entry (this changes the script from `@grant none` to granting a Tampermonkey API, which affects how the script reaches the page and needs checking), or serve the home server over HTTPS (Tailscale can provide a certificate for a machine name).
- **Reaching the desktop from outside the home network** (phone on mobile data, anywhere else). A private mesh VPN like Tailscale is the simplest option I know of: no router port forwarding, works on phones and laptops. A work laptop may be blocked from installing it, which is why the offline outbox matters.
- **Is the desktop always on?** If not, devices simply queue and catch up later; nothing is lost.
- **Phone support.** Which phone, which browser, and which userscript manager? Tampermonkey/Violentmonkey availability differs by platform and browser, and needs checking before we promise anything. The Analyzer's UI is already tested at a 360px width.
- **Identity.** Games are recorded from the logged-in username (`me`). If the same person uses different Showdown accounts on different devices, decide whether those should merge into one set of stats.
- **Privacy.** Raw logs include opponent usernames and teams. A server on the owner's own machine is fine; a hosted database should be chosen with that in mind.

### Suggested stages
| Stage | What | Size |
|---|---|---|
| S0 | Use today's export/import (merge mode) to move games between devices by hand | exists |
| S1 | Make records sync-safe: `deviceId`, per-field timestamps for user fields, delete tombstones | small |
| S2 | `SyncTarget` interface plus the outbox (works offline, drains later) | medium |
| S3 | Home server script in `server/` plus a Settings section for URL and token | medium |
| S4 | Reach it away from home (HTTPS, VPN) and test on phone and work laptop | needs real devices |
| S5 | Optional hosted database behind the same interface | later |

### Open questions for the owner
1. Which phone, which browser, which userscript manager?
2. Can the work laptop install anything (VPN)? Or is "queue and push at home" the only realistic path?
3. Is the desktop usually on?
4. One Showdown account everywhere, or several?
5. Is a manual export/import good enough in the meantime, or is the phone the urgent case?
