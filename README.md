# Contact Finder

A Chrome extension (Manifest V3) that pulls email addresses and phone numbers from a company website. It scans the page you're on, the homepage, and up to 4 contact/about pages it finds linked from the homepage.

## Features

- Finds emails and phone numbers from `mailto:`/`tel:` links and from page text.
- Follows links whose URL or text contains: `contact`, `about`, `kontak`, `tentang`, `hubungi`, `reach-us`, `get-in-touch` (on the same domain only).
- Scans at most 5 pages per site and gives up on any page after 8 seconds.
- Keeps results from every site you scan, with duplicates removed, until you clear them.
- **Copy All** copies results as tab-separated text.
- **Export CSV** downloads `contacts.csv` with the columns `domain,type,value,source`.

## Install

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select this project folder.
4. Optional: pin **Contact Finder** from the extensions (puzzle) menu so it's always in the toolbar.

## Usage

1. Open a company's website in a tab.
2. Click the **Contact Finder** icon.
3. Click **Scan This Site**. The status line shows which page is being scanned.
4. Results appear in the table with their type, value and source page.
5. Click **Copy All** or **Export CSV** to save them, or **Clear** to start over.

## Files

| File | Purpose |
|------|---------|
| `manifest.json` | Extension config and permissions |
| `popup.html` | Popup UI |
| `popup.js` | Scanning, extraction, storage, export |

## Permissions

- `activeTab`: read the current tab's URL.
- `storage`: save results between popup opens.
- `host_permissions` (`http://*/*`, `https://*/*`): fetch pages on the site being scanned.

## Limitations

- Pages are fetched as raw HTML, so contacts that appear only after JavaScript runs won't be found.
- Phone detection uses a regex and keeps matches with 8–15 digits, so some false positives (dates, IDs) or misses can happen.
- Contact pages are only found if they're linked from the homepage.
- Obfuscated emails (for example `name [at] domain.com`) aren't detected.

## Customizing

Edit the constants at the top of `popup.js`:

```js
const KEYWORDS = ['contact', 'about', ...]; // link keywords to follow
const MAX_PAGES = 5;                         // pages scanned per site
const FETCH_TIMEOUT_MS = 8000;               // timeout per page
```

After editing, click the reload icon on the extension card in `chrome://extensions`.
