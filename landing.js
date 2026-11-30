(() => {
  const table = JSON.parse(document.getElementById("i18n").textContent);
  // Storage throws when blocked (private mode, blocked site data): never let it stop the page.
  const get = () => { try { return localStorage.getItem("lang"); } catch (e) { return null; } };
  const set = (l) => { try { localStorage.setItem("lang", l); } catch (e) {} };
  const stored = get();
  // The offer is English first: French only when the visitor switched to it.
  const initial = ["fr", "en"].includes(stored) ? stored : "en";
  const ATTRS = ["alt", "content", "aria-label"]; // data-i18n-<attr>="key" sets that attribute
  function apply(lang) {
    const t = table[lang];
    document.documentElement.lang = lang;
    for (const el of document.querySelectorAll("[data-i18n]")) {
      if (el.dataset.i18n in t) el.textContent = t[el.dataset.i18n];
    }
    for (const a of ATTRS) {
      for (const el of document.querySelectorAll(`[data-i18n-${a}]`)) {
        const k = el.getAttribute(`data-i18n-${a}`);
        if (k in t) el.setAttribute(a, t[k]);
      }
    }
    document.getElementById("lang-toggle").textContent = lang === "fr" ? "EN" : "FR";
    set(lang);
  }
  document.getElementById("lang-toggle").addEventListener("click", () =>
    apply(document.documentElement.lang === "fr" ? "en" : "fr"));
  apply(initial);
})();

// Reveal on scroll, strictly in DOM order: when an item enters view, every
// earlier hidden item is revealed with it, so nothing appears out of order.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  const items = [...document.querySelectorAll(".rv")];
  document.documentElement.classList.add("js");
  let next = 0;
  const io = new IntersectionObserver((entries) => {
    let last = -1;
    for (const e of entries) if (e.isIntersecting) last = Math.max(last, items.indexOf(e.target));
    // stagger by 80ms, capped so a jump down the page (anchor link) never waits seconds
    for (let delay = 0; next <= last; next++, delay = Math.min(delay + 80, 400)) {
      items[next].style.transitionDelay = delay + "ms";
      items[next].classList.add("in");
      const el = items[next];
      setTimeout(() => { el.style.transitionDelay = ""; }, delay + 650); // after the 600ms reveal
      io.unobserve(items[next]);
    }
  }, { rootMargin: "0px 0px -8% 0px" });
  items.forEach((el) => io.observe(el));
})();

// Progression chart: give the line its length so CSS can draw it in when the figure reveals.
for (const path of document.querySelectorAll(".chart .draw")) {
  path.style.setProperty("--len", Math.ceil(path.getTotalLength()));
}

// Selector: one program, one payment option, one buy link. The program rides along as ?program=<id>.
(() => {
  const rows = [...document.querySelectorAll(".prow")];
  const radios = [...document.querySelectorAll("input[name=pay]")];
  const buy = document.getElementById("buy");
  let program = null;
  function withProgram(href, id) {
    if (!id) return href;
    const u = new URL(href);
    u.searchParams.set("program", id);
    return u.href;
  }
  function sync() {
    const r = radios.find((x) => x.checked) || radios[0];
    buy.dataset.plan = r.value;
    buy.setAttribute("href", withProgram(r.dataset.href, program));
  }
  function pick(id) {
    const row = rows.find((x) => x.dataset.program === id);
    if (!row) return;
    program = id;
    for (const x of rows) {
      x.setAttribute("aria-checked", String(x === row));
      x.tabIndex = x === row ? 0 : -1;
    }
    sync();
  }
  rows.forEach((row, i) => {
    row.tabIndex = i === 0 ? 0 : -1;
    row.addEventListener("click", () => pick(row.dataset.program));
    // radiogroup keys: arrows move and choose
    row.addEventListener("keydown", (e) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = rows[(i + step + rows.length) % rows.length];
      pick(next.dataset.program); next.focus();
    });
  });
  for (const r of radios) r.addEventListener("change", sync);
  const fromUrl = location.hash.match(/program=([\w-]+)/);
  if (fromUrl) pick(fromUrl[1]);
  sync();
})();

// Gallery: tabs over the four preview screens (arrow keys move between them).
(() => {
  const tabs = [...document.querySelectorAll(".thumbs [role=tab]")];
  function show(t, focus) {
    for (const x of tabs) {
      const on = x === t;
      x.setAttribute("aria-selected", String(on));
      x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute("aria-controls")).hidden = !on;
    }
    if (focus) t.focus();
  }
  const step = (d) => {
    const i = tabs.findIndex((x) => x.getAttribute("aria-selected") === "true");
    show(tabs[(i + d + tabs.length) % tabs.length]);
  };
  document.querySelector(".pv-nav.prev").addEventListener("click", () => step(-1));
  document.querySelector(".pv-nav.next").addEventListener("click", () => step(1));
  // a horizontal swipe on the phone moves between screens; a vertical one still scrolls
  const stage = document.querySelector(".stage");
  let x0 = null, y0 = null;
  stage.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  stage.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    x0 = null;
  }, { passive: true });
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => show(t));
    t.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) { e.preventDefault(); show(tabs[(i + step + tabs.length) % tabs.length], true); }
      if (e.key === "Home") { e.preventDefault(); show(tabs[0], true); }
      if (e.key === "End") { e.preventDefault(); show(tabs[tabs.length - 1], true); }
    });
  });
})();

// Header: soft shadow once the page scrolls; burger opens the menu below 1100px, any link closes it.
(() => {
  const nav = document.getElementById("nav");
  const burger = document.getElementById("burger");
  const onScroll = () => nav.classList.toggle("solid", scrollY > 40);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  const setOpen = (open) => { nav.classList.toggle("open", open); burger.setAttribute("aria-expanded", String(open)); };
  burger.addEventListener("click", () => setOpen(!nav.classList.contains("open")));
  for (const a of nav.querySelectorAll(".menu a, .nav-cta")) a.addEventListener("click", () => setOpen(false));
  addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
})();

// Logo: spread the sub-brand letters so the line under "Hybrid Method" is exactly as wide.
(() => {
  function fit() {
    for (const w of document.querySelectorAll(".wm")) {
      const m = w.querySelector(".wm-main"), s = w.querySelector(".wm-sub");
      s.style.letterSpacing = "0"; s.style.marginRight = "0";
      const n = s.textContent.length;
      const ls = (m.getBoundingClientRect().width - s.getBoundingClientRect().width) / (n - 1);
      s.style.letterSpacing = ls + "px"; s.style.marginRight = -ls + "px"; // trailing space after the last letter
    }
  }
  document.getElementById("lang-toggle").addEventListener("click", fit);
  addEventListener("resize", fit);
  document.fonts.ready.then(fit);
  fit();
})();
