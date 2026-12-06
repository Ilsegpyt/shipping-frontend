/* FCL UI golden-master — injected into the running app (served by ui-receiver.mjs at /harness.js).
 * Classic script (not a module). Usage from the browser tool, on a page that is NOT the FCL screen (e.g. /profile):
 *   await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'http://127.0.0.1:5299/harness.js'; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
 *   await __fcl.init('record')   // first time ("before"): real backend, records every FCL request + response
 *   await __fcl.init('replay')   // after the split: answers FCL requests from the "before" recording, sends nothing
 *   await __fcl.runAll({ writes: false })   // then: node scripts/fcl-harness/ui-compare.mjs
 * In replay mode no FCL request reaches the backend (writes included); other app requests (auth, notifications) still do.
 */
(() => {
  if (window.__fcl) return;
  const RECV = 'http://127.0.0.1:5299';
  const FCL_URL = /\/api\/(operations|fcl-approvals|fcl-suggestions)(\/|\?|$)/i;
  const STORAGE_KEYS = /ocean|fcl|transport|draft|operation|pair|dash|lang|entry/i;
  const LOOKUPS_CACHE_KEY = 'operations_lookups_cache_v7_port_terminals';
  const RealDate = Date;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const H = {
    mode: null, fixedNow: null, seq: 0, pending: 0, lastNet: 0, lastDom: 0, current: '-',
    net: [], queue: {}, snaps: [], errors: [], side: [], storage: null,
    // one-shot fake answers ({ re, status, response }), same in record and replay; never reach the backend.
    // Used for states a single user cannot produce for real (e.g. "locked by another user" on save).
    // { re, patch: (text) => text } instead lets the request run (real in record, recorded in replay) and only changes
    // the answer the app sees; the raw answer is what gets recorded.
    fakes: [],
  };

  // ---------- helpers --------------------------------------------------------------------------
  const normUrl = (u) => {
    const x = new URL(u, location.origin);
    const q = [...x.searchParams].sort(([a, b], [c, d]) => (a + b).localeCompare(c + d));
    return x.pathname + (q.length ? `?${new URLSearchParams(q)}` : '');
  };
  const parseBody = (b) => {
    if (b == null) return null;
    if (typeof b === 'string') { try { return JSON.parse(b); } catch { return b; } }
    if (b instanceof FormData) return { $formData: [...b.keys()] };
    return { $type: Object.prototype.toString.call(b) };
  };
  const sha = async (buf) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 16);

  // ---------- frozen clock ---------------------------------------------------------------------
  function FakeDate(...a) {
    if (!new.target) return new RealDate(H.fixedNow).toString();
    return a.length ? new RealDate(...a) : new RealDate(H.fixedNow);
  }
  FakeDate.prototype = RealDate.prototype;
  FakeDate.now = () => H.fixedNow;
  FakeDate.UTC = RealDate.UTC;
  FakeDate.parse = RealDate.parse;

  // ---------- XHR record / replay (axios uses XHR in the browser) -----------------------------
  const XO = XMLHttpRequest.prototype.open;
  const RAW_TEXT = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, 'responseText').get;
  const XS = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__fcl = { method: String(method).toUpperCase(), url: String(url) };
    return XO.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (body) {
    const info = this.__fcl;
    if (!H.mode || !info || !FCL_URL.test(info.url)) return XS.call(this, body);
    const key = `${info.method} ${normUrl(info.url)}`;
    const entry = { seq: ++H.seq, scenario: H.current, key, body: parseBody(body) };
    H.net.push(entry);
    H.pending++;
    const fakeIdx = H.fakes.findIndex((f) => f.re.test(key));
    const fake0 = fakeIdx >= 0 ? H.fakes.splice(fakeIdx, 1)[0] : null;
    const patch = fake0 && fake0.patch ? fake0.patch : null;
    const fake = fake0 && !fake0.patch ? fake0 : null;
    if (patch) entry.patched = true;
    if (fake) {
      entry.faked = true; entry.status = fake.status; entry.response = fake.response;
      const xhr = this;
      setTimeout(() => {
        const def = (k, v) => Object.defineProperty(xhr, k, { value: v, configurable: true });
        def('readyState', 4); def('status', fake.status); def('statusText', 'Fake');
        def('responseText', fake.response); def('response', fake.response); def('responseURL', info.url);
        xhr.getAllResponseHeaders = () => 'content-type: application/json; charset=utf-8\r\n';
        xhr.getResponseHeader = (n) => (/content-type/i.test(n) ? 'application/json; charset=utf-8' : null);
        xhr.dispatchEvent(new Event('readystatechange'));
        xhr.dispatchEvent(new ProgressEvent('load'));
        xhr.dispatchEvent(new ProgressEvent('loadend'));
        H.pending--; H.lastNet = performance.now();
      }, 5);
      return undefined;
    }
    if (H.mode === 'record') {
      if (patch) {
        for (const k of ['responseText', 'response']) Object.defineProperty(this, k, { configurable: true, get() { return patch(RAW_TEXT.call(this)); } });
      }
      this.addEventListener('loadend', () => {
        entry.status = this.status;
        entry.response = RAW_TEXT.call(this);
        H.pending--; H.lastNet = performance.now();
      });
      return XS.call(this, body);
    }
    const q = H.queue[key];
    const rec = q && q.length ? (q.length > 1 ? q.shift() : q[0]) : null;
    entry.replayed = !!rec;
    entry.status = rec ? rec.status : 599;
    const xhr = this;
    setTimeout(() => {
      const raw = rec ? rec.response : '{"error":"not recorded in before snapshot"}';
      const text = rec && patch ? patch(raw) : raw;
      const def = (k, v) => Object.defineProperty(xhr, k, { value: v, configurable: true });
      def('readyState', 4); def('status', entry.status); def('statusText', rec ? 'OK' : 'Not Recorded');
      def('responseText', text); def('response', text); def('responseURL', info.url);
      xhr.getAllResponseHeaders = () => 'content-type: application/json; charset=utf-8\r\n';
      xhr.getResponseHeader = (n) => (/content-type/i.test(n) ? 'application/json; charset=utf-8' : null);
      xhr.dispatchEvent(new Event('readystatechange'));
      xhr.dispatchEvent(new ProgressEvent('load'));
      xhr.dispatchEvent(new ProgressEvent('loadend'));
      H.pending--; H.lastNet = performance.now();
    }, 5);
  };

  // ---------- side effects: downloads, clipboard, mailto / window.open --------------------------
  const blobs = new Map();
  const realCreate = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (obj) => { const u = realCreate(obj); if (obj instanceof Blob) blobs.set(u, obj); return u; };
  const realClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!H.mode) return realClick.call(this);
    const href = this.href || '';
    if (href.startsWith('blob:') && blobs.has(href)) {
      const b = blobs.get(href);
      const rec = { scenario: H.current, kind: 'download', name: this.download || '', size: b.size, type: b.type };
      H.side.push(rec);
      b.arrayBuffer().then(sha).then((h) => { rec.sha = h; });
      return undefined; // do not save files on the user's disk
    }
    if (href.startsWith('mailto:')) { H.side.push({ scenario: H.current, kind: 'mailto', href: decodeURIComponent(href).slice(0, 4000) }); return undefined; }
    return realClick.call(this);
  };
  const realOpen = window.open;
  window.open = (...a) => { if (!H.mode) return realOpen(...a); H.side.push({ scenario: H.current, kind: 'window.open', url: String(a[0] || '').slice(0, 4000) }); return null; };
  if (navigator.clipboard) {
    const wt = navigator.clipboard.writeText?.bind(navigator.clipboard);
    navigator.clipboard.writeText = async (t) => { if (H.mode) { H.side.push({ scenario: H.current, kind: 'clipboard', text: String(t).slice(0, 20000) }); return undefined; } return wt(t); };
    navigator.clipboard.write = async () => { if (H.mode) H.side.push({ scenario: H.current, kind: 'clipboard-rich' }); };
  }

  new MutationObserver(() => { H.lastDom = performance.now(); }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true });

  // ---------- storage --------------------------------------------------------------------------
  const pickStorage = (st) => Object.fromEntries(Object.keys(st).filter((k) => STORAGE_KEYS.test(k) && k !== LOOKUPS_CACHE_KEY).map((k) => [k, st.getItem(k)]));
  const restoreStorage = (st, saved) => {
    Object.keys(st).filter((k) => STORAGE_KEYS.test(k)).forEach((k) => st.removeItem(k));
    Object.entries(saved || {}).forEach(([k, v]) => st.setItem(k, v));
  };

  // ---------- public API -----------------------------------------------------------------------
  const api = {
    H,
    async init(mode) {
      if (!['record', 'replay'].includes(mode)) throw new Error('mode must be record or replay');
      if (/\/(transport|ocean-transport)/.test(location.pathname)) throw new Error('Start from a non-FCL page (e.g. /profile) after a full reload');
      if (mode === 'record') {
        H.fixedNow = Math.floor(RealDate.now() / 60000) * 60000;
        H.storage = { local: pickStorage(localStorage), session: pickStorage(sessionStorage) };
      } else {
        const r = await fetch(`${RECV}/snap/before/ui-network`);
        if (!r.ok) throw new Error('No before/ui-network.json — record first');
        const rec = await r.json();
        H.fixedNow = rec.fixedNow;
        H.storage = rec.storage;
        rec.net.forEach((e) => { if (!e.faked) (H.queue[e.key] ??= []).push(e); });
      }
      restoreStorage(localStorage, H.storage.local);
      restoreStorage(sessionStorage, H.storage.session);
      sessionStorage.removeItem(LOOKUPS_CACHE_KEY);
      window.Date = FakeDate;
      H.mode = mode;
      return { mode, fixedNow: new RealDate(H.fixedNow).toISOString(), queued: Object.keys(H.queue).length };
    },
    async go(path) {
      history.pushState({}, '', path);
      dispatchEvent(new PopStateEvent('popstate', { state: {} }));
      await api.idle();
    },
    async idle(maxMs = 25000) {
      const t0 = performance.now();
      await sleep(150);
      while (performance.now() - t0 < maxMs) {
        const now = performance.now();
        if (H.pending === 0 && now - H.lastNet > 500 && now - H.lastDom > 400) return true;
        await sleep(100);
      }
      H.errors.push({ scenario: H.current, error: `idle timeout (${H.pending} pending)` });
      return false;
    },
    visible: (el) => !!(el && el.offsetParent !== null && el.getClientRects().length),
    find(text, { sel = 'button,[role=button],a,[role=tab],label,summary', nth = 0, exact = true, starts = false, within = document } = {}) {
      const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
      const all = [...within.querySelectorAll(sel)].filter(api.visible);
      const hits = all.filter((el) => {
        const t = norm(el.innerText || el.getAttribute('title') || el.getAttribute('aria-label'));
        const tt = norm(el.getAttribute('title'));
        if (starts) return t.startsWith(text) || tt.startsWith(text);
        return exact ? (t === text || tt === text) : (t.includes(text) || tt.includes(text));
      });
      return hits[nth] || null;
    },
    async click(text, opts = {}) {
      const el = typeof text === 'string' ? api.find(text, opts) : text;
      if (!el) throw new Error(`not found: ${typeof text === 'string' ? text : '(element)'}`);
      el.scrollIntoView({ block: 'center' });
      el.click();
      await api.idle();
      return true;
    },
    async type(el, value) {
      if (typeof el === 'string') el = document.querySelector(el);
      if (!el) throw new Error('input not found');
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(900); // let search / rule debounces fire before waiting for the network
      await api.idle();
    },
    text(root) {
      const r = root || document.querySelector('main') || document.body;
      return (r.innerText || '').split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
    },
    overlays() {
      // modals / drawers / toasts: outermost visible position:fixed elements (sidebar excluded: it has no fixed ancestor check issue)
      const shown = (el) => el.getClientRects().length && (!el.checkVisibility || el.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
      const fixed = [...document.querySelectorAll('body *')].filter((el) => getComputedStyle(el).position === 'fixed' && shown(el));
      // the app shell (sidebar / nav) is position:fixed at some window widths: never part of FCL behavior
      const isShell = (el) => el.matches('aside, nav, [role=navigation], [role=complementary]') || !!el.querySelector('nav, [role=navigation]');
      const top = fixed.filter((el) => !isShell(el) && !fixed.some((o) => o !== el && o.contains(el)));
      return top.map((el) => api.text(el)).filter((t) => t && t.length > 2).join('\n---\n');
    },
    snap(label, extra = {}) {
      const start = H.snaps.length ? H.snaps[H.snaps.length - 1].seqEnd : 0;
      const reqs = H.net.filter((e) => e.seq > start).map((e) => ({ key: e.key, body: e.body, status: e.status }));
      H.snaps.push({ scenario: H.current, label, url: location.pathname + location.search, text: api.text(), overlays: api.overlays(), requests: reqs, seqEnd: H.seq, ...extra });
      return { label, lines: H.snaps[H.snaps.length - 1].text.split('\n').length, requests: reqs.length };
    },
    async runAll({ writes = false, only = null } = {}) {
      const list = (window.__fclScenarios || []).filter((s) => (!s.write || writes) && (!only || only.includes(s.id)));
      for (const s of list) {
        H.current = s.id;
        try { await s.run(api); } catch (e) { H.errors.push({ scenario: s.id, error: String(e.message || e) }); api.snap(`${s.id}:ERROR`); }
      }
      H.current = '-';
      await sleep(300); // let download hashes settle
      return { ran: list.map((s) => s.id), snaps: H.snaps.length, errors: H.errors, side: H.side.length, unrecorded: H.net.filter((e) => e.replayed === false).length };
    },
    async save(phase) {
      const post = (name, data) => fetch(`${RECV}/save/${phase}/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then((r) => r.json());
      // ONE request carrying every file: Vite reloads the page as soon as a snapshot file appears on disk,
      // so a second request would be cut off.
      const files = {
        'ui-scenarios': {
          mode: H.mode, fixedNow: H.fixedNow, snaps: H.snaps.map(({ seqEnd, ...s }) => s), side: H.side, errors: H.errors,
          requests: H.net.map((e) => ({ seq: e.seq, scenario: e.scenario, key: e.key, body: e.body, status: e.status, replayed: e.replayed })),
        },
      };
      if (H.mode === 'record') files['ui-network'] = { fixedNow: H.fixedNow, storage: H.storage, net: H.net };
      return post('bundle', { $files: files });
    },
  };
  api.select = async (el, value) => {
    if (!el) throw new Error('select not found');
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new Event('change', { bubbles: true }));
    await api.idle();
  };
  // SearchableSelect: open by its title (= placeholder), type a query, click the first option
  api.pick = async (title, query, within = document) => {
    const trig = within.querySelector(`div[title="${title}"]`);
    if (!trig) throw new Error(`dropdown not found: ${title}`);
    trig.click(); await sleep(300);
    const inp = document.querySelector('input[placeholder="Type to search..."]');
    if (!inp) throw new Error(`dropdown did not open: ${title}`);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, query);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(400);
    const box = inp.closest('.fixed') || document;
    const opt = [...box.querySelectorAll('.cursor-pointer')].find((d) => d !== inp && d.innerText.trim() && !d.contains(inp));
    if (!opt) throw new Error(`no option for "${query}" in ${title}`);
    opt.click();
    await api.idle();
    return opt.innerText.trim();
  };
  // typed date / time inputs commit on blur
  api.typeCommit = async (el, value) => {
    if (!el) throw new Error('input not found');
    el.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.blur();
    await api.idle();
  };
  // remount the FCL page from scratch (via /profile) so every scenario starts from the same state
  api.waitFor = async (pred, what, maxMs = 30000) => {
    const t0 = performance.now();
    while (performance.now() - t0 < maxMs) { try { if (pred()) return true; } catch { /* not yet */ } await sleep(150); }
    throw new Error(`timeout waiting for ${what}`);
  };
  // the FCL page is lazy-loaded, so "network quiet" alone is not enough: wait for a marker of the page too
  const READY = {
    '/transport/entry': () => document.querySelector('input[placeholder^="Search by Shipment"]') && document.querySelectorAll('main tbody tr').length > 0,
    '/transport/dashboard': () => api.find('Save PDF'),
    '/profile': () => !document.querySelector('input[placeholder^="Search by Shipment"]') && !api.find('Save PDF'),
  };
  api.fresh = async (path = '/transport/entry') => {
    await api.go('/profile'); await api.waitFor(READY['/profile'], '/profile');
    await api.go(path); await api.waitFor(READY[path], path); await api.idle();
  };
  window.__fcl = api;

  // ================================ SCENARIOS ==================================================
  // ids match the "UI" column of docs/fcl-behavior-map.md. write:true = changes data (record only with the user's OK).
  const rulesBar = () => {
    const b = api.find('Rule');
    if (!b) throw new Error('rules toolbar not found');
    return b.closest('div').parentElement;
  };
  const searchBox = () => document.querySelector('input[placeholder^="Search by Shipment"]');
  window.__fclScenarios = [
    { id: 'S1', title: 'Open Data Entry (Import tab)', run: async (h) => { await h.fresh(); h.snap('import-loaded'); } },
    { id: 'S2', title: 'Search box', run: async (h) => {
      await h.fresh();
      await h.type(searchBox(), 'MSC'); await h.idle(); h.snap('search-MSC');
      await h.type(searchBox(), ''); h.snap('search-cleared');
    } },
    { id: 'S3', title: 'Rules toolbar + sort + clear', run: async (h) => {
      await h.fresh();
      let sels = rulesBar().querySelectorAll('select');
      await h.select(sels[0], 'cntr'); // text rule (Shipping Line etc. are dropdown facets)
      await h.type(rulesBar().querySelector('input[placeholder="Value"]'), 'U'); await h.idle();
      h.snap('rule-cntr-U');
      sels = rulesBar().querySelectorAll('select');
      await h.select(sels[sels.length - 2], 'cntr');
      sels = rulesBar().querySelectorAll('select');
      await h.select(sels[sels.length - 1], 'desc');
      h.snap('rule-plus-sort-cntr-desc');
      await h.click('Clear'); h.snap('rules-cleared');
    } },
    { id: 'S4', title: 'Paging next / previous', run: async (h) => {
      await h.fresh(); await h.click('›'); h.snap('page-2'); await h.click('‹'); h.snap('page-1-again');
    } },
    { id: 'S5', title: 'Export tab', run: async (h) => { await h.fresh(); await h.click('↑ Export', { starts: true }); h.snap('export-tab'); } },
    { id: 'S5b', title: 'Delivered archive + details', run: async (h) => {
      await h.fresh(); await h.click('Delivered shipments', { starts: true }); h.snap('delivered-tab');
      await h.click('View Full Operation Details'); h.snap('delivered-details');
    } },
    { id: 'S5c', title: 'Inactive archive + details', run: async (h) => {
      await h.fresh(); await h.click('Inactive', { starts: true }); h.snap('inactive-tab');
      await h.click('View Full Operation Details'); h.snap('inactive-details');
    } },
    { id: 'S6', title: 'FCL recommendations tab', run: async (h) => { await h.fresh(); await h.click('FCL Recommendations', { starts: true }); h.snap('fcl-tab'); } },
    { id: 'S6b', title: 'Customs suggestions tab', run: async (h) => { await h.fresh(); await h.click('Customs Suggestions', { starts: true }); h.snap('customs-tab'); } },
    { id: 'S7', title: 'Status history of first row', run: async (h) => { await h.fresh(); await h.click('Status History Timeline'); h.snap('status-history'); } },
    { id: 'S13', title: 'Save as Excel modal + download', run: async (h) => {
      await h.fresh(); await h.click('Save as Excel'); h.snap('excel-modal');
      await h.click('Download Excel'); await h.idle(); h.snap('excel-downloaded');
    } },
    { id: 'S13b', title: 'Email it modal', run: async (h) => { await h.fresh(); await h.click('Email it'); h.snap('email-modal'); } },
    { id: 'S10', title: 'Create form: submit empty (validation)', run: async (h) => { await h.fresh(); await h.click('Create operation'); h.snap('create-empty-validation'); } },
    { id: 'S9', title: 'Switch to Arabic', run: async (h) => { await h.fresh(); await h.click('عربي'); h.snap('arabic'); } },
    { id: 'S8', title: 'Dashboard view Import / Export', run: async (h) => {
      await h.fresh(); await h.click('View Dashboard'); await h.waitFor(() => h.find('Save PDF'), 'dashboard'); await h.idle(); h.snap('dashboard-from-entry');
      await h.fresh('/transport/dashboard'); h.snap('dashboard-route');
      await h.click('Export', { starts: true }); h.snap('dashboard-export');
    } },

    // ---- write scenarios (one test shipment: create -> edit & save -> delete). Approved by the user 2026-12-03.
    { id: 'S11', write: true, title: 'Create a test Import shipment', run: async (h) => {
      await h.fresh();
      const form = document.querySelector('input[placeholder="HUSG50003700"]').closest('form');
      await h.type(form.querySelector('input[placeholder="HUSG50003700"]'), testBl());
      await h.pick('-- Select Client --', 'ABC', form);
      await h.pick('-- Select Shipping Line --', 'Admiral', form);
      await h.pick('-- Select Destination --', '6TH', form);
      await h.pick('-- Select Port (POD) --', 'Alexandria', form);
      const dates = form.querySelectorAll('input[placeholder="DD-MMM-YYYY (e.g. 1/11)"]');
      await h.typeCommit(dates[0], '25/12/2026');
      await h.typeCommit(dates[1], '20/12/2026');
      await h.typeCommit(form.querySelector('input[placeholder="HH:mm (e.g. 8 or 10p)"]'), '10:00');
      await h.type(form.querySelector('input[type=number]'), '2');
      h.snap('create-filled');
      await h.click('Create operation'); await h.idle(); h.snap('created');
    } },
    { id: 'S12', write: true, title: 'Edit + save the test shipment', run: async (h) => {
      await h.fresh();
      await h.type(searchBox(), testBl()); h.snap('test-found');
      await h.click('Edit'); h.snap('editing');
      await h.typeCommit(document.querySelector('main tbody input[placeholder="010..."]'), '01000000000');
      await h.click('Save'); await h.idle(); h.snap('saved');
    } },
    // ---- more write scenarios on the same test shipment (approved by the user 2026-12-03). Must stay before S14.
    { id: 'S15', write: true, title: "Merge 2x20' (same truck on two 20' containers) + save", run: async (h) => {
      await openTest(h); await h.click('Edit');
      const sizes = () => [...document.querySelectorAll('main tbody select[title^="نوع ومقاس"]')];
      await h.select(sizes()[0], 'DryStandard20'); await h.select(sizes()[1], 'DryStandard20');
      await h.click('Save'); await h.idle(); h.snap('sizes-20-saved'); await noToast(h);
      await h.click('Edit');
      const cars = [...document.querySelectorAll('main tbody input[placeholder="رقم السيارة..."]')];
      await h.typeCommit(cars[0], 'TST5678'); await blurOut(h, cars[0]);
      await h.typeCommit(cars[1], 'TST5678'); await blurOut(h, cars[1]);
      h.snap('merge-prompt');
      await h.click('Yes, Merge Together', { exact: false }); h.snap('merged'); await noToast(h);
      await h.click('Save'); await h.idle(); h.snap('merged-saved');
    } },
    { id: 'S16', write: true, title: 'Container update (append-only updates modal)', run: async (h) => {
      await openTest(h);
      document.querySelector('main tbody div[title^="انقر لفتح وإضافة التحديثات"]').click(); await h.idle();
      h.snap('updates-modal');
      await h.type(document.querySelector('input[placeholder="Type the update and press Enter..."]'), 'FCL harness test update');
      await h.click('+ Add update'); await h.idle(); h.snap('update-added');
    } },
    { id: 'S19', write: true, title: 'Details drawer: pick a container, add an update (merged pair -> partner too), close', run: async (h) => {
      await openTest(h);
      document.querySelector('main tbody div[title="Click to view shipment details & add update"]').click(); await h.idle();
      h.snap('drawer-open');
      const pick = [...document.querySelectorAll('div')].find((d) => d.innerText?.trim() === 'Select one container first to write an update:');
      await h.click(pick.nextElementSibling.querySelector('button')); h.snap('drawer-container-selected');
      await h.type(document.querySelector('input[placeholder="Type the update and press Enter..."]'), 'FCL harness drawer update');
      await h.click('+ Add update'); await h.idle(); h.snap('drawer-update-added');
      await h.click('Close', { sel: 'button' }); await h.idle(); h.snap('drawer-closed');
    } },
    { id: 'S20', write: true, title: "Unmerge the 2x20' pair (blocked outside edit, then in edit) + column merge toggle + save", run: async (h) => {
      await openTest(h);
      await h.click('Enable edit mode first to unmerge', { sel: 'main tbody button' }); h.snap('unmerge-needs-edit'); await noToast(h);
      await h.click('Edit');
      await h.click('Unmerge', { sel: 'main tbody button' }); h.snap('unmerged'); await noToast(h);
      const colBtn = () => document.querySelector('main tbody button.unmerge-btn');
      await h.click(colBtn()); h.snap('column-merge-toggled');
      await h.click(colBtn()); h.snap('column-merge-toggled-back');
      await h.click('Save'); await h.idle(); h.snap('unmerge-saved'); await noToast(h);
    } },
    { id: 'S17', write: true, title: 'Save hits "locked by another user" (fake 409) -> conflict modal, draft, restore draft', run: async (h) => {
      await openTest(h); await h.click('Edit');
      await h.typeCommit(document.querySelector('main tbody input[placeholder="010..."]'), '01111111111');
      H.fakes.push({ re: /^PUT \/api\/operations\/[^/?]+\/(import|export)$/, status: 409, response: '{"message":"Operation is locked by another user (FCL harness)"}' });
      await h.click('Save'); await h.idle(); h.snap('conflict-modal');
      await h.click('Close and refresh', { exact: false }); await h.idle(); h.snap('conflict-closed'); await noToast(h);
      await openTest(h); await h.click('Edit'); h.snap('draft-available');
      await h.click('Restore Draft', { exact: false }); await h.idle(); h.snap('draft-restored'); await noToast(h);
      await h.click('Cancel'); await h.idle(); h.snap('edit-cancelled');
    } },
    { id: 'S18', write: true, title: 'Status -> Delivered, then Reopen from the Delivered archive', run: async (h) => {
      await openTest(h);
      document.querySelector('main tbody button[title="Change status"]').click(); await h.idle();
      await h.click('Delivered', { exact: false, sel: 'main tbody button' }); await h.idle(); h.snap('delivered'); await noToast(h);
      await h.fresh(); await h.click('Delivered shipments', { starts: true });
      await h.type(searchBox(), testBl()); await h.idle(); h.snap('in-delivered-archive');
      await h.click('Reopen', { exact: false, sel: 'main button' }); await h.idle(); h.snap('reopen-modal');
      const ta = document.querySelector('textarea[placeholder^="Please specify the exact operational reason"]');
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, 'FCL harness reopen test');
      ta.dispatchEvent(new Event('input', { bubbles: true })); await h.idle();
      await h.click('Confirm Reopen', { exact: false }); await h.idle(); h.snap('reopened');
    } },
    { id: 'S21', write: true, title: 'Locked by another user (patched list answer): check & edit refused (fake 409), Take Over, edit + save', run: async (h) => {
      // the search answer for the test shipment is changed so the row looks locked by someone else, at the frozen clock time
      H.fakes.push({ re: /^GET \/api\/operations\?.*search=FCLTEST/, patch: lockedByOther });
      await openTest(h); h.snap('locked-by-other');
      H.fakes.push({ re: /^POST \/api\/operations\/[^/?]+\/lock$/, status: 409, response: '{"message":"Operation is locked by another user (FCL harness)","lockedByName":"FCL Harness Other User"}' });
      await h.click(document.querySelector('main tbody button[title^="Locked. Click to check"]')); await h.idle(); h.snap('check-still-locked'); await noToast(h);
      await h.click(document.querySelector('main tbody button[title="Take over lock as manager"]')); await h.idle(); h.snap('taken-over-editing'); await noToast(h);
      await h.typeCommit(document.querySelector('main tbody input[placeholder="010..."]'), '01222222222');
      await h.click('Save'); await h.idle(); h.snap('taken-over-saved'); await noToast(h);
    } },
    { id: 'S14', write: true, title: 'Delete the test shipment (soft delete -> Inactive)', run: async (h) => {
      await h.fresh();
      await h.type(searchBox(), testBl());
      await h.click('Delete'); h.snap('delete-modal');
      await h.click('Yes, Delete Shipment'); await h.idle(); h.snap('deleted');
    } },
  ];
  // open the Import tab filtered to the test shipment
  async function openTest(h) { await h.fresh(); await h.type(searchBox(), testBl()); await h.idle(); }
  // toasts live 4 s of real time: wait them out so record and replay snapshots do not depend on speed.
  // If the Browser pane is hidden, Chrome throttles timers (up to ~1 min), so allow a long wait.
  async function noToast(h) {
    await h.waitFor(() => !/(^|---\n)(SUCCESS|NOTICE|ERROR|WARNING|INFO)\n/.test(h.overlays()), 'toast to close', 75000); // hidden pane: browser may delay timers up to ~1 min
  }
  // el.blur() fires no event while the browser window is unfocused: send the focusout React listens to
  async function blurOut(h, el) { el.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); await h.idle(); }
  // S21: mark every operation in a list answer as locked by another user, locked "now" (frozen clock)
  function lockedByOther(text) {
    try {
      const j = JSON.parse(text);
      for (const op of j.items || []) {
        op.lockedByUserId = 'fcl-harness-other-user';
        op.lockedByName = 'FCL Harness Other User';
        op.lockedAtUtc = new Date(H.fixedNow).toISOString();
      }
      return JSON.stringify(j);
    } catch { return text; }
  }
  // same value in record and replay (both use the recorded frozen clock)
  function testBl() { return `FCLTEST${(H.fixedNow / 60000).toString(36).toUpperCase()}`; }
})();
