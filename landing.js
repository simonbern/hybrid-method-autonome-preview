(() => {
  const table = JSON.parse(document.getElementById("i18n").textContent);
  // Storage throws when blocked (private mode, blocked site data): never let it stop the page.
  const get = () => { try { return localStorage.getItem("hm_lang"); } catch (e) { return null; } };
  const set = (l) => { try { localStorage.setItem("hm_lang", l); } catch (e) {} };
  const stored = get();
  // The offer is English first: French only when the visitor switched to it.
  const initial = ["fr", "en"].includes(stored) ? stored : "en";
  const ATTRS = ["alt", "content", "aria-label", "placeholder"]; // data-i18n-<attr>="key" sets that attribute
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

  // Theme: the inline script in <head> already set data-theme before paint (stored choice, else the OS).
  // The button flips it and remembers it; with no stored choice the page follows an OS change.
  const html = document.documentElement, btn = document.getElementById("theme-toggle");
  const os = matchMedia("(prefers-color-scheme: dark)");
  const savedTheme = () => { try { return localStorage.getItem("hm_theme"); } catch (e) { return null; } };
  function theme(t) {
    html.dataset.theme = t;
    // the label names what a press does; data-i18n-aria-label lets a language switch re-translate it
    const key = t === "dark" ? "theme_light" : "theme_dark";
    btn.dataset.i18nAriaLabel = key;
    btn.setAttribute("aria-label", table[html.lang === "fr" ? "fr" : "en"][key]);
  }
  btn.addEventListener("click", () => {
    const t = html.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("hm_theme", t); } catch (e) {}
    theme(t);
  });
  os.addEventListener("change", (e) => { if (!["dark", "light"].includes(savedTheme())) theme(e.matches ? "dark" : "light"); });
  theme(html.dataset.theme === "dark" ? "dark" : "light");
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
    document.getElementById("trial-note").dataset.plan = r.value;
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
  // The phone turns a full circle in the direction of travel; the screen changes
  // while its back faces us (halfway), so it comes round showing the new one.
  const spin = document.querySelector(".spin");
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  let swap = null;
  function go(t, dir, focus) {
    if (swap) { clearTimeout(swap); swap = null; spin.className = "spin"; } // a new switch cuts the old one short
    if (still() || !dir) { show(t, focus); return; }
    spin.className = "spin " + (dir > 0 ? "turn-next" : "turn-prev");
    if (focus) t.focus();
    swap = setTimeout(() => { swap = null; show(t); }, 400); // the halfway point of the 800 ms turn
  }
  spin.addEventListener("animationend", () => { spin.className = "spin"; });
  const current = () => tabs.findIndex((x) => x.getAttribute("aria-selected") === "true");
  const step = (d) => {
    go(tabs[(current() + d + tabs.length) % tabs.length], d);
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
    t.addEventListener("click", () => { const c = current(); go(t, Math.sign(i - c)); });
    t.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) { e.preventDefault(); go(tabs[(i + step + tabs.length) % tabs.length], step, true); }
      if (e.key === "Home") { e.preventDefault(); go(tabs[0], -1, true); }
      if (e.key === "End") { e.preventDefault(); go(tabs[tabs.length - 1], 1, true); }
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

// Free-week popup: after 60 s, or on desktop exit intent after 8 s, once per visitor,
// never for someone who clicked a checkout link. The success view only after a 2xx.
(() => {
  const OPEN_AFTER = 60000, EXIT_AFTER = 8000, SEEN = "lead_seen", BUYER = "lead_buyer";
  const table = JSON.parse(document.getElementById("i18n").textContent);
  const root = document.getElementById("lead");
  const card = root.querySelector(".lead-card");
  const form = document.getElementById("lead-form");
  const email = document.getElementById("lead-email");
  const err = document.getElementById("lead-err");
  const btn = form.querySelector(".lead-btn");
  const label = btn.querySelector("span");
  const pdf = document.getElementById("lead-pdf");
  const nav = document.getElementById("nav");
  const trial = document.getElementById("lead-trial");
  const alt = document.getElementById("lead-alt");
  const start = Date.now();
  const flags = {}; // this visit, for when storage is blocked
  const get = (k) => { try { return flags[k] || localStorage.getItem(k); } catch (e) { return flags[k]; } };
  const set = (k) => { flags[k] = "1"; try { localStorage.setItem(k, "1"); } catch (e) {} };
  const lang = () => (document.documentElement.lang === "fr" ? "fr" : "en");
  let opener = null;

  document.addEventListener("click", (e) => {
    if (e.target.closest('#buy, a[href*="whop.com"]')) set(BUYER);
  }, true);

  function canOpen() {
    return root.hidden && !get(SEEN) && !get(BUYER) && !nav.classList.contains("open");
  }
  function open() {
    if (!canOpen()) return false;
    set(SEEN);
    opener = document.activeElement;
    // the trial button goes to the same checkout as the page: plan and program included
    trial.setAttribute("href", document.getElementById("buy").getAttribute("href"));
    root.hidden = false;
    document.documentElement.classList.add("lead-open");
    // A phone keyboard would cover the sheet: focus the dialog there, the field on desktop.
    // focusVisible: false keeps the ring for keyboard users only, not on open
    (matchMedia("(pointer: coarse)").matches ? card : trial).focus({ focusVisible: false });
    return true;
  }
  function close() {
    if (root.hidden) return;
    root.hidden = true;
    document.documentElement.classList.remove("lead-open");
    if (opener && opener.focus && document.contains(opener)) opener.focus({ preventScroll: true });
  }
  // Timer: if a menu is open when it fires, try again shortly.
  const tick = () => { if (!open() && !get(SEEN) && !get(BUYER)) setTimeout(tick, 5000); };
  setTimeout(tick, OPEN_AFTER);
  // Exit intent: the mouse leaves through the top edge (desktop pointers only).
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.addEventListener("mouseout", (e) => {
      if (!e.relatedTarget && e.clientY <= 0 && Date.now() - start >= EXIT_AFTER) open();
    });
  }

  root.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) close(); });
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab") return;
    const items = [...card.querySelectorAll("button, a[href], input:not([tabindex='-1'])")]
      .filter((x) => x.getClientRects().length && !x.disabled);
    const first = items[0], last = items[items.length - 1];
    if (document.activeElement === card) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // Not ready to try: the sample-week form, for the email.
  alt.addEventListener("click", () => {
    alt.hidden = true;
    form.hidden = false;
    email.focus();
  });

  function say(key) {
    err.dataset.i18n = key; // a language switch re-translates it with the rest
    err.textContent = table[lang()][key];
  }
  const pdfHref = () => `free-week-${lang()}.pdf`;
  document.getElementById("lang-toggle").addEventListener("click", () => pdf.setAttribute("href", pdfHref()));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const value = email.value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) || value.length > 254) {
      email.setAttribute("aria-invalid", "true");
      say("lead_err_email");
      email.focus();
      return;
    }
    email.removeAttribute("aria-invalid");
    err.removeAttribute("data-i18n"); err.textContent = "";
    const chosen = document.querySelector('.prow[aria-checked="true"]');
    const body = {
      email: value, lang: lang(), program: chosen ? chosen.dataset.program : null,
      consent: form.elements.consent.checked, source: "popup", website: form.elements.website.value,
    };
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    btn.disabled = true;
    const busy = (key) => { label.dataset.i18n = key; label.textContent = table[lang()][key]; };
    busy("lead_sending");
    let ok = false;
    try {
      const res = await fetch("/leads", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body), signal: ctrl.signal, credentials: "same-origin",
      });
      ok = res.ok;
    } catch (x) { ok = false; }
    clearTimeout(timer);
    btn.disabled = false;
    busy("lead_btn");
    if (!ok) { say("lead_err_send"); return; }
    document.getElementById("lead-ask").hidden = true;
    document.getElementById("lead-done").hidden = false;
    pdf.setAttribute("href", pdfHref());
    document.getElementById("lead-done-h").focus();
    const a = document.createElement("a"); // start the download straight away
    a.href = pdfHref(); a.download = ""; document.body.appendChild(a); a.click(); a.remove();
  });

  document.getElementById("lead-go").addEventListener("click", () => {
    close();
    document.getElementById("choose").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
})();
