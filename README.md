# signout-everywhere

[![CI](https://github.com/NAVEEN001138/signout-everywhere/actions/workflows/ci.yml/badge.svg)](https://github.com/NAVEEN001138/signout-everywhere/actions/workflows/ci.yml)

An open dataset of how to sign out of every device on popular online services, for the moment after
an account is hacked. It comes with a small page for phones that helpers can share, and a
[browser extension](#the-browser-extension) that shows the steps for the website you are on.

Changing a password does not always remove the person who got in. They can stay signed in on their
own device. Many services have a way to end every session, but it is hard to find when you are
worried. This project collects those steps in one place, and shows the official source and the check
date for every claim.

**Status: 0.1.0, an early version.** Every step was read on an official help page. None was tried
with a real account. AI readers wrote and checked the data, and no person has confirmed it yet. The
numbers are in [docs/data-quality.md](docs/data-quality.md).

## Who it is for

- **Helpers**: help desks, digital safety trainers, and the friend who "knows computers".
- **Developers** of password managers, security tools and support sites who need this data.
- **People whose account was hacked**, through the page.

## What is in it

There are 42 services in `data/services/`, one JSON file each:

| Sign out everywhere | Services | Meaning                                                               |
| ------------------- | -------: | --------------------------------------------------------------------- |
| `yes`               |       20 | One documented action ends all sessions, or all others                |
| `partial`           |       17 | Only one by one, or only some kinds of session                        |
| `no`                |        0 | An official page says that it is not possible                         |
| `unknown`           |        5 | The official pages that we read do not say. This does **not** mean no |

Each file also says what the sign-out misses, whether a new password signs out other devices, and
where to change the password, turn on two-step login, remove connected apps and get back in when
locked out. [docs/coverage.md](docs/coverage.md) lists the services that are missing, and why.

## Start in 60 seconds

You need [Node.js](https://nodejs.org) 22.18 or newer. Then:

```console
$ git clone https://github.com/NAVEEN001138/signout-everywhere.git
$ cd signout-everywhere
$ npm ci
$ npm run build
Built 42 services into dist/:
  extension/icons/128.png
  extension/icons/16.png
  extension/icons/32.png
  extension/icons/48.png
  extension/list.js
  extension/logic.js
  extension/manifest.json
  extension/match.js
  extension/popup.css
  extension/popup.html
  extension/popup.js
  extension/style.css
  services.csv
  services.json
  site/app.js
  site/index.html
  site/list.js
  site/logic.js
  site/services.csv
  site/services.json
  site/style.css
  site/sw.js
Left out draft translations: hi (use --drafts)
$ npm run serve
Open http://127.0.0.1:8080/ (press Ctrl+C to stop)
```

Use the data in your own program:

```js
import { readFile } from 'node:fs/promises';

const { services } = JSON.parse(await readFile('dist/services.json', 'utf8'));
const { name, signOutEverywhere } = services.find((service) => service.id === 'spotify');
console.log(name, signOutEverywhere.support, signOutEverywhere.url);
// Spotify yes https://www.spotify.com/account/sign-out-everywhere/
```

Please show `checked` next to anything you display, and treat `unknown` as "we do not know".

## The page

The page asks two questions first: could it be someone you know, and can you still sign in? If it
could be someone you know, safety advice comes before any step, because that person may notice the
change. Then it gives an order to work in, with email first, and a list that you can search and tick
off.

It never asks for personal details. It loads nothing from other sites, works offline after the first
visit, and can be read without JavaScript. Ticks stay in the browser, and one button erases them. An
entry shows a warning when a check is more than 180 days old.

## The browser extension

Click its icon on a website, such as netflix.com, and it opens the steps for that service. On other
websites it says that the service is not in the list, and you can search all of them.

It is not in a browser store yet. To try it in Chrome or Edge on a computer:

1. Run `npm ci` and `npm run build`, as shown above.
2. Open `chrome://extensions` (in Edge, `edge://extensions`) and turn on **Developer mode**.
3. Choose **Load unpacked** and pick the folder `dist/extension`.

It has one permission, `activeTab`: it can see the address of a tab only when you click the icon
there. It cannot read or change a page, it does not run in the background, and it sends and saves
nothing ([privacy policy](PRIVACY.md)). It shows steps. It does not sign you out by itself.

Chrome on phones has no extensions. Use the page there.

## Limits

- **Services change without notice.** A step that was right on its check date can be wrong today.
- **Nothing was tried with a real account.** Help pages can be wrong or out of date themselves.
- The sources are English pages, and all were read from one country. Menus differ between countries, apps and
  versions.
- For many services, the effect of a password change is `unknown`, because the page did not say.
- Signing out does not prove that an account is safe. A thief may have added an app, a forwarding
  rule or a recovery address, or may still control the device.
- Major services are missing, among them Discord, X, Reddit, TikTok, Signal, Epic Games and Roblox.
  Their help sites could not be read by a script.
- The Hindi text is a draft. No native speaker has reviewed it, so the normal build leaves it out.
- The page and the extension were tried in Chrome and Edge only. They were not tested with a
  screen reader, in Firefox or in Safari.

## Similar projects

| Project                                                                                 | What it does                                                        | Use it when                                              |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------- |
| [session-killer](https://github.com/rodzurek/session-killer)                            | A web page with session links for popular services. No licence file | You only want links                                      |
| [password-manager-resources](https://github.com/apple/password-manager-resources) (MIT) | Password-change addresses and password rules, for far more sites    | You need password pages, or rules for a password manager |
| [twofactorauth](https://github.com/2factorauth/twofactorauth)                           | Which sites support two-factor login                                | You want to compare two-factor methods                   |
| [jdm](https://github.com/jdm-contrib/jdm) (MIT)                                         | Links to delete accounts                                            | You want to close an account                             |

They cover more sites than this project, or cover their own question better. This one adds the
sign-out steps, what they miss, and a source and date for each claim. No data was copied from them.

## Commands

| Command            | What it does                                                 |
| ------------------ | ------------------------------------------------------------ |
| `npm run check`    | Format, lint, types, tests, data rules and build             |
| `npm run validate` | Only the data rules                                          |
| `npm run build`    | Writes `dist/`                                               |
| `npm run pack`     | Packs the built extension into a ZIP for the browser stores  |
| `npm run serve`    | Shows the built page on this computer                        |
| `npm run links`    | Requests every link, slowly, and reports. It changes nothing |

Exit codes: 0 success, 1 a problem was found, 2 wrong option.

## Help

To correct or add a service, read [CONTRIBUTING.md](CONTRIBUTING.md). It takes about ten minutes.
Report a dangerous link in private, as [SECURITY.md](SECURITY.md) explains.

More detail: [design and decisions](docs/design.md), [how the data was checked](docs/data-quality.md).

## Licence

Two licences apply:

- **Data**: everything in `data/` and `schema/`, and the built `services.json` and `services.csv`, is
  under [CC0 1.0](LICENSE-DATA). You may use it for anything, without asking and without credit.
- **Code and page text**: everything else is under the [MIT licence](LICENSE).

Service names belong to their owners. This project is not connected to any of them.
