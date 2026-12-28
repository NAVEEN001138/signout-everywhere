# Security policy

## Report a problem in private

Open the **Security** tab of this repository and choose **Report a vulnerability**. Please do this
for:

- a link that leads to a phishing page, or to a domain that the service no longer owns;
- advice that could put someone in danger;
- a way to run code on the page, or to get a bad link past the checks.

Do not open a public issue for these. Never send passwords, codes or account details.

This project has one volunteer. The aim is to answer within a week, but that is not a promise. Only
the newest version gets fixes.

## The main risks

### Someone submits a phishing link

People who use this data are worried and in a hurry, so a bad link could do real harm.
`npm run validate` runs in CI and refuses:

- anything that is not `https://`, or that has a user name, a port or look-alike letters;
- a host that is not in the service's own `domains`;
- a domain that is not in `data/approved-domains.json`;
- shared hosting and link shorteners, where owning an address proves nothing;
- a query value that is itself an address, which is the usual shape of an open redirect;
- phone numbers and foreign web addresses in the text.

The checks cannot tell whether a new domain really belongs to the service. A person must do that. So
a pull request that changes `domains` or `data/approved-domains.json` needs extra review:

1. Open the service's main website by typing its known address. Do not use the link in the pull
   request.
2. Find the new domain on that website or in its official help pages.
3. Write in the pull request where you found it.

`.github/CODEOWNERS` asks for the maintainer's review on these files. It only blocks a merge when the
branch rule "Require review from Code Owners" is on, so **switch that on before you accept pull
requests**.

A real domain can also be sold or taken over later. The weekly link check shows redirects that leave
the service, but it cannot notice every takeover.

### Criminals copy the page

The code and data are free to copy, so someone could publish a copy with changed links, or with a
box that asks for a password. We cannot prevent this. These things make it easier to notice:

- The page says clearly that it never asks for a password, code, email address or phone number.
- Each link shows its real address, so readers can compare.
- The build gives the same files every time, so anyone can compare a copy with the source.

If you find a harmful copy, report it to its hosting company and to the browser's phishing report
page, and tell us in private.

### The page itself

- It loads nothing from other sites and sends nothing. A Content-Security-Policy enforces this.
- All text from the data is escaped.
- It saves only the ticks and an offline copy of itself in the browser. One button erases both.
- The policy is a `<meta>` tag, so it cannot stop another site from showing the page in a frame. If
  your host allows headers, also send `Content-Security-Policy: frame-ancestors 'none'`.
- The browser extension has one permission, `activeTab`, and its policy allows no connection at all.
  A pull request that adds a permission, a content script or a background script needs a strong reason.
- Browser history still shows the visit. The page says so next to the safety advice.
