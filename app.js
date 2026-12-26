/* Sift client. Everything is local: localStorage only, no network calls. */
(function () {
  "use strict";

  var DATA = window.__SIFT__ || null;
  var K = { topics: "sift.topics", saved: "sift.saved", streak: "sift.streak", daily: "sift.daily", reviews: "sift.reviews" };
  var EV = {
    established: ["Well established", "ev-established"],
    mixed: ["Mixed evidence", "ev-mixed"],
    practitioner: ["Practitioner wisdom", "ev-practitioner"],
  };

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* private mode: stay in memory for this page */
    }
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function todayKey(d) {
    var t = d || new Date();
    return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
  }
  function dayShift(key, days) {
    var p = key.split("-").map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    d.setDate(d.getDate() + days);
    return todayKey(d);
  }
  function hashSeed(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function seededShuffle(list, seed) {
    var out = list.slice();
    var s = seed;
    for (var i = out.length - 1; i > 0; i--) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      var j = s % (i + 1);
      var tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  /* ---------- saved ideas (shared by feed, library and idea pages) ---------- */
  function savedList() {
    var v = read(K.saved, []);
    return Array.isArray(v) ? v : [];
  }
  function isSaved(slug) {
    return savedList().indexOf(slug) !== -1;
  }
  function toggleSave(slug) {
    var list = savedList();
    var i = list.indexOf(slug);
    if (i === -1) list.unshift(slug);
    else list.splice(i, 1);
    write(K.saved, list);
    if (i === -1) scheduleReview(slug);
    else clearReview(slug);
    document.dispatchEvent(new CustomEvent("sift:saved", { detail: { slug: slug, saved: i === -1 } }));
    return i === -1;
  }
  function saveButtonState(btn, slug) {
    var on = isSaved(slug);
    btn.classList.toggle("saved", on);
    btn.textContent = on ? "Saved \u2713" : btn.dataset.label || "Save";
  }

  /* save buttons on idea pages and anywhere else in the static HTML */
  function wireSaveButtons() {
    document.querySelectorAll("[data-save]").forEach(function (btn) {
      var slug = btn.getAttribute("data-save");
      btn.dataset.label = btn.textContent;
      saveButtonState(btn, slug);
      btn.addEventListener("click", function () {
        toggleSave(slug);
        saveButtonState(btn, slug);
      });
    });
    document.addEventListener("sift:saved", function (e) {
      document.querySelectorAll('[data-save="' + e.detail.slug + '"]').forEach(function (btn) {
        saveButtonState(btn, e.detail.slug);
      });
    });
  }

  if (!DATA) {
    wireSaveButtons();
    return;
  }

  /* ---------- app shell ---------- */
  var viewEls = {
    onboarding: document.getElementById("view-onboarding"),
    feed: document.getElementById("view-feed"),
    daily: document.getElementById("view-daily"),
    library: document.getElementById("view-library"),
    review: document.getElementById("view-review"),
  };
  var cards = DATA.cards;
  var topics = DATA.topics;
  var bySlug = {};
  cards.forEach(function (c) { bySlug[c.slug] = c; });

  function selectedTopics() {
    var t = read(K.topics, null);
    return Array.isArray(t) ? t.filter(function (s) { return topics.some(function (x) { return x.slug === s; }); }) : null;
  }
  function scopeCards() {
    var sel = selectedTopics();
    if (!sel || !sel.length) return cards.slice();
    return cards.filter(function (c) { return sel.indexOf(c.topic) !== -1; });
  }
  function scopeLabel() {
    var sel = selectedTopics();
    if (!sel || !sel.length) return "Everything";
    if (sel.length === 1) {
      var t = topics.find(function (x) { return x.slug === sel[0]; });
      return t ? t.name : "Your topics";
    }
    return sel.length + " topics";
  }

  function showView(name) {
    Object.keys(viewEls).forEach(function (k) {
      if (viewEls[k]) viewEls[k].hidden = k !== name;
    });
    document.querySelectorAll(".nav-link").forEach(function (a) {
      var href = a.getAttribute("href") || "";
      a.classList.toggle("is-active", href === "/#" + name || (name === "feed" && href === "/#feed"));
    });
    document.body.dataset.view = name;
  }

  function route() {
    var h = (location.hash || "#feed").replace("#", "");
    if (h === "daily") {
      renderDaily();
      showView("daily");
    } else if (h === "library") {
      renderLibrary();
      showView("library");
    } else if (h === "review") {
      renderReview();
      showView("review");
    } else if (h === "onboarding") {
      renderOnboarding();
      showView("onboarding");
    } else if (renderFeed()) {
      showView("feed");
    } else {
      renderOnboarding();
      showView("onboarding");
    }
    window.scrollTo({ top: 0, behavior: "instant" in document.documentElement.style ? "instant" : "auto" });
  }

  /* ---------- onboarding ---------- */
  function renderOnboarding() {
    var picker = document.getElementById("topic-picker");
    var chosen = selectedTopics() || [];
    picker.innerHTML = topics
      .map(function (t) {
        var on = chosen.indexOf(t.slug) !== -1;
        return '<button type="button" class="topic-option" data-topic="' + esc(t.slug) + '" aria-pressed="' + on + '">' +
          esc(t.name) + " <span style=\"opacity:.6\">" + t.count + "</span></button>";
      })
      .join("");
    picker.querySelectorAll(".topic-option").forEach(function (b) {
      b.addEventListener("click", function () {
        b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") === "true" ? "false" : "true");
      });
    });
    document.getElementById("onboard-start").onclick = function () {
      var picked = [].slice.call(picker.querySelectorAll('[aria-pressed="true"]')).map(function (b) {
        return b.getAttribute("data-topic");
      });
      write(K.topics, picked);
      feed.index = 0;
      feed.queue = null;
      location.hash = "feed";
      route();
    };
    document.getElementById("onboard-all").onclick = function () {
      write(K.topics, []);
      feed.index = 0;
      feed.queue = null;
      location.hash = "feed";
      route();
    };
  }

  /* ---------- feed ---------- */
  var feed = { queue: null, index: 0 };

  function feedQueue() {
    if (!feed.queue) {
      var list = scopeCards();
      feed.queue = seededShuffle(list, hashSeed("feed-" + todayKey()));
    }
    return feed.queue;
  }

  function cardMarkup(card, position, total, mode) {
    var ev = EV[card.evidence] || EV.practitioner;
    return (
      '<div class="chips"><a class="chip chip-topic" href="/topic/' + esc(card.topic) + '">' + esc(card.topicName) +
      '</a><span class="chip ' + ev[1] + '">' + ev[0] + "</span></div>" +
      "<h2>" + esc(card.title) + "</h2>" +
      '<p class="idea-body">' + esc(card.idea) + "</p>" +
      '<p class="source-line">From: <strong>' + esc(card.source) + "</strong></p>" +
      '<div class="card-foot"><span>' + (mode === "daily" ? "Today's five" : mode === "review" ? "Review " + position + " of " + total : "Idea " + position + " of " + total) +
      '</span><a href="/idea/' + esc(card.slug) + '">Open its page &rarr;</a></div>'
    );
  }

  function renderFeed() {
    if (!selectedTopics()) {
      showView("onboarding");
      renderOnboarding();
      return false;
    }
    var queue = feedQueue();
    var total = queue.length;
    if (!total) return false;
    if (feed.index >= total) feed.index = total - 1;
    var card = queue[feed.index];
    var deck = document.getElementById("deck");
    deck.innerHTML = '<article class="card">' + cardMarkup(card, feed.index + 1, total, "feed") + "</article>";
    document.getElementById("feed-counter").textContent = feed.index + 1 + " / " + total;
    document.getElementById("feed-scope").textContent = scopeLabel();
    document.getElementById("feed-progress").style.width = ((feed.index + 1) / total) * 100 + "%";
    var saveBtn = document.getElementById("btn-save");
    saveBtn.classList.toggle("saved", isSaved(card.slug));
    saveBtn.textContent = isSaved(card.slug) ? "Saved \u2713" : "Save";
    document.getElementById("btn-prev").disabled = feed.index === 0;
    document.getElementById("btn-next").textContent = feed.index + 1 === total ? "Start over \u21ba" : "Skip \u2193";
    return true;
  }

  function step(dir) {
    var queue = feedQueue();
    if (!queue.length) return;
    if (dir > 0) {
      feed.index = feed.index + 1 >= queue.length ? 0 : feed.index + 1;
    } else {
      feed.index = Math.max(0, feed.index - 1);
    }
    renderFeed();
  }

  function wireFeed() {
    document.getElementById("btn-next").addEventListener("click", function () { step(1); });
    document.getElementById("btn-prev").addEventListener("click", function () { step(-1); });
    document.getElementById("btn-save").addEventListener("click", function () {
      var card = feedQueue()[feed.index];
      if (!card) return;
      toggleSave(card.slug);
      var btn = document.getElementById("btn-save");
      btn.classList.toggle("saved", isSaved(card.slug));
      btn.textContent = isSaved(card.slug) ? "Saved \u2713" : "Save";
    });
    document.getElementById("change-topics").addEventListener("click", function () {
      showView("onboarding");
      renderOnboarding();
    });

    var deck = document.getElementById("deck");
    var startY = null;
    deck.addEventListener("touchstart", function (e) { startY = e.touches[0].clientY; }, { passive: true });
    deck.addEventListener("touchend", function (e) {
      if (startY === null) return;
      var dy = e.changedTouches[0].clientY - startY;
      startY = null;
      if (Math.abs(dy) < 55) return;
      step(dy < 0 ? 1 : -1);
    });

    document.addEventListener("keydown", function (e) {
      var tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "select" || tag === "textarea") return;
      if (document.body.dataset.view !== "feed") return;
      if (e.key === " " || e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        step(1);
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        step(-1);
      } else if (e.key === "s" || e.key === "S") {
        document.getElementById("btn-save").click();
      }
    });
  }

  /* ---------- daily five ---------- */
  var daily = { list: null, index: 0 };

  function dailyState() {
    var s = read(K.daily, null);
    if (!s || s.date !== todayKey()) s = { date: todayKey(), seen: [] };
    return s;
  }

  function renderDaily() {
    var state = dailyState();
    var today = todayKey();
    if (!daily.list) daily.list = seededShuffle(scopeCards(), hashSeed("daily-" + today)).slice(0, 5);
    var list = daily.list;
    var streak = read(K.streak, { count: 0, last: null });
    document.getElementById("daily-streak").innerHTML =
      '<span class="streak-num">' + (streak.count || 0) + '</span><span class="streak-label">day streak</span>';
    document.getElementById("daily-title").textContent = new Date().toLocaleDateString(undefined, {
      weekday: "long", month: "short", day: "numeric",
    });

    var idx = Math.min(daily.index, list.length - 1);
    var card = list[idx];
    var deck = document.getElementById("daily-deck");
    var actions = document.getElementById("daily-actions");
    var status = document.getElementById("daily-status");

    if (state.seen.length >= list.length) {
      deck.innerHTML = '<div class="card empty-state"><h2>Five done for today</h2><p class="lede">That is your five. Come back tomorrow for five more, or keep going in the feed.</p></div>';
      actions.innerHTML = '<a class="btn primary" href="/#feed">Keep reading</a><a class="btn ghost" href="/#library">Open library</a>';
      status.textContent = "Streak: " + (streak.count || 0) + " days.";
      return;
    }

    deck.innerHTML = '<article class="card">' + cardMarkup(card, idx + 1, list.length, "daily") + "</article>";
    actions.innerHTML =
      '<button class="btn ghost" type="button" id="daily-save">' + (isSaved(card.slug) ? "Saved \u2713" : "Save") + "</button>" +
      '<button class="btn primary" type="button" id="daily-next">' + (idx + 1 === list.length ? "Finish" : "Next idea") + "</button>";
    document.getElementById("daily-save").addEventListener("click", function () {
      toggleSave(card.slug);
      this.textContent = isSaved(card.slug) ? "Saved \u2713" : "Save";
    });
    document.getElementById("daily-next").addEventListener("click", function () {
      var st = dailyState();
      if (st.seen.indexOf(card.slug) === -1) st.seen.push(card.slug);
      if (st.seen.length >= list.length) {
        var s = read(K.streak, { count: 0, last: null });
        if (s.last !== today) {
          s.count = s.last === dayShift(today, -1) ? (s.count || 0) + 1 : 1;
          s.last = today;
          write(K.streak, s);
        }
      }
      write(K.daily, st);
      daily.index = Math.min(st.seen.length, list.length - 1);
      renderDaily();
    });
    var dueCount = dueReviews().length;
    status.textContent = state.seen.length + " of " + list.length + " read today." +
      (dueCount ? " " + dueCount + " saved idea" + (dueCount === 1 ? "" : "s") + " due for review." : "");
  }


  /* ---------- spaced review: 1 day, 3 days, 1 week, 1 month ---------- */
  var INTERVALS = [1, 3, 7, 30];

  function reviewStore() {
    var v = read(K.reviews, {});
    return v && typeof v === "object" ? v : {};
  }
  function scheduleReview(slug) {
    var store = reviewStore();
    store[slug] = { stage: 0, due: dayShift(todayKey(), INTERVALS[0]), added: todayKey() };
    write(K.reviews, store);
  }
  function clearReview(slug) {
    var store = reviewStore();
    if (store[slug]) { delete store[slug]; write(K.reviews, store); }
  }
  function dueReviews() {
    var store = reviewStore();
    var today = todayKey();
    return Object.keys(store)
      .filter(function (slug) { return bySlug[slug] && store[slug].due <= today; })
      .sort(function (a, b) { return store[a].due < store[b].due ? -1 : 1; })
      .map(function (slug) { return bySlug[slug]; });
  }
  function bumpReview(slug, remembered) {
    var store = reviewStore();
    var entry = store[slug] || { stage: 0 };
    if (remembered) entry.stage = Math.min((entry.stage || 0) + 1, INTERVALS.length - 1);
    else entry.stage = 0;
    entry.due = dayShift(todayKey(), INTERVALS[entry.stage]);
    store[slug] = entry;
    write(K.reviews, store);
  }

  function renderReview() {
    var deck = document.getElementById("review-deck");
    var actions = document.getElementById("review-actions");
    var status = document.getElementById("review-status");
    var countEl = document.getElementById("review-count");
    var due = dueReviews();
    var saved = savedList().filter(function (s) { return bySlug[s]; });
    countEl.innerHTML = '<span class="review-due"><strong>' + due.length + '</strong><span>due</span></span>';

    if (!saved.length) {
      deck.innerHTML = '<div class="card empty-state"><h2>Nothing saved yet</h2><p class="lede">Save an idea from the feed and it comes back here after a day, then three days, a week and a month.</p></div>';
      actions.innerHTML = '<a class="btn primary" href="/#feed">Open the feed</a>';
      status.textContent = "";
      return;
    }
    if (!due.length) {
      var store = reviewStore();
      var next = Object.keys(store).filter(function (s) { return bySlug[s]; })
        .map(function (s) { return store[s].due; }).sort()[0];
      deck.innerHTML = '<div class="card empty-state"><h2>Nothing due today</h2><p class="lede">' + saved.length +
        ' saved. ' + (next ? "Next review on " + next + "." : "") + ' The daily five is waiting in the meantime.</p></div>';
      actions.innerHTML = '<a class="btn primary" href="/#daily">Daily five</a><a class="btn ghost" href="/#library">Library</a>';
      status.textContent = "";
      return;
    }
    var card = due[0];
    var entry = reviewStore()[card.slug] || { stage: 0 };
    var round = (entry.stage || 0) + 1;
    deck.innerHTML = '<article class="card">' + cardMarkup(card, round, INTERVALS.length, "review") + "</article>";
    actions.innerHTML =
      '<button class="btn ghost" type="button" id="review-again">Not yet</button>' +
      '<button class="btn primary" type="button" id="review-got">Got it</button>';
    document.getElementById("review-got").addEventListener("click", function () {
      bumpReview(card.slug, true);
      renderReview();
    });
    document.getElementById("review-again").addEventListener("click", function () {
      bumpReview(card.slug, false);
      renderReview();
    });
    status.textContent = due.length + " due · round " + round + " of " + INTERVALS.length + " for this idea.";
  }

  /* ---------- library ---------- */
  function renderLibrary() {
    var list = document.getElementById("library-list");
    var empty = document.getElementById("library-empty");
    var saved = savedList().map(function (s) { return bySlug[s]; }).filter(Boolean);
    var topicSel = document.getElementById("library-topic");
    var current = topicSel.value;
    var topicNames = {};
    saved.forEach(function (c) { topicNames[c.topic] = c.topicName; });
    topicSel.innerHTML = '<option value="">All topics</option>' + Object.keys(topicNames)
      .map(function (k) { return '<option value="' + esc(k) + '">' + esc(topicNames[k]) + "</option>"; })
      .join("");
    topicSel.value = current;

    var q = (document.getElementById("library-search").value || "").toLowerCase().trim();
    var filtered = saved.filter(function (c) {
      if (topicSel.value && c.topic !== topicSel.value) return false;
      if (!q) return true;
      return (c.title + " " + c.idea + " " + c.source + " " + c.topicName).toLowerCase().indexOf(q) !== -1;
    });

    empty.hidden = saved.length !== 0;
    if (!filtered.length) {
      list.innerHTML = saved.length
        ? '<p class="hint">No saved ideas match that filter.</p>'
        : "";
      return;
    }
    var ev;
    list.innerHTML = filtered
      .map(function (c) {
        ev = EV[c.evidence] || EV.practitioner;
        return '<article class="saved-item"><div class="chips"><a class="chip chip-topic" href="/topic/' + esc(c.topic) + '">' +
          esc(c.topicName) + '</a><span class="chip ' + ev[1] + '">' + ev[0] + "</span></div>" +
          "<h3><a href=\"/idea/" + esc(c.slug) + '">' + esc(c.title) + "</a></h3>" +
          "<p>" + esc(c.idea) + "</p>" +
          '<div class="saved-foot"><span class="source-line">' + esc(c.source) + "</span>" +
          '<button class="link-btn" type="button" data-remove="' + esc(c.slug) + '">Remove</button></div></article>';
      })
      .join("");
    list.querySelectorAll("[data-remove]").forEach(function (b) {
      b.addEventListener("click", function () {
        toggleSave(b.getAttribute("data-remove"));
        renderLibrary();
      });
    });
  }

  function exportLibrary() {
    var saved = savedList().map(function (s) { return bySlug[s]; }).filter(Boolean);
    if (!saved.length) return;
    var text = "Sift - saved ideas (" + todayKey() + ")\n\n" + saved
      .map(function (c, i) {
        var ev = EV[c.evidence] || EV.practitioner;
        return i + 1 + ". " + c.title + "\n" + c.topicName + " - " + ev[0] + "\n\n" + c.idea + "\n\nFrom: " + c.source + "\n" + DATA.site.baseUrl + "/idea/" + c.slug;
      })
      .join("\n\n---\n\n") + "\n";
    var blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sift-library-" + todayKey() + ".txt";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 0);
  }

  function wireReview() {
    document.addEventListener("sift:saved", function () {
      if (document.body.dataset.view === "review") renderReview();
    });
  }

  function wireLibrary() {
    document.getElementById("export-btn").addEventListener("click", exportLibrary);
    document.getElementById("library-search").addEventListener("input", renderLibrary);
    document.getElementById("library-topic").addEventListener("change", renderLibrary);
  }

  /* ---------- boot ---------- */
  wireSaveButtons();
  wireFeed();
  wireLibrary();
  wireReview();
  if (!selectedTopics()) {
    renderOnboarding();
    showView("onboarding");
  }
  window.addEventListener("hashchange", route);
  route();
})();
