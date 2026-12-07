const KEYWORDS = ['contact', 'about', 'kontak', 'tentang', 'hubungi', 'reach-us', 'get-in-touch'];
const MAX_PAGES = 5; // homepage + up to 4 matched links
const FETCH_TIMEOUT_MS = 8000;

const emailRe = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const phoneRe = /(?:\+\d{1,3}[\s.-]?)?\(?\d{2,4}\)?(?:[\s.-]?\d{2,4}){2,4}/g;

const statusEl = document.getElementById('status');
const tableEl = document.getElementById('results');
const emptyEl = document.getElementById('empty');

function setStatus(msg) { statusEl.textContent = msg; }

async function fetchText(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function findContactLinks(html, baseUrl) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const origin = new URL(baseUrl).origin;
  const seen = new Set();
  const links = [];
  for (const a of doc.querySelectorAll('a[href]')) {
    let href;
    try { href = new URL(a.getAttribute('href'), baseUrl).href; } catch { continue; }
    if (!href.startsWith(origin)) continue;
    const haystack = (href + ' ' + a.textContent).toLowerCase();
    if (!KEYWORDS.some(k => haystack.includes(k))) continue;
    if (seen.has(href)) continue;
    seen.add(href);
    links.push(href);
    if (links.length >= MAX_PAGES - 1) break;
  }
  return links;
}

function extractContacts(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style').forEach(el => el.remove());

  const emails = new Set();
  const phones = new Set();

  for (const a of doc.querySelectorAll('a[href^="mailto:"]')) {
    emails.add(a.getAttribute('href').replace('mailto:', '').split('?')[0].trim());
  }
  for (const a of doc.querySelectorAll('a[href^="tel:"]')) {
    phones.add(a.getAttribute('href').replace('tel:', '').trim());
  }

  const text = doc.body ? doc.body.textContent : '';
  for (const m of text.match(emailRe) || []) emails.add(m.trim());

  for (const m of text.match(phoneRe) || []) {
    const digits = m.replace(/\D/g, '');
    if (digits.length >= 8 && digits.length <= 15) phones.add(m.trim());
  }

  return { emails, phones };
}

async function scanSite(tabUrl) {
  const domain = new URL(tabUrl).hostname;
  setStatus('Fetching homepage...');
  const origin = new URL(tabUrl).origin;
  const homeHtml = await fetchText(origin);

  const pages = new Set([tabUrl]);
  if (homeHtml) {
    if (origin !== tabUrl) pages.add(origin);
    for (const link of findContactLinks(homeHtml, origin)) pages.add(link);
  }
  const pageList = [...pages].slice(0, MAX_PAGES);

  const found = [];
  for (const page of pageList) {
    setStatus(`Scanning ${new URL(page).pathname || '/'}...`);
    const html = page === origin && homeHtml ? homeHtml : await fetchText(page);
    if (!html) continue;
    const { emails, phones } = extractContacts(html);
    for (const value of emails) found.push({ domain, type: 'email', value, source: page });
    for (const value of phones) found.push({ domain, type: 'phone', value, source: page });
  }

  setStatus(`Done. Found ${found.length} item(s) across ${pageList.length} page(s).`);
  return found;
}

async function getResults() {
  const { results = [] } = await chrome.storage.local.get('results');
  return results;
}

async function saveResults(results) {
  await chrome.storage.local.set({ results });
}

function dedupe(results) {
  const seen = new Set();
  return results.filter(r => {
    const key = `${r.type}:${r.value}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function render(results) {
  tableEl.innerHTML = '';
  emptyEl.style.display = results.length ? 'none' : 'block';
  for (const r of results) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="type">${r.type}</td>
      <td>${r.value}</td>
      <td class="src"><a href="${r.source}" target="_blank">${new URL(r.source).hostname}</a></td>
    `;
    tableEl.appendChild(tr);
  }
}

function toCsv(results) {
  const header = 'domain,type,value,source';
  const rows = results.map(r =>
    [r.domain, r.type, r.value, r.source].map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')
  );
  return [header, ...rows].join('\n');
}

document.getElementById('scan').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || !/^https?:\/\//.test(tab.url)) {
    setStatus('Open a company website first.');
    return;
  }
  document.getElementById('scan').disabled = true;
  try {
    const found = await scanSite(tab.url);
    const merged = dedupe([...(await getResults()), ...found]);
    await saveResults(merged);
    render(merged);
  } catch (e) {
    setStatus('Error: ' + e.message);
  } finally {
    document.getElementById('scan').disabled = false;
  }
});

document.getElementById('copyAll').addEventListener('click', async () => {
  const results = await getResults();
  await navigator.clipboard.writeText(results.map(r => `${r.type}\t${r.value}\t${r.source}`).join('\n'));
  setStatus('Copied to clipboard.');
});

document.getElementById('exportCsv').addEventListener('click', async () => {
  const results = await getResults();
  const blob = new Blob([toCsv(results)], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'contacts.csv';
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById('clear').addEventListener('click', async () => {
  await saveResults([]);
  render([]);
  setStatus('Cleared.');
});

(async () => render(await getResults()))();
