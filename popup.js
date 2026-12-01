const $ = (id) => document.getElementById(id);
// The Prokit.tech server this extension talks to (the Cloudflare Worker). To use a server
// on this machine instead, set it to 'http://127.0.0.1:4000' — not "localhost", which
// Chrome can resolve to IPv6 first and then fail to connect.
const API_URL = 'https://prokit-tech.hector031673.workers.dev';
let state = { apiUrl: API_URL, token: '', profiles: [], application: null, existing: null, busy: false };

// ---------- helpers ----------
function show(view) {
  for (const id of ['login', 'apply', 'working', 'result']) $(id).hidden = id !== view;
  $('signout').hidden = view === 'login';
  // The puzzles are offered while a resume is being written; a game in progress stays
  // on screen when the resume arrives, so it is not snatched away mid-move.
  $('play').hidden = !(view === 'working' || (view === 'result' && window.puzzles?.isOpen()));
}
function alertBox(text, tone = 'error') {
  $('alert').hidden = !text;
  $('alert').className = `alert ${tone}`;
  $('alert').textContent = text || '';
}
async function request(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(state.apiUrl.replace(/\/+$/, '') + '/api' + path, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the Prokit.tech server. Check that it is running.');
  }
  return res;
}
async function api(path, opts) {
  const res = await request(path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status, data });
  return data;
}

// ---------- page scraping (runs inside the job page) ----------
function scrapeJob() {
  const text = (el) => (el ? (el.innerText || el.textContent || '').replace(/\n{3,}/g, '\n\n').trim() : '');
  const first = (...sels) => { for (const s of sels) { const t = text(document.querySelector(s)); if (t) return t; } return ''; };
  const meta = (name) => document.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.content?.trim() || '';
  const htmlToText = (html) => {
    const d = document.createElement('div');
    d.innerHTML = String(html).replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, '$&\n').replace(/<li[^>]*>/gi, '- ');
    return d.textContent.replace(/\n{3,}/g, '\n\n').trim();
  };

  let position = '', company = '', description = '';

  // 1. Structured data — most job boards and ATS pages embed a schema.org JobPosting.
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const json = JSON.parse(s.textContent);
      const nodes = Array.isArray(json) ? json : json['@graph'] || [json];
      const job = nodes.find((n) => n && [].concat(n['@type']).includes('JobPosting'));
      if (job) {
        position = job.title || '';
        company = job.hiringOrganization?.name || '';
        description = job.description ? htmlToText(job.description) : '';
        break;
      }
    } catch { /* ignore malformed JSON-LD */ }
  }

  // 2. Known job sites.
  position ||= first(
    '.job-details-jobs-unified-top-card__job-title', '.top-card-layout__title',           // LinkedIn
    '[data-testid="jobsearch-JobInfoHeader-title"]', '.jobsearch-JobInfoHeader-title',     // Indeed
    '.posting-headline h2', '.app-title', '.job__title h1',                                // Lever, Greenhouse
    '[data-automation-id="jobPostingHeader"]', '[data-test="job-title"]',                  // Workday, Glassdoor
    'h1');
  company ||= first(
    '.job-details-jobs-unified-top-card__company-name', '.topcard__org-name-link',
    '[data-testid="inlineHeader-companyName"]', '[data-company-name="true"]',
    '.company-name', '[data-test="employer-name"]');
  description ||= first(
    '#job-details', '.jobs-description__content', '.show-more-less-html__markup',
    '#jobDescriptionText', '[data-automation-id="jobPostingDescription"]',
    '.posting-page .content', '#content .job__description', '#content',
    '[class*="jobDescription"]', '[class*="job-description"]', '[id*="job-description"]');

  // 3. Generic fallbacks.
  const selection = String(window.getSelection() || '').trim();
  if (selection.length > 200) description = selection; // an explicit selection always wins
  if (!description) description = first('main', 'article', '[role="main"]') || text(document.body);
  if (!company) company = meta('og:site_name');
  if (!company || !position) {
    // Titles usually look like "Position - Company | Site" or "Position at Company".
    const title = (meta('og:title') || document.title).split(/\s[|–—]\s/)[0];
    const at = title.match(/^(.*?)\s+(?:at|@)\s+(.*)$/i);
    const parts = at ? [at[1], at[2]] : title.split(/\s-\s/);
    position ||= (parts[0] || '').trim();
    company ||= (parts[1] || '').trim();
  }
  company = company.split('\n')[0].trim();
  position = position.split('\n')[0].trim();
  return { position, company, description: description.slice(0, 30000), url: location.href };
}

async function scan() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  $('jobUrl').value = tab.url || '';
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: scrapeJob });
    $('position').value = result.position;
    $('company').value = result.company;
    $('description').value = result.description;
    $('jobUrl').value = result.url;
  } catch {
    alertBox('This page cannot be read by extensions. Fill the fields in manually.', 'info');
  }
  checkDuplicate();
}

// ---------- duplicate rule: same profile + same company => no generation ----------
let checkTimer;
function checkDuplicate() {
  clearTimeout(checkTimer);
  checkTimer = setTimeout(async () => {
    const company = $('company').value.trim();
    if (!company || !$('profile').value) return;
    try {
      const { existing } = await api('/applications/check', { method: 'POST', body: { profileId: $('profile').value, company } });
      markDuplicate(existing);
    } catch { /* the server enforces the rule anyway */ }
  }, 300);
}
function markDuplicate(existing) {
  state.existing = existing || null;
  // A duplicate is a caution, not a stop: the earlier resume can be downloaded, or the
  // applicant can regenerate, which replaces the saved resume of that application.
  $('tailor').disabled = false;
  $('tailor').textContent = existing ? 'Regenerate anyway' : 'Tailor resume';
  $('downloadExisting').hidden = !existing;
  if (!existing) return alertBox('');
  const name = $('profile').selectedOptions[0]?.textContent || 'This profile';
  alertBox(`Already applied: ${name} applied to ${existing.company} on ${existing.createdAt.slice(0, 10)} as "${existing.position}". Download the existing resume below, or press "Regenerate anyway" to write a new one, which replaces the saved one.`, 'warn');
}

// ---------- views ----------
async function openApply() {
  show('apply');
  alertBox('');
  const [meta, profiles] = await Promise.all([api('/meta'), api('/profiles')]);
  state.profiles = profiles;
  $('template').innerHTML = meta.templates.map((t) => `<option value="${t.id}">${t.name}</option>`).join('');
  $('profile').replaceChildren(...profiles.map((p) => new Option(p.name, p.id)));
  if (!profiles.length) {
    $('tailor').disabled = true;
    return alertBox('No profiles yet. Create one in the Prokit.tech web app first.', 'info');
  }
  const { lastProfile } = await chrome.storage.local.get('lastProfile');
  if (profiles.some((p) => p.id === lastProfile)) $('profile').value = lastProfile;
  syncTemplate();
  syncModels();
  await scan();
}
// Models offered depend on the type of API key that applies to the chosen profile.
async function syncModels() {
  const select = $('model');
  select.replaceChildren(new Option('Loading…', ''));
  select.disabled = true;
  try {
    const ai = await api('/ai/options?profileId=' + encodeURIComponent($('profile').value));
    if (!ai.models.length) return select.replaceChildren(new Option(ai.provider === 'mock' ? 'Demo placeholder (no API key)' : 'Default', ''));
    select.replaceChildren(...ai.models.map((m) => new Option(m.label, m.id)));
    select.value = ai.default;
    select.disabled = false;
  } catch {
    select.replaceChildren(new Option('Default', ''));
  }
}

function syncTemplate() {
  const p = state.profiles.find((x) => x.id === $('profile').value);
  if (p?.templateId) $('template').value = p.templateId;
}
function openResult(app, text) {
  state.application = app;
  $('resultText').textContent = text;
  show('result');
}

async function download(app = state.application, button = $('download')) {
  button.disabled = true;
  try {
    const res = await request(`/applications/${app.id}/pdf?template=${$('template').value || app.templateId}`);
    if (!res.ok) throw new Error('Could not render the PDF');
    const url = URL.createObjectURL(await res.blob());
    const profile = state.profiles.find((p) => p.id === app.profileId);
    // Saved inside the Downloads folder as  Company_Position / Owner_resume.pdf
    const part = (s) => String(s || '').replace(/[\\/:*?"<>|~]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+|\.+$/g, '');
    const folder = `${part(app.company) || 'Company'}_${part(app.position) || 'Position'}`;
    const file = `${part(profile?.name) || 'Resume'}_resume.pdf`;
    try {
      await chrome.downloads.download({ url, filename: `${folder}/${file}`, conflictAction: 'uniquify', saveAs: false });
    } catch {
      // If the folder cannot be created, save one flat file instead.
      const a = document.createElement('a');
      a.href = url;
      a.download = `${folder}_${file}`;
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    alertBox(e.message);
  }
  button.disabled = false;
}

// ---------- events ----------
$('login').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const { token } = await api('/auth/login', { method: 'POST', body: { email: $('email').value, password: $('password').value } });
    state.token = token;
    await chrome.storage.local.set({ token });
    await openApply();
  } catch (err) {
    alertBox(err.message);
  }
});

$('signout').addEventListener('click', async () => {
  state.token = '';
  await chrome.storage.local.remove('token');
  alertBox('');
  show('login');
});

$('profile').addEventListener('change', () => {
  chrome.storage.local.set({ lastProfile: $('profile').value });
  syncTemplate();
  syncModels();
  checkDuplicate();
});
$('company').addEventListener('input', checkDuplicate);
$('rescan').addEventListener('click', () => { alertBox(''); scan(); });

// The server does not report how far along a resume is, so the bar is an estimate from
// elapsed time: it climbs quickly at first, slows down, and never claims more than 95%
// until the resume has actually arrived.
// The server tailors in four steps; the bar is an estimate of where it is among them.
const STAGES = [
  [0, 'Step 1 of 4 · Reading the job description'],
  [10, 'Step 2 of 4 · Matching your experience and writing the resume'],
  [50, 'Step 3 of 4 · Rewriting it in a natural, human voice'],
  [75, 'Step 4 of 4 · Checking the facts and the match to the job'],
];
const progress = {
  timer: 0,
  started: 0,
  set(pct) {
    const p = Math.round(pct);
    $('barFill').style.width = p + '%';
    $('percent').textContent = p + '%';
    $('bar').setAttribute('aria-valuenow', p);
    $('stage').textContent = p >= 100 ? 'Done' : STAGES.filter(([from]) => p >= from).pop()[1];
  },
  tick() {
    const secs = (Date.now() - progress.started) / 1000;
    progress.set(95 * (1 - Math.exp(-secs / 110)));
    $('elapsed').textContent = Math.floor(secs / 60) + ':' + String(Math.floor(secs % 60)).padStart(2, '0');
  },
  start() {
    progress.started = Date.now();
    progress.tick();
    progress.timer = setInterval(progress.tick, 500);
  },
  stop(done) {
    clearInterval(progress.timer);
    if (done) progress.set(100);
  },
};

$('apply').addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = $('tailor');
  const force = !!state.existing;
  if (force && !confirm(`Regenerate the resume for ${state.existing.company}? The saved resume for that application will be replaced.`)) return;
  button.disabled = true;
  button.textContent = 'Tailoring… this takes 3–5 minutes';
  alertBox('');
  state.busy = true;
  show('working');
  progress.start();
  try {
    const app = await api('/applications/tailor', {
      method: 'POST',
      body: {
        profileId: $('profile').value, templateId: $('template').value, model: $('model').value,
        company: $('company').value, position: $('position').value,
        jobUrl: $('jobUrl').value, jobDescription: $('description').value, force,
      },
    });
    progress.stop(true);
    await new Promise((r) => setTimeout(r, 600)); // let the bar be seen reaching 100%
    alertBox(app.regenerated ? 'Resume regenerated; the saved application was updated.' : 'Resume tailored and application saved.', 'ok');
    state.existing = null;
    const match = app.match ? `Job description match: ${app.match.score}% (${app.match.matched.length} of ${app.match.keywords} key terms). ` : '';
    openResult(app, match + (app.matchNotes || `${app.position} at ${app.company}`));
    download();
  } catch (err) {
    progress.stop(false);
    show('apply');
    button.disabled = false;
    if (err.data?.code === 'DUPLICATE') { state.busy = false; return markDuplicate(err.data.existing); }
    alertBox(err.message);
  }
  state.busy = false;
  button.disabled = false;
  button.textContent = state.existing ? 'Regenerate anyway' : 'Tailor resume';
});

$('download').addEventListener('click', () => download());
$('downloadExisting').addEventListener('click', () => state.existing && download(state.existing, $('downloadExisting')));
$('another').addEventListener('click', () => { alertBox(''); show('apply'); $('tailor').disabled = false; scan(); });

// The panel stays open while the user browses, so follow the tab they are looking at.
function follow() {
  if (!$('apply').hidden && !state.busy) { alertBox(''); scan(); }
}
chrome.tabs.onActivated.addListener(follow);
chrome.tabs.onUpdated.addListener((id, change, tab) => { if (change.status === 'complete' && tab.active) follow(); });
$('openApp').addEventListener('click', () => {
  // In development the web app runs on Vite's port; in production the API serves it.
  const url = /localhost:4000|127\.0\.0\.1:4000/.test(state.apiUrl) ? 'http://localhost:5173/applications' : state.apiUrl + '/applications';
  chrome.tabs.create({ url });
});

// ---------- boot ----------
(async () => {
  const saved = await chrome.storage.local.get(['token']);
  state.token = saved.token || '';
  if (!state.token) return show('login');
  try {
    await api('/auth/me');
    await openApply();
  } catch (e) {
    show('login');
    if (e.status !== 401) alertBox(e.message);
  }
})();
