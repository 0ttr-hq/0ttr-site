(function () {
  "use strict";

  var CARDS = [
    {
      id: 1,
      thai: "มา",
      romanization: "maa",
      meaning: "come",
      consonant: "ม (low class)",
      syllableType: "Live (long vowel -า)",
      toneMark: "None",
      tone: "mid",
      toneLabel: "Mid",
      rule: "Low-class consonant + live syllable + no tone mark = Mid tone."
    },
    {
      id: 2,
      thai: "ถูก",
      romanization: "tuuk / tùuk",
      meaning: "correct; cheap",
      consonant: "ถ (high class)",
      syllableType: "Dead, long vowel (-ู + stop -ก)",
      toneMark: "None",
      tone: "low",
      toneLabel: "Low",
      rule: "High-class consonant + dead syllable (long vowel) = Low tone."
    },
    {
      id: 3,
      thai: "บ้าน",
      romanization: "bâan",
      meaning: "house, home",
      consonant: "บ (mid class)",
      syllableType: "Live (-า + -น)",
      toneMark: "Mai tho (้)",
      tone: "falling",
      toneLabel: "Falling",
      rule: "Mid-class consonant + mai tho (้) = Falling tone."
    },
    {
      id: 4,
      thai: "ก๊อก",
      romanization: "gɔ́k",
      meaning: "faucet, tap",
      consonant: "ก (mid class)",
      syllableType: "Dead, short vowel (-อ- + stop -ก)",
      toneMark: "Mai tri (๊)",
      tone: "high",
      toneLabel: "High",
      rule: "Mid-class consonant + mai tri (๊) = High tone."
    },
    {
      id: 5,
      thai: "หมา",
      romanization: "mǎa",
      meaning: "dog",
      consonant: "Leading silent ห (ห นำ) shifts ม to high class",
      syllableType: "Live (long vowel -า)",
      toneMark: "None",
      tone: "rising",
      toneLabel: "Rising",
      rule: "Leading ห elevates low-class ม to high class + live syllable + no tone mark = Rising tone."
    }
  ];

  var TONE_ORDER = ["mid", "low", "falling", "high", "rising"];
  var TONE_LABELS = {
    mid: "Mid",
    low: "Low",
    falling: "Falling",
    high: "High",
    rising: "Rising"
  };

  var stageEl = document.getElementById("drill-stage");
  var summaryEl = document.getElementById("summary-panel");
  if (!stageEl || !summaryEl) {
    return;
  }

  var progressLabelEl = document.getElementById("drill-progress-label");
  var scoreLabelEl = document.getElementById("drill-score-label");
  var progressBarEl = document.getElementById("drill-progress-bar");
  var progressFillEl = document.getElementById("drill-progress-fill");
  var cardBadgeEl = document.getElementById("card-badge");
  var thaiWordEl = document.getElementById("syllable-thai");

  var hintToggleEl = document.getElementById("hint-toggle");
  var hintPanelEl = document.getElementById("hint-panel");
  var hintConsonantEl = document.getElementById("hint-consonant");
  var hintSyllableEl = document.getElementById("hint-syllable");
  var hintMarkEl = document.getElementById("hint-mark");

  var choiceButtons = Array.prototype.slice.call(
    document.querySelectorAll("#tone-choices .tone-btn")
  );

  var feedbackPanelEl = document.getElementById("feedback-panel");
  var feedbackVerdictEl = document.getElementById("feedback-verdict");
  var feedbackGlossEl = document.getElementById("feedback-gloss");
  var fbConsonantEl = document.getElementById("fb-consonant");
  var fbSyllableEl = document.getElementById("fb-syllable");
  var fbMarkEl = document.getElementById("fb-mark");
  var feedbackRuleEl = document.getElementById("feedback-rule");
  var nextCardBtn = document.getElementById("next-card-btn");

  var summaryHeadingEl = document.getElementById("summary-score-heading");
  var summaryNoteEl = document.getElementById("summary-note");
  var summaryListEl = document.getElementById("summary-list");
  var restartBtn = document.getElementById("restart-drill-btn");

  var state = {
    index: 0,
    score: 0,
    answered: false,
    completed: false,
    history: []
  };

  function updateHud() {
    var answeredCount = state.history.length;
    var pct = Math.round((answeredCount / CARDS.length) * 100);

    if (state.completed) {
      progressLabelEl.textContent = "Completed 5 of 5";
    } else {
      progressLabelEl.textContent = "Card " + (state.index + 1) + " of " + CARDS.length;
    }

    scoreLabelEl.textContent = "Score: " + state.score + " / " + CARDS.length;
    progressBarEl.setAttribute("aria-valuenow", String(answeredCount));
    progressFillEl.style.width = pct + "%";
  }

  function setHintOpen(isOpen) {
    hintPanelEl.hidden = !isOpen;
    hintToggleEl.setAttribute("aria-expanded", isOpen ? "true" : "false");
    hintToggleEl.textContent = isOpen ? "Hide rule hint" : "Show rule hint";
  }

  function renderCard() {
    var card = CARDS[state.index];
    state.answered = false;
    state.completed = false;

    stageEl.hidden = false;
    summaryEl.hidden = true;

    cardBadgeEl.textContent = "Syllable 0" + card.id;
    thaiWordEl.textContent = card.thai;

    hintConsonantEl.textContent = card.consonant;
    hintSyllableEl.textContent = card.syllableType;
    hintMarkEl.textContent = card.toneMark;
    setHintOpen(false);

    choiceButtons.forEach(function (btn) {
      btn.disabled = false;
      btn.classList.remove("is-correct", "is-wrong");
      var statusEl = btn.querySelector(".tone-status");
      if (statusEl) {
        statusEl.textContent = "";
      }
    });

    feedbackPanelEl.hidden = true;
    feedbackPanelEl.classList.remove("is-correct", "is-wrong");
    nextCardBtn.textContent = state.index === CARDS.length - 1 ? "See results" : "Next card";

    updateHud();
  }

  function handleAnswer(selectedTone) {
    if (state.answered || state.completed) {
      return;
    }

    var card = CARDS[state.index];
    var isCorrect = selectedTone === card.tone;
    state.answered = true;

    if (isCorrect) {
      state.score += 1;
    }

    state.history.push({
      card: card,
      selectedTone: selectedTone,
      isCorrect: isCorrect
    });

    choiceButtons.forEach(function (btn) {
      var btnTone = btn.getAttribute("data-tone");
      var statusEl = btn.querySelector(".tone-status");
      btn.disabled = true;

      if (btnTone === card.tone) {
        btn.classList.add("is-correct");
        if (statusEl) {
          statusEl.textContent = "Correct";
        }
      } else if (btnTone === selectedTone && !isCorrect) {
        btn.classList.add("is-wrong");
        if (statusEl) {
          statusEl.textContent = "Your pick";
        }
      }
    });

    feedbackPanelEl.classList.remove("is-correct", "is-wrong");
    feedbackPanelEl.classList.add(isCorrect ? "is-correct" : "is-wrong");

    if (isCorrect) {
      feedbackVerdictEl.textContent = "Correct: " + card.toneLabel + " tone";
    } else {
      feedbackVerdictEl.textContent =
        "Not quite: " + card.toneLabel + " tone (you chose " + TONE_LABELS[selectedTone] + ")";
    }

    feedbackGlossEl.textContent = card.romanization + " (" + card.meaning + ")";
    fbConsonantEl.textContent = card.consonant;
    fbSyllableEl.textContent = card.syllableType;
    fbMarkEl.textContent = card.toneMark;
    feedbackRuleEl.textContent = card.rule;
    feedbackPanelEl.hidden = false;

    updateHud();
  }

  function renderSummary() {
    state.completed = true;
    stageEl.hidden = true;
    summaryEl.hidden = false;

    summaryHeadingEl.textContent = "Final score: " + state.score + " / " + CARDS.length;

    if (state.score === CARDS.length) {
      summaryNoteEl.textContent =
        "Clean sweep across all five Standard Thai tones, including leading silent ห.";
    } else if (state.score >= 3) {
      summaryNoteEl.textContent =
        "Solid start. Review the missed rule breakdowns below, then drill the full 300-card set for speed.";
    } else {
      summaryNoteEl.textContent =
        "Tone rules get fast with repetition. Use the tone rules table below as a reference and try another round.";
    }

    summaryListEl.innerHTML = "";
    state.history.forEach(function (entry) {
      var li = document.createElement("li");
      li.className = "summary-item";

      var left = document.createElement("div");
      left.className = "summary-word";

      var thaiSpan = document.createElement("span");
      thaiSpan.className = "summary-thai";
      thaiSpan.setAttribute("lang", "th");
      thaiSpan.textContent = entry.card.thai;

      var romanSpan = document.createElement("span");
      romanSpan.className = "summary-roman";
      romanSpan.textContent =
        entry.card.romanization + " (" + entry.card.meaning + ") : " + entry.card.toneLabel;

      left.appendChild(thaiSpan);
      left.appendChild(romanSpan);

      var right = document.createElement("span");
      right.className = "summary-result " + (entry.isCorrect ? "is-correct" : "is-wrong");
      right.textContent = entry.isCorrect
        ? "Correct"
        : "Picked " + TONE_LABELS[entry.selectedTone];

      li.appendChild(left);
      li.appendChild(right);
      summaryListEl.appendChild(li);
    });

    updateHud();
  }

  function advance() {
    if (!state.answered) {
      return;
    }
    if (state.index < CARDS.length - 1) {
      state.index += 1;
      renderCard();
    } else {
      renderSummary();
    }
  }

  function restart() {
    state.index = 0;
    state.score = 0;
    state.answered = false;
    state.completed = false;
    state.history = [];
    renderCard();
  }

  hintToggleEl.addEventListener("click", function () {
    setHintOpen(hintPanelEl.hidden);
  });

  choiceButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var tone = btn.getAttribute("data-tone");
      if (tone) {
        handleAnswer(tone);
      }
    });
  });

  nextCardBtn.addEventListener("click", advance);
  restartBtn.addEventListener("click", restart);

  document.addEventListener("keydown", function (event) {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    var target = event.target;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    ) {
      return;
    }

    if (!state.completed && !state.answered) {
      var keyIndex = parseInt(event.key, 10) - 1;
      if (keyIndex >= 0 && keyIndex < TONE_ORDER.length) {
        event.preventDefault();
        handleAnswer(TONE_ORDER[keyIndex]);
      }
      return;
    }

    if (!state.completed && state.answered && event.key === "Enter") {
      if (target && (target.tagName === "A" || target === hintToggleEl)) {
        return;
      }
      event.preventDefault();
      advance();
    }
  });

  renderCard();
})();
