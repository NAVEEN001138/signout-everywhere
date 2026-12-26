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

**Open.** Other readers are comparing the entries with the official pages. Their numbers belong here.

| Claims checked | Wrong | Corrected |
| -------------: | ----: | --------: |
|        not yet |       |           |

## Link check

`npm run links` on 2026-12-27, from one home network, 204 different links:

| Result      | Links | Notes                                                                              |
| ----------- | ----: | ---------------------------------------------------------------------------------- |
| ok          |   173 | The page answered                                                                  |
| login       |    16 | Account settings that ask for a sign-in, as expected                               |
| blocked     |    11 | Claude, Cloudflare, GitHub, GitLab, LinkedIn, npm, PayPal and Slack refuse scripts |
| moved       |     1 | `accounts.snapchat.com` goes to its own sign-in page. The short address was kept   |
| unreachable |     3 | Two Amazon help pages and one Hugging Face page dropped the connection             |
| gone        |     0 |                                                                                    |

A second run for Amazon and Hugging Face reached all three: two `ok`, one `login`.

"ok" means only that a page answered. It does not prove that the page still says the same thing. The
11 blocked links are unproven by this check.

## What is still weak

- For 30 of 42 services, the effect of a password change is `unknown`.
- Help pages can be wrong. Only a test with a real account shows that other devices really sign out.
- All pages were read from one country, in English.
