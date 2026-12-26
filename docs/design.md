# Design

## How it fits together

```text
data/services/*.json ─┐
data/guidance.json ───┼─> src/load.ts ──> src/dataset.ts, src/csv.ts ──> dist/services.json, .csv
schema/*.json ────────┤   (schema, then
src/rules.ts ─────────┘    safety rules)  src/render.ts + site/ ───────> dist/site/
```

- `src/model.ts` has the types, and the two functions that list every claim and every link.
- `src/rules.ts` has the rules that a schema cannot express. Most of them stop phishing links.
- `src/links.ts` is the link checker. It gets `fetch` and `sleep` as arguments, so tests need neither.
- `site/logic.js` has the page logic that can be tested without a browser. `site/app.js` uses it.
- Files in `scripts/` only read options, call `src/` and print.

## Decisions

**One file for each service.** Two people can edit two services without a conflict, and a review shows
one small change.

**Evidence on every claim, not on every file.** A password page and a sign-out page change at
different times. An entry is as old as its oldest check. In the source files, a limit may leave out
its evidence, and then the evidence for the sign-out steps applies. The built JSON writes it out.

**`unknown` needs a reason.** Otherwise nobody can tell "we looked" from "nobody looked".

**A separate list of approved domains.** A check that a link matches the file's own `domains` is weak
if the same pull request can change both. The second list is protected by `CODEOWNERS`, so a new domain
needs the maintainer.

**Direct links must appear on an official page.** We removed tracking and language parts from links.
Nothing else was changed, and no address was guessed.

**Dates.** The dataset date is the newest `checked` date, not the build day, so a rebuild gives the
same bytes. The future-date rule allows the date in the earliest time zone (UTC+14).

**No framework.** The page is one HTML file with every step in it, so it can be read without
JavaScript and saved or printed. The script adds search, ticks and age warnings.

**Service worker with the network first.** A corrected link must reach readers at once, so the saved
copy is used only when the network fails.

**Age warnings run in the browser.** The build cannot know when someone will read the page. Without
JavaScript, the page shows the dates and tells the reader to compare old ones.

**Safety advice before steps.** Refuge and the US National Domestic Violence Hotline warn that a
security change can alert an abuser and that a device can be watched. Their pages, and the page of
NNEDV's Safety Net project, were opened on 2026-12-27. The order of steps (email first, look for
forwarding rules, log out other devices, two-step login) follows the UK National Cyber Security
Centre. No expert in domestic abuse has reviewed our wording.

**Link checker.** One request at a time for each site, 1.5 seconds between them, a 20-second limit,
and longer waits after a temporary failure. It uses one honest name and never pretends to be a
browser. It does not follow a redirect that leaves the service's domains. It does not read
`robots.txt`: it requests each listed page once a week, as a reader would.

## Differences from the first plan

- `passwordChange` has an extra value, `no-password`, for services such as Claude that sign in with a
  link or another account.
- `pages` has an extra part, `accessTokens`, because a token is not a connected app.
- The link checker has an extra result, `unreachable`, for timeouts and server errors. Calling those
  "gone" or "blocked" would be a guess.
- "Could it be someone you know?" comes before "Can you still sign in?", because it affects safety.
- Hindi is built only with `--drafts`, instead of being shown with a warning.

## Development dependencies

None of these reach the reader.

| Package          | Why                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------- |
| `@biomejs/biome` | Formats and lints TypeScript, JavaScript, CSS and JSON with one tool                                    |
| `ajv`            | Checks the data against the JSON Schema. Writing a validator would be a new source of bugs              |
| `typescript`     | Type checks only. Version 6, because version 7.1.2 crashed on Windows in a folder with a very long path |
| `@types/node`    | Types for Node.js                                                                                       |

## Not done yet

- Publishing: no repository, website or package exists.
- Steps in other languages than English.
- Screen reader, Firefox and Safari tests.
