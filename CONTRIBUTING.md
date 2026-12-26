# Contributing

Thank you. The most useful thing you can do is open one entry, compare it with the official page, and
fix what changed.

**Found a dangerous link?** Do not open an issue. Follow [SECURITY.md](SECURITY.md).

**Never post** passwords, codes, email addresses, or screenshots of an account.

## Correct or add a service in ten minutes

1. **Find the official page.** Look for "sign out of all devices", "active sessions" or "where you're
   logged in" in the service's own help pages. News articles, blogs, forums and AI answers are not
   evidence.
2. **Copy a file.** For a new service, copy a similar file in `data/services/`. Name it after the
   `id`. Editors such as VS Code read the schema and explain each field.
3. **Write what the page says**, and nothing else. See the rules below.
4. **Set `checked`** to the day you opened the page. Change it only for claims that you compared.
5. **Run the check:**

   ```console
   npm ci
   npm run check
   ```

6. **Open a pull request**, and put the official page in it.

No Node.js? Edit the file on the GitHub website. The same check runs on your pull request.

## Rules for the data

- **Only official pages.** `source` must be a page of the service that supports the claim.
- **If the page does not say it, write `unknown`.** A wrong "yes" makes someone believe that they are
  safe. For `support: "unknown"`, say in `reason` what you read.
- **Use your own words.** Copy menu labels exactly, but no sentences.
- **One action in each step**, in the order a person does them. Up to eight steps.
- **Add a direct link only if an official page links to it or names it.** Do not guess addresses.
  Remove tracking parts such as `utm_source`. When a step names an official page, add its `url`.
- **Write down what the sign-out misses** in `limits`: the current device, connected apps, access
  tokens, or a delay. Add other steps that the official page asks for. At most four, most important
  first.
- **`method`** is `official-docs` when you read the page. Use `signed-in` only when you also did the
  steps with your own account and saw the result. Never test with someone else's account.

### Which value for `support`?

| Value     | When                                                            |
| --------- | --------------------------------------------------------------- |
| `yes`     | One documented action ends all sessions, or all except this one |
| `partial` | Sessions end one by one, or only some kinds end                 |
| `no`      | An official page says that it is not possible                   |
| `unknown` | You read the official pages and they do not say                 |

### New domains

Every link must be on one of the service's `domains`, and each domain must be in
`data/approved-domains.json`. If you add one, explain in the pull request how you know that the
service owns it. This always gets extra review, because it decides where worried people are sent.

## Translate the page

All page text is in `site/i18n/`. Copy `en.json`, translate the values, and keep the `{placeholders}`.
Leave `"status": "needs-review"` until a second native speaker has read it. `npm run build -- --drafts`
builds drafts too, for example `dist/site/hi.html`. The Hindi draft needs a reviewer now. The safety
advice matters most: please check that its tone is right.

The steps for each service are in English only, because menu labels need checking in each language.

## Change the code

- Node.js runs the TypeScript files directly, so use only syntax that can be removed: no `enum`, no
  `namespace`.
- The page ships no third-party code and makes no outside requests. Please keep it that way.
- Tests must not use the network. Use invented data.
- `npm run format` fixes the layout of the files.
- Explain a new dependency in [docs/design.md](docs/design.md).

By contributing you agree that your data is published under CC0 1.0 and your code under MIT. The
[code of conduct](CODE_OF_CONDUCT.md) applies.
