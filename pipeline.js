const intents = {
  lights: ["light", "lights", "lamp", "dark", "bright"],
  weather: ["weather", "rain", "hot", "cold", "temperature"],
  music: ["music", "song", "play", "sing"]
};
const defaultIntents = {};
for (const k in intents) defaultIntents[k] = intents[k].slice();

const replies = {
  lights: "Turning the lights on.",
  weather: "Checking the weather.",
  music: "Playing some music.",
  unknown: "Sorry, I did not understand that.",
  tie: "I am not sure which one you mean. Can you rephrase?"
};

function $(id) { return document.getElementById(id); }
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

const cmd = $("cmd");
const stages = [1, 2, 3, 4, 5].map(function (n) { return $("st" + n); });
const outs = [1, 2, 3, 4, 5].map(function (n) { return $("out" + n); });
let timers = [];

// ---------- the logic ----------
function clean(text) {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim().split(/\s+/).filter(Boolean);
}

function analyse(words) {
  const scores = {};
  for (const name in intents) {
    scores[name] = words.filter(function (w) { return intents[name].includes(w); }).length;
  }
  const sorted = Object.keys(scores).sort(function (a, b) { return scores[b] - scores[a]; });
  const top = sorted[0], second = sorted[1];
  let best;
  if (scores[top] === 0) best = "unknown";
  else if (second && scores[second] === scores[top]) best = "tie";
  else best = top;
  let total = 0;
  for (const n in scores) total += scores[n];
  const confidence = (best === "unknown" || best === "tie") ? 0 : Math.round(scores[top] / total * 100);
  return { scores: scores, best: best, confidence: confidence };
}

function explain(words, r) {
  if (r.best === "unknown") return "No word matched any keyword list, so the assistant used its fallback reply.";
  if (r.best === "tie") return "Two or more intents got the same score, so the assistant could not choose. Real assistants use extra context to break ties.";
  const matched = words.filter(function (w) { return intents[r.best].includes(w); });
  return "Matched keyword(s): " + matched.join(", ") + " \u2192 " + r.best + " intent. Confidence is its share of all matches (" + r.confidence + "%).";
}

// ---------- running the pipeline ----------
function run() {
  const raw = cmd.value;
  const words = clean(raw);
  if (words.length === 0) {
    $("explain").textContent = "Type a command first.";
    return;
  }
  const r = analyse(words);
  if (window.orbPulse) window.orbPulse();

  timers.forEach(clearTimeout);
  timers = [];
  stages.forEach(function (s) { s.classList.remove("active", "done"); });
  outs.forEach(function (o) { o.textContent = ""; });
  $("explain").textContent = "";

  const steps = [
    function () { outs[0].textContent = "\u201C" + raw.trim() + "\u201D"; },
    function () {
      words.forEach(function (w) { outs[1].appendChild(el("span", "chip", w)); });
    },
    function () {
      for (const name in r.scores) {
        const row = el("div", "bar-row" + (name === r.best ? " winner" : ""));
        row.appendChild(el("span", null, name + " (" + r.scores[name] + ")"));
        const bar = el("div", "bar");
        bar.style.width = r.scores[name] * 40 + "px";
        row.appendChild(bar);
        outs[2].appendChild(row);
      }
    },
    function () {
      let label = "Intent: " + r.best;
      if (r.best === "unknown") label = "No intent found";
      if (r.best === "tie") label = "Tie: unsure";
      outs[3].appendChild(el("div", null, label));
      outs[3].appendChild(el("div", null, "Confidence: " + r.confidence + "%"));
    },
    function () {
      outs[4].appendChild(el("div", "badge", r.best.toUpperCase()));
      outs[4].appendChild(el("div", null, replies[r.best]));
    }
  ];

  steps.forEach(function (fn, i) {
    timers.push(setTimeout(function () {
      if (i > 0) {
        stages[i - 1].classList.remove("active");
        stages[i - 1].classList.add("done");
      }
      stages[i].classList.add("active");
      fn();
      if (i === steps.length - 1) {
        $("explain").textContent = explain(words, r);
        checkChallenges(words, r);
      }
    }, i * 450));
  });
}

$("go").addEventListener("click", run);
cmd.addEventListener("keydown", function (e) {
  if (e.key === "Enter") run();
});

// ---------- example buttons ----------
["play some music", "whats the weather", "turn on the lights"].forEach(function (t) {
  const b = el("button", "ex", t);
  b.addEventListener("click", function () { cmd.value = t; run(); });
  $("examples").appendChild(b);
});

// ---------- break it ----------
const breakCases = [
  { title: "Typos", text: "plya some msuic",
    why: "'plya' and 'msuic' are not in any keyword list, so nothing matches. People read typos easily. Keyword rules do not." },
  { title: "Same meaning, different word", text: "its freezing in here",
    why: "'freezing' means cold, but only the exact word 'cold' is in the list. The assistant has no idea the words are related." },
  { title: "Negation", text: "do not play music",
    why: "The word 'not' means nothing to the rules, so this still plays music. Meaning is more than a bag of keywords." },
  { title: "Ambiguity", text: "play the weather",
    why: "One keyword for music and one for weather gives a tie. Real assistants use context to decide." }
];
breakCases.forEach(function (c) {
  const card = el("div", "card");
  card.appendChild(el("h3", null, c.title));
  card.appendChild(el("p", null, "Try: \u201C" + c.text + "\u201D"));
  const btn = el("button", null, "Try it");
  btn.addEventListener("click", function () {
    cmd.value = c.text;
    card.classList.add("open");
    $("pipeline").scrollIntoView({ behavior: "smooth" });
    run();
  });
  card.appendChild(btn);
  card.appendChild(el("div", "why", "Why it fails: " + c.why));
  $("breakcards").appendChild(card);
});

// ---------- teach it ----------
function renderKeywords() {
  const box = $("kwlists");
  box.textContent = "";
  for (const name in intents) {
    const row = el("div", "kwrow");
    row.appendChild(el("strong", null, name + ": "));
    intents[name].forEach(function (w) { row.appendChild(el("span", "chip", w)); });
    box.appendChild(row);
  }
}
function fillSelect() {
  const sel = $("newintent");
  sel.textContent = "";
  Object.keys(intents).forEach(function (name) {
    const o = el("option", null, name);
    o.value = name;
    sel.appendChild(o);
  });
}
$("addword").addEventListener("click", function () {
  const w = clean($("newword").value)[0];
  const msg = $("teachmsg");
  if (!w) { msg.textContent = "Type one word first."; return; }
  for (const n in intents) {
    if (intents[n].includes(w)) {
      msg.textContent = "'" + w + "' is already a keyword for " + n + ".";
      return;
    }
  }
  const name = $("newintent").value;
  intents[name].push(w);
  msg.textContent = "Taught! '" + w + "' now counts as " + name + ". Go back up and try your command again.";
  $("newword").value = "";
  renderKeywords();
});
$("resetwords").addEventListener("click", function () {
  for (const n in defaultIntents) intents[n] = defaultIntents[n].slice();
  renderKeywords();
  $("teachmsg").textContent = "Keywords reset.";
});

// ---------- challenges ----------
const challenges = [
  { text: "Make it play music.",
    check: function (w, r) { return r.best === "music"; } },
  { text: "Turn on the lights using only 2 words or fewer.",
    check: function (w, r) { return r.best === "lights" && w.length <= 2; } },
  { text: "Get the weather reply without typing the word 'weather'.",
    check: function (w, r) { return r.best === "weather" && !w.includes("weather"); } },
  { text: "Make it fail on purpose: get the fallback reply.",
    check: function (w, r) { return r.best === "unknown"; } }
];
const doneList = challenges.map(function () { return false; });

function renderChallenges() {
  const box = $("challenges");
  box.textContent = "";
  challenges.forEach(function (c, i) {
    const mark = doneList[i] ? "\u2705 " : "\u2B1C ";
    box.appendChild(el("div", "challenge" + (doneList[i] ? " done" : ""), mark + c.text));
  });
  $("progress").textContent = doneList.filter(Boolean).length + " / " + challenges.length + " complete";
}
function checkChallenges(w, r) {
  challenges.forEach(function (c, i) {
    if (!doneList[i] && c.check(w, r)) doneList[i] = true;
  });
  renderChallenges();
}

// ---------- start ----------
renderKeywords();
fillSelect();
renderChallenges();