(() => {
  const table = JSON.parse(document.getElementById("i18n").textContent);
  // Storage throws when blocked (private mode, blocked site data): never let it stop the page.
  const get = () => { try { return localStorage.getItem("lang"); } catch (e) { return null; } };
  const set = (l) => { try { localStorage.setItem("lang", l); } catch (e) {} };
  const stored = get();
  const initial = ["fr", "en"].includes(stored) ? stored : (navigator.language.startsWith("fr") ? "fr" : "en");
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
  const cards = [...document.querySelectorAll("[data-program]")];
  const radios = [...document.querySelectorAll("input[name=pay]")];
  const buy = document.getElementById("buy");
  const chosen = document.querySelector(".chosen");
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
  // the face you can't see is inert: no focus, no clicks, nothing read out
  function face(card, flipped) {
    card.classList.toggle("flipped", flipped);
    card.querySelector(".front").inert = flipped;
    card.querySelector(".back").inert = !flipped;
  }
  function pick(id) {
    const card = cards.find((c) => c.dataset.program === id);
    if (!card) return;
    program = id;
    for (const c of cards) {
      c.classList.toggle("sel", c === card);
      for (const b of c.querySelectorAll(".pick")) b.setAttribute("aria-pressed", String(c === card));
    }
    chosen.querySelector(".none").hidden = true;
    chosen.querySelector(".some").hidden = false;
    document.getElementById("chosen-name").textContent = card.querySelector("h3").textContent;
    sync();
  }
  for (const c of cards) {
    face(c, false);
    c.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (btn && btn.classList.contains("pick")) return pick(c.dataset.program);
      if (btn) { // Details / Back: flip only, focus follows to the face now showing
        const flip = !c.classList.contains("flipped");
        face(c, flip);
        c.querySelector(flip ? ".back .more" : ".front .more").focus({ preventScroll: true });
        return;
      }
      // a tap on the card itself chooses it and turns it over
      pick(c.dataset.program);
      for (const o of cards) if (o !== c) face(o, false);
      face(c, !c.classList.contains("flipped"));
    });
  }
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
