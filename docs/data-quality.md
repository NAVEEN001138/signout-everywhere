# How the data was checked

All reading was done on 2026-12-27 by an AI assistant (Claude), working for the maintainer. No step
was tried with a real account, so no claim is marked `signed-in`.

## First pass

For each claim, the official page was opened and the claim was written from it. Pages that refused
automated reading were left alone. [coverage.md](coverage.md) lists them.

## Second pass, by the same reader

| Part                                             | Entries | Claims | Wrong |
| ------------------------------------------------ | ------: | -----: | ----: |
| Random sample, sources opened again              |      14 |     68 |     3 |
| All other entries, because the sample had errors |      28 |    129 |     1 |
| Total                                            |      42 |    197 |     4 |

In the second row, the pages of Steam, Twitch and Zoho were opened again. The other 25 entries were
compared with copies of the pages saved earlier the same day.

The four mistakes, all corrected:

- **GitHub**: a recovery note did not name the page that it came from.
- **Netflix**: a step said "and confirm", which the page does not say.
- **Cloudflare**: the recovery link led to a narrower page than the one described.
- **npm**: the recovery link led to support, but the steps described the sign-in page.

Three more texts were made clearer (Yahoo, PlayStation, Spotify). They were not counted as wrong.

This rate is probably too low, because people and programs miss their own mistakes.

## Independent check

Three other AI readers, who had not written the entries, compared every claim with the official pages.
They counted claims in smaller pieces than the second pass, so the totals differ.

| Reader | Claims | Compared | Could not be compared | Wrong |
| ------ | -----: | -------: | --------------------: | ----: |
| A      |    224 |      208 |                    16 |     0 |
| B      |    226 |      221 |                     5 |     3 |
| C      |    202 |      179 |                    23 |     2 |
| Total  |    652 |      608 |                    44 |     5 |

The five wrong claims, all corrected:

- **GitHub**: the recovery note left out ways to get back in without a recovery code.
- **Proton** and **Zerodha**: an official page does say what a password reset does to other sessions.
- **PhonePe**: the terms do say that a sign-in on a new phone cuts off the old one.
- **Claude**: sign-in with Apple was missing.

The readers also reported missing warnings, unclear texts and copied wording. That gave 150 findings.
The first reader opened the cited pages again before changing anything:

| Result                                           | Findings |
| ------------------------------------------------ | -------: |
| Accepted                                         |      105 |
| Accepted with changes                            |        9 |
| Rejected                                         |        2 |
| Could not be compared by the reader, not changed |       34 |

The two rejected ones:

- **Telegram**: `yes` instead of `partial`. Only the pages for developers describe an action that ends
  all other sessions. No help page describes a button for it.
- **PlayStation**: a note that the sign-in page moves to another Sony address. No official page that we
  read names that address, and a warning like this can teach people to trust a fake one.

### Claims that a second reader could not compare

These are mostly links that refuse programs or need a sign-in. A claim stayed only if a saved copy of
an official page supports it or names the link.

**Amazon needs a person.** The first reader got the four Amazon help pages with a plain request. When
the second reader asked, Amazon refused, with a notice about automated access. All 12 claims were
compared again with the saved copies and match them, but no second reader has confirmed them.

**No person has confirmed any of this data yet.**

## Link check

`npm run links` on 2026-12-27, from one home network. After the corrections, only the 46 new links were
requested. The table joins both runs, 246 different links:

| Result      | Links | Notes                                                                            |
| ----------- | ----: | -------------------------------------------------------------------------------- |
| ok          |   209 | The page answered                                                                |
| login       |    20 | Account settings that ask for a sign-in, as expected                             |
| blocked     |    13 | Claude, Cloudflare, GitHub, GitLab, npm, PayPal and Slack refuse scripts         |
| moved       |     1 | `accounts.snapchat.com` goes to its own sign-in page. The short address was kept |
| unreachable |     3 | Two Amazon help pages and one Hugging Face page dropped the connection           |
| gone        |     0 |                                                                                  |

A second run for Amazon and Hugging Face reached all three: two `ok`, one `login`.

"ok" means only that a page answered. It does not prove that the page still says the same thing. The
13 blocked links are unproven by this check.

## What is still weak

- For 28 of 42 services, the effect of a password change is `unknown`.
- Help pages can be wrong. Only a test with a real account shows that other devices really sign out.
- All pages were read from one country, in English.
