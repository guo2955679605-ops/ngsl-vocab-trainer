(() => {
  const PAGE_SIZE = 50;
  const STORAGE_KEY = "ngsl_vocab_trainer_v1";

  const state = {
    deck: "spoken", // "spoken" | "core"
    mode: "list",   // "list" | "flashcard" | "quiz"
    accent: "en-US",
    theme: "dark",
    data: { spoken: null, core: null },
    progress: {
      spoken: { mastered: {}, starred: {} },
      core: { mastered: {}, starred: {} },
    },
    search: "",
    filter: "all",
    page: 1,
    revealAll: false,
    expandedRanks: new Set(),
    // Flashcard
    fcQueue: [],
    fcIndex: 0,
    fcRevealed: false,
    // Quiz
    quizStreak: 0,
    quizTotal: 0,
    quizCorrect: 0,
    quizCurrent: null,
    quizAnswered: false,
  };

  // DOM Elements
  const $ = (id) => document.getElementById(id);
  const el = {
    loadingBox: $("loadingBox"),
    listView: $("listView"),
    flashcardView: $("flashcardView"),
    quizView: $("quizView"),
    listControls: $("listControls"),
    wordList: $("wordList"),
    searchInput: $("searchInput"),
    statusFilter: $("statusFilter"),
    toggleRevealAll: $("toggleRevealAll"),
    prevPage: $("prevPage"),
    nextPage: $("nextPage"),
    pageInfo: $("pageInfo"),
    statMastered: $("statMastered"),
    statStarred: $("statStarred"),
    statPercent: $("statPercent"),
    progressFill: $("progressFill"),
    themeToggle: $("themeToggle"),
    themeIcon: $("themeIcon"),
    accentUS: $("accentUS"),
    accentGB: $("accentGB"),
    // Flashcard
    fcCounter: $("fcCounter"),
    fcOnlyUnmastered: $("fcOnlyUnmastered"),
    fcShuffle: $("fcShuffle"),
    flashcard: $("flashcard"),
    fcRank: $("fcRank"),
    fcStarBtn: $("fcStarBtn"),
    fcWord: $("fcWord"),
    fcPhonetic: $("fcPhonetic"),
    fcSpeakWord: $("fcSpeakWord"),
    fcHint: $("fcHint"),
    fcBack: $("fcBack"),
    fcZh: $("fcZh"),
    fcEn: $("fcEn"),
    fcExamples: $("fcExamples"),
    fcBtnHard: $("fcBtnHard"),
    fcBtnFlip: $("fcBtnFlip"),
    fcBtnMastered: $("fcBtnMastered"),
    fcPrev: $("fcPrev"),
    fcNext: $("fcNext"),
    // Quiz
    quizScore: $("quizScore"),
    quizEn: $("quizEn"),
    quizZh: $("quizZh"),
    quizSpeakBtn: $("quizSpeakBtn"),
    quizOptions: $("quizOptions"),
    quizFeedback: $("quizFeedback"),
    quizNextBtn: $("quizNextBtn"),
    // Footer
    exportProgressBtn: $("exportProgressBtn"),
    resetProgressBtn: $("resetProgressBtn"),
  };

  // Storage helpers
  function loadSavedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.progress) {
        state.progress.spoken = saved.progress.spoken || { mastered: {}, starred: {} };
        state.progress.core = saved.progress.core || { mastered: {}, starred: {} };
      }
      if (saved.theme === "light" || saved.theme === "dark") {
        state.theme = saved.theme;
      }
      if (saved.accent === "en-US" || saved.accent === "en-GB") {
        state.accent = saved.accent;
      }
    } catch (e) {
      console.warn("Failed to load localStorage:", e);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          progress: state.progress,
          theme: state.theme,
          accent: state.accent,
        })
      );
    } catch (e) {
      console.warn("Failed to save localStorage:", e);
    }
  }

  // Speech Synthesis
  function speak(text) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = state.accent;
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  }

  // Escape HTML & highlight word in sentence
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function highlightSentence(sentence, word) {
    const safe = escapeHtml(sentence);
    const stem = word.length > 4 ? word.slice(0, -1) : word;
    const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const escapedStem = stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const reExact = new RegExp(`\\b(${escapedWord}[a-z']*)\\b`, "gi");
    if (reExact.test(safe)) {
      return safe.replace(reExact, '<span class="hl-word">$1</span>');
    }
    const reStem = new RegExp(`\\b(${escapedStem}[a-z']*)\\b`, "gi");
    return safe.replace(reStem, '<span class="hl-word">$1</span>');
  }

  // Data loading
  async function loadDeck(deckName) {
    if (state.data[deckName]) return state.data[deckName];
    el.loadingBox.classList.remove("hidden");
    const file = deckName === "spoken" ? "./data/ngsl-spoken.json" : "./data/ngsl-core.json";
    const resp = await fetch(file);
    if (!resp.ok) throw new Error(`加载词表失败 (${resp.status})`);
    const json = await resp.json();
    state.data[deckName] = json;
    el.loadingBox.classList.add("hidden");
    return json;
  }

  function currentList() {
    return state.data[state.deck] || [];
  }

  function currentProgress() {
    return state.progress[state.deck];
  }

  function updateStats() {
    const list = currentList();
    const prog = currentProgress();
    const total = list.length || 1;
    const masteredCount = Object.keys(prog.mastered).length;
    const starredCount = Object.keys(prog.starred).length;
    const pct = Math.round((masteredCount / total) * 100);

    el.statMastered.textContent = `${masteredCount} / ${list.length}`;
    el.statStarred.textContent = starredCount;
    el.statPercent.textContent = `${pct}%`;
    el.progressFill.style.width = `${pct}%`;
  }

  // Filtering
  function getFilteredWords() {
    const list = currentList();
    const prog = currentProgress();
    const q = state.search.trim().toLowerCase();

    return list.filter((item) => {
      const isMastered = !!prog.mastered[item.word];
      const isStarred = !!prog.starred[item.word];
      if (state.filter === "mastered" && !isMastered) return false;
      if (state.filter === "unmastered" && isMastered) return false;
      if (state.filter === "starred" && !isStarred) return false;

      if (!q) return true;
      if (item.word.toLowerCase().includes(q)) return true;
      if (item.zh.toLowerCase().includes(q)) return true;
      if (item.en.toLowerCase().includes(q)) return true;
      return item.examples.some(
        (ex) => ex.en.toLowerCase().includes(q) || ex.zh.toLowerCase().includes(q)
      );
    });
  }

  // Render List Mode
  function renderList() {
    const filtered = getFilteredWords();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;

    const start = (state.page - 1) * PAGE_SIZE;
    const slice = filtered.slice(start, start + PAGE_SIZE);
    const prog = currentProgress();

    if (!slice.length) {
      el.wordList.innerHTML = `<div style="padding:40px;text-align:center;color:var(--text-muted)">没有找到匹配的单词</div>`;
    } else {
      el.wordList.innerHTML = slice
        .map((item) => {
          const isMastered = !!prog.mastered[item.word];
          const isStarred = !!prog.starred[item.word];
          const isExpanded = state.revealAll || state.expandedRanks.has(item.rank);

          const examplesHtml = item.examples
            .map(
              (ex, i) => `
              <div class="example-item">
                <div>
                  <p class="example-en">${highlightSentence(ex.en, item.word)}</p>
                  <p class="example-zh">${escapeHtml(ex.zh)}</p>
                </div>
                <button class="mini-speak" data-speak="${escapeHtml(ex.en)}" title="朗读例句">🔊</button>
              </div>
            `
            )
            .join("");

          return `
            <div class="word-row ${isMastered ? "mastered" : ""}" data-rank="${item.rank}" data-word="${escapeHtml(item.word)}">
              <div class="word-row-main">
                <span class="cell-rank">${item.rank}</span>
                <span class="cell-word">${escapeHtml(item.word)}</span>
                <span class="cell-phonetic">
                  <span>${escapeHtml(item.phonetic || "")}</span>
                  <button class="mini-speak" data-speak="${escapeHtml(item.word)}" title="朗读单词">🔊</button>
                </span>
                <span class="cell-meaning">
                  ${
                    isExpanded
                      ? `<span class="meaning-text">${escapeHtml(item.zh)}</span>`
                      : `<span class="reveal-placeholder">点击显示</span>`
                  }
                </span>
                <span class="cell-actions">
                  <button class="row-action-btn ${isStarred ? "active-star" : ""}" data-act="star" title="加入/移出生词本">${isStarred ? "★" : "☆"}</button>
                  <button class="row-action-btn ${isMastered ? "active-check" : ""}" data-act="master" title="标记已掌握">✓</button>
                </span>
              </div>
              <div class="word-detail ${isExpanded ? "" : "hidden"}">
                <div class="detail-zh">${escapeHtml(item.zh)}</div>
                ${item.en ? `<div class="detail-en">${escapeHtml(item.en)}</div>` : ""}
                <div class="example-list">${examplesHtml}</div>
              </div>
            </div>
          `;
        })
        .join("");
    }

    el.pageInfo.textContent = `第 ${state.page} / ${totalPages} 页 · 共 ${filtered.length} 词`;
    el.prevPage.disabled = state.page <= 1;
    el.nextPage.disabled = state.page >= totalPages;
    el.toggleRevealAll.textContent = state.revealAll ? "全部隐藏" : "全部显示";
  }

  // Flashcard Mode
  function rebuildFlashcardQueue(shuffle = false) {
    const list = currentList();
    const prog = currentProgress();
    const onlyUnmastered = el.fcOnlyUnmastered.checked;
    let queue = onlyUnmastered ? list.filter((w) => !prog.mastered[w.word]) : [...list];
    if (!queue.length) queue = [...list];

    if (shuffle) {
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
    }
    state.fcQueue = queue;
    state.fcIndex = 0;
    state.fcRevealed = false;
    renderFlashcard();
  }

  function renderFlashcard() {
    if (!state.fcQueue.length) rebuildFlashcardQueue(false);
    if (state.fcIndex >= state.fcQueue.length) state.fcIndex = 0;
    if (state.fcIndex < 0) state.fcIndex = state.fcQueue.length - 1;

    const item = state.fcQueue[state.fcIndex];
    const prog = currentProgress();
    const isStarred = !!prog.starred[item.word];

    el.fcCounter.textContent = `${state.fcIndex + 1} / ${state.fcQueue.length}`;
    el.fcRank.textContent = `#${item.rank}`;
    el.fcWord.textContent = item.word;
    el.fcPhonetic.textContent = item.phonetic || "";
    el.fcStarBtn.textContent = isStarred ? "★" : "☆";
    el.fcStarBtn.classList.toggle("active", isStarred);

    el.fcZh.textContent = item.zh;
    el.fcEn.textContent = item.en || "";
    el.fcExamples.innerHTML = item.examples
      .map(
        (ex) => `
        <div class="example-item">
          <div>
            <p class="example-en">${highlightSentence(ex.en, item.word)}</p>
            <p class="example-zh">${escapeHtml(ex.zh)}</p>
          </div>
          <button class="mini-speak" data-speak="${escapeHtml(ex.en)}" title="朗读例句">🔊</button>
        </div>
      `
      )
      .join("");

    el.fcBack.classList.toggle("hidden", !state.fcRevealed);
    el.fcHint.classList.toggle("hidden", state.fcRevealed);
  }

  // Quiz Mode
  function nextQuizQuestion() {
    const list = currentList();
    if (list.length < 4) return;

    // Pick a target word with an example containing the word itself
    let target = null;
    let ex = null;
    let matchedToken = null;

    for (let attempt = 0; attempt < 40; attempt++) {
      const cand = list[Math.floor(Math.random() * list.length)];
      if (!cand.examples.length) continue;
      const sample = cand.examples[Math.floor(Math.random() * cand.examples.length)];
      const escaped = cand.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`\\b(${escaped}[a-z']*)\\b`, "i");
      const m = sample.en.match(re);
      if (m) {
        target = cand;
        ex = sample;
        matchedToken = m[1];
        break;
      }
    }

    if (!target) {
      target = list[Math.floor(Math.random() * list.length)];
      ex = target.examples[0];
      matchedToken = target.word;
    }

    // Pick 3 distractors
    const options = [target];
    while (options.length < 4) {
      const d = list[Math.floor(Math.random() * list.length)];
      if (!options.some((o) => o.word === d.word)) {
        options.push(d);
      }
    }
    options.sort(() => Math.random() - 0.5);

    state.quizCurrent = { target, ex, matchedToken, options };
    state.quizAnswered = false;
    renderQuiz();
  }

  function renderQuiz() {
    const q = state.quizCurrent;
    if (!q) return;

    const acc = state.quizTotal ? Math.round((state.quizCorrect / state.quizTotal) * 100) : 0;
    el.quizScore.textContent = `连对 ${state.quizStreak} · 正确率 ${acc}%`;

    const safeEn = escapeHtml(q.ex.en);
    const escapedTok = q.matchedToken.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const blanked = state.quizAnswered
      ? safeEn.replace(new RegExp(`\\b${escapedTok}\\b`, "i"), `<span class="hl-word">${escapeHtml(q.matchedToken)}</span>`)
      : safeEn.replace(new RegExp(`\\b${escapedTok}\\b`, "i"), `<span class="quiz-blank">______</span>`);

    el.quizEn.innerHTML = blanked;
    el.quizZh.textContent = q.ex.zh;

    el.quizOptions.innerHTML = q.options
      .map(
        (opt) => `
        <button class="quiz-opt" data-word="${escapeHtml(opt.word)}" ${state.quizAnswered ? "disabled" : ""}>
          <span class="quiz-opt-word">${escapeHtml(opt.word)}</span>
          <span class="quiz-opt-ph">${escapeHtml(opt.phonetic || "")}</span>
        </button>
      `
      )
      .join("");

    el.quizFeedback.classList.add("hidden");
    el.quizNextBtn.classList.add("hidden");
  }

  function handleQuizAnswer(chosenWord) {
    if (state.quizAnswered || !state.quizCurrent) return;
    state.quizAnswered = true;
    state.quizTotal += 1;

    const { target, ex } = state.quizCurrent;
    const isCorrect = chosenWord === target.word;
    if (isCorrect) {
      state.quizCorrect += 1;
      state.quizStreak += 1;
    } else {
      state.quizStreak = 0;
      currentProgress().starred[target.word] = true;
      saveState();
      updateStats();
    }

    renderQuiz();

    el.quizOptions.querySelectorAll(".quiz-opt").forEach((btn) => {
      const w = btn.dataset.word;
      if (w === target.word) btn.classList.add("correct");
      else if (w === chosenWord) btn.classList.add("wrong");
    });

    el.quizFeedback.innerHTML = isCorrect
      ? `✅ <strong>回答正确！</strong> <code>${escapeHtml(target.word)}</code> — ${escapeHtml(target.zh)}`
      : `❌ <strong>正确答案：${escapeHtml(target.word)}</strong>（已自动加入生词本）— ${escapeHtml(target.zh)}`;
    el.quizFeedback.classList.remove("hidden");
    el.quizNextBtn.classList.remove("hidden");
    speak(ex.en);
  }

  // Mode & Deck Switching
  function renderCurrentMode() {
    el.listView.classList.toggle("hidden", state.mode !== "list");
    el.flashcardView.classList.toggle("hidden", state.mode !== "flashcard");
    el.quizView.classList.toggle("hidden", state.mode !== "quiz");
    el.listControls.classList.toggle("hidden", state.mode !== "list");

    updateStats();
    if (state.mode === "list") renderList();
    else if (state.mode === "flashcard") renderFlashcard();
    else if (state.mode === "quiz") {
      if (!state.quizCurrent) nextQuizQuestion();
      else renderQuiz();
    }
  }

  async function switchDeck(deckName) {
    state.deck = deckName;
    state.page = 1;
    state.expandedRanks.clear();
    state.quizCurrent = null;

    document.querySelectorAll(".deck-tab").forEach((btn) => {
      const active = btn.dataset.deck === deckName;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    await loadDeck(deckName);
    rebuildFlashcardQueue(false);
    renderCurrentMode();
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    el.themeIcon.textContent = state.theme === "dark" ? "☀️" : "🌙";
  }

  function applyAccent() {
    el.accentUS.classList.toggle("active", state.accent === "en-US");
    el.accentGB.classList.toggle("active", state.accent === "en-GB");
  }

  // Event Bindings
  function bindEvents() {
    // Deck tabs
    document.querySelectorAll(".deck-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchDeck(btn.dataset.deck));
    });

    // Mode tabs
    document.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.mode = btn.dataset.mode;
        document.querySelectorAll(".mode-btn").forEach((b) => b.classList.toggle("active", b === btn));
        renderCurrentMode();
      });
    });

    // Theme & accent
    el.themeToggle.addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      applyTheme();
      saveState();
    });

    [el.accentUS, el.accentGB].forEach((btn) => {
      btn.addEventListener("click", () => {
        state.accent = btn.dataset.accent;
        applyAccent();
        saveState();
      });
    });

    // Search & filter
    el.searchInput.addEventListener("input", (e) => {
      state.search = e.target.value;
      state.page = 1;
      renderList();
    });

    el.statusFilter.addEventListener("change", (e) => {
      state.filter = e.target.value;
      state.page = 1;
      renderList();
    });

    el.toggleRevealAll.addEventListener("click", () => {
      state.revealAll = !state.revealAll;
      if (!state.revealAll) state.expandedRanks.clear();
      renderList();
    });

    el.prevPage.addEventListener("click", () => {
      state.page -= 1;
      renderList();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    el.nextPage.addEventListener("click", () => {
      state.page += 1;
      renderList();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // List delegation
    el.wordList.addEventListener("click", (e) => {
      const speakBtn = e.target.closest("[data-speak]");
      if (speakBtn) {
        e.stopPropagation();
        speak(speakBtn.dataset.speak);
        return;
      }

      const row = e.target.closest(".word-row");
      if (!row) return;
      const word = row.dataset.word;
      const rank = Number(row.dataset.rank);
      const actBtn = e.target.closest("[data-act]");

      if (actBtn) {
        e.stopPropagation();
        const prog = currentProgress();
        if (actBtn.dataset.act === "star") {
          if (prog.starred[word]) delete prog.starred[word];
          else prog.starred[word] = true;
        } else if (actBtn.dataset.act === "master") {
          if (prog.mastered[word]) delete prog.mastered[word];
          else prog.mastered[word] = true;
        }
        saveState();
        updateStats();
        renderList();
        return;
      }

      if (e.target.closest(".word-row-main")) {
        if (state.expandedRanks.has(rank)) state.expandedRanks.delete(rank);
        else state.expandedRanks.add(rank);
        renderList();
      }
    });

    // Flashcard events
    el.fcOnlyUnmastered.addEventListener("change", () => rebuildFlashcardQueue(false));
    el.fcShuffle.addEventListener("click", () => rebuildFlashcardQueue(true));

    el.flashcard.addEventListener("click", (e) => {
      const speakBtn = e.target.closest("[data-speak]");
      if (speakBtn) {
        e.stopPropagation();
        speak(speakBtn.dataset.speak);
        return;
      }
      if (e.target.closest("#fcSpeakWord") || e.target.closest("#fcStarBtn")) return;
      state.fcRevealed = !state.fcRevealed;
      renderFlashcard();
    });

    el.fcSpeakWord.addEventListener("click", (e) => {
      e.stopPropagation();
      const item = state.fcQueue[state.fcIndex];
      if (item) speak(item.word);
    });

    el.fcStarBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const item = state.fcQueue[state.fcIndex];
      if (!item) return;
      const prog = currentProgress();
      if (prog.starred[item.word]) delete prog.starred[item.word];
      else prog.starred[item.word] = true;
      saveState();
      updateStats();
      renderFlashcard();
    });

    el.fcBtnFlip.addEventListener("click", () => {
      state.fcRevealed = !state.fcRevealed;
      renderFlashcard();
    });

    el.fcBtnHard.addEventListener("click", () => {
      const item = state.fcQueue[state.fcIndex];
      if (!item) return;
      const prog = currentProgress();
      prog.starred[item.word] = true;
      delete prog.mastered[item.word];
      saveState();
      updateStats();
      state.fcIndex += 1;
      state.fcRevealed = false;
      renderFlashcard();
    });

    el.fcBtnMastered.addEventListener("click", () => {
      const item = state.fcQueue[state.fcIndex];
      if (!item) return;
      currentProgress().mastered[item.word] = true;
      saveState();
      updateStats();
      state.fcIndex += 1;
      state.fcRevealed = false;
      renderFlashcard();
    });

    el.fcPrev.addEventListener("click", () => {
      state.fcIndex -= 1;
      state.fcRevealed = false;
      renderFlashcard();
    });

    el.fcNext.addEventListener("click", () => {
      state.fcIndex += 1;
      state.fcRevealed = false;
      renderFlashcard();
    });

    // Keyboard shortcuts in flashcard mode
    document.addEventListener("keydown", (e) => {
      if (state.mode !== "flashcard") return;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;

      if (e.code === "Space") {
        e.preventDefault();
        el.fcBtnFlip.click();
      } else if (e.key === "1") {
        el.fcBtnHard.click();
      } else if (e.key === "3") {
        el.fcBtnMastered.click();
      } else if (e.key === "ArrowRight") {
        el.fcNext.click();
      } else if (e.key === "ArrowLeft") {
        el.fcPrev.click();
      } else if (e.key.toLowerCase() === "r") {
        const item = state.fcQueue[state.fcIndex];
        if (item) speak(item.word);
      } else if (e.key.toLowerCase() === "e") {
        const item = state.fcQueue[state.fcIndex];
        if (item && item.examples[0]) speak(item.examples[0].en);
      }
    });

    // Quiz events
    el.quizSpeakBtn.addEventListener("click", () => {
      if (state.quizCurrent) speak(state.quizCurrent.ex.en);
    });

    el.quizOptions.addEventListener("click", (e) => {
      const btn = e.target.closest(".quiz-opt");
      if (btn && !btn.disabled) {
        handleQuizAnswer(btn.dataset.word);
      }
    });

    el.quizNextBtn.addEventListener("click", () => nextQuizQuestion());

    // Footer actions
    el.exportProgressBtn.addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state.progress, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "ngsl-vocab-progress.json";
      a.click();
      URL.revokeObjectURL(url);
    });

    el.resetProgressBtn.addEventListener("click", () => {
      if (!confirm("确定要重置当前词表的学习进度和生词本吗？")) return;
      state.progress[state.deck] = { mastered: {}, starred: {} };
      saveState();
      rebuildFlashcardQueue(false);
      renderCurrentMode();
    });
  }

  // Init
  loadSavedState();
  applyTheme();
  applyAccent();
  bindEvents();
  switchDeck("spoken").catch((err) => {
    el.loadingBox.innerHTML = `<p style="color:var(--red)">${escapeHtml(err.message)}</p>`;
  });
})();
