# Browser store submission

Everything to paste or upload for the Chrome Web Store and for Microsoft Edge Add-ons. The store
rules were read on 2026-12-28. If a form asks something else, the form is right.

**Before you submit**

- `PRIVACY.md` must be on the `main` branch on GitHub, because both stores open its address.
- Run `npm ci`, `npm run check` and `npm run pack`. Upload `dist/signout-everywhere-extension-0.1.0.zip`.
- For every later upload, raise `version` in `package.json` first. A store refuses the same number twice.

## Text for both stores

### Name

It comes from the package: `Sign out everywhere`

### Short description

It comes from the package:

> Shows how to sign out of every device on the website you are on. Steps come from official help
> pages. It sends nothing.

### Description

```text
Changing a password does not always remove someone who got into your account. They can stay signed in on their own device. Many services let you end every session, but the page is hard to find when you are worried.

Click the icon on a website, and the steps for that service open at once. You can also search the full list of 42 services, from email and shopping to social media, games and developer tools.

WHAT YOU GET
- Clear steps for the website and, where documented, for the phone app
- A link to the right page, with its real address shown
- What the steps may miss, such as connected apps or a delay
- Whether a new password also removes other devices
- Help if you are locked out
- An order to work in after a hack, with email first
- Safety advice for when the person could be someone you know

PRIVATE BY DESIGN
- It reads the address of a tab only when you click the icon there
- It cannot read or change a page, or see your passwords
- It sends nothing, saves nothing, and has no ads and no tracking

PLEASE NOTE
- It shows the steps. It does not sign you out by itself.
- This is an early version. The steps come from official help pages, and each one shows its source and the day it was checked. They were not tried with real accounts, and services can change their menus at any time.
- For some services, the official pages do not explain this. The extension then says so.
- The text is in English.
- Signing out does not prove that an account is safe.

Free and open source. This is an unofficial project. It is not connected to any of the services in the list, and their names belong to their owners.

Source code and questions: https://github.com/NAVEEN001138/signout-everywhere
```

### Addresses

| Field               | Value                                                                     |
| ------------------- | ------------------------------------------------------------------------- |
| Homepage or website | `https://github.com/NAVEEN001138/signout-everywhere`                      |
| Support             | `https://github.com/NAVEEN001138/signout-everywhere/issues`               |
| Privacy policy      | `https://github.com/NAVEEN001138/signout-everywhere/blob/main/PRIVACY.md` |

### Privacy form

**Single purpose**

```text
Shows the documented steps for signing out of all devices on the online service that is open in the current tab, or on a service that the user picks from a list.
```

**Why `activeTab` is needed**

```text
When the user clicks the icon, the extension reads the address of the current tab once. It compares the host name with a list inside the package, to open the entry for that service. The address is not saved or sent. No other tab can be read, and no script is added to any page.
```

**Remote code:** No. Every file is in the package.

**Data usage:** tick **Web history**, and nothing else. The extension only looks at one address, on the
device, and keeps nothing. But Google's
[User Data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) counts the
address of a website as web browsing activity, and asks for disclosure even when data never leaves the
device. The privacy policy explains the details.

**Certifications:** all of them are true for this extension. Read each one before you tick it.

## Chrome Web Store

| Field              | Value                                        |
| ------------------ | -------------------------------------------- |
| Category           | Privacy & Security                           |
| Language           | English                                      |
| Store icon         | `extension/icons/128.png`                    |
| Screenshots        | The five `images/screenshot-*.png`, in order |
| Small promo tile   | `images/promo-small-440x280.png`             |
| Marquee promo tile | `images/promo-large-1400x560.png`            |
| Mature content     | No                                           |
| Payments           | Free of charge                               |
| Test instructions  | The certification notes below                |

## Microsoft Edge Add-ons

Its rules do not allow a listing to mention other browsers. The text above does not.

| Field                  | Value                                                                          |
| ---------------------- | ------------------------------------------------------------------------------ |
| Category               | The one about privacy or security. If there is none, Productivity              |
| Extension logo         | `images/logo-300x300.png`                                                      |
| Screenshots            | The five `images/screenshot-*.png`                                             |
| Small promotional tile | `images/promo-small-440x280.png`                                               |
| Large promotional tile | `images/promo-large-1400x560.png`                                              |
| Search terms           | `sign out`, `log out`, `hacked account`, `active sessions`, `account security` |
| Mature content         | No                                                                             |

### Notes for certification

```text
No account is needed.
1. Open https://www.netflix.com and wait until it has loaded. Do not sign in.
2. Click the extension icon. The popup says "You are on netflix.com" and shows the entry for Netflix.
3. Open https://example.org and click the icon. The popup says that the site is not in the list.
4. Type "pay" into the search box. Two services remain.
If the icon is clicked while a page is still loading, the browser may hide the address. The popup then asks the user to click again.
```

## The pictures

They show the real popup of version 0.1.0 with short captions. Make new ones when the popup changes in
a way that people would notice.
