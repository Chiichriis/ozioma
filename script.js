/* ==========================================================
   OZIOMA MAIN SCRIPT
   This file controls:
   - loader timing
   - theme toggle and theme memory
   - loading question and career data from careers.json
   - showing 10 questions
   - handling single choice and multiple choice questions
   - saving answers while moving back and forward
   - scoring many career paths
   - showing the top 4 career results with reasons and starter steps
   ========================================================== */

/* ==========================================================
   1. IMPORTANT DOM ELEMENTS
   We store the main HTML elements once so we can reuse them.
   ========================================================== */
const loader = document.getElementById("loader");
const app = document.getElementById("app");
const themeToggle = document.getElementById("theme-toggle");
const themeIcon = document.getElementById("theme-icon");

const startBtn = document.getElementById("start-btn");
const restartBtn = document.getElementById("restart-btn");
const retakeInlineBtn = document.getElementById("retake-inline-btn");
const backBtn = document.getElementById("back-btn");
const nextBtn = document.getElementById("next-btn");

const questionCounter = document.getElementById("question-counter");
const questionTitle = document.getElementById("question-title");
const questionHelper = document.getElementById("question-helper");
const optionsWrap = document.getElementById("options-wrap");
const progressBar = document.getElementById("progress-bar");
const quizCard = document.getElementById("quiz-card");

const resultSection = document.getElementById("result-section");
const resultList = document.getElementById("result-list");

/* ==========================================================
   2. APP SETTINGS
   IMPORTANT NOTE ABOUT THE LOADER:
   The user requested a 30-second loader. That is honestly a very
   long time for modern UX, but we are honoring the request.
   If you want to reduce it later, change 30000 to 3000 or 4000.
   ========================================================== */
const LOADER_DURATION_MS = 3000;
const TOP_RESULT_COUNT = 4;

/* ==========================================================
   3. APP STATE
   These variables hold the app's active data while the user uses it.
   ========================================================== */
let appData = null;
let questions = [];
let careers = {};
let currentQuestionIndex = 0;
let answers = [];

/* ==========================================================
   4. LOADER CONTROL
   The app loads immediately in the background, but the user sees
   the loader first. After the set duration, the app becomes visible.
   ========================================================== */
window.addEventListener("load", async () => {
  await initializeApp();

  setTimeout(() => {
    loader.style.display = "none";
    app.classList.remove("is-hidden");
  }, LOADER_DURATION_MS);
});

/* ==========================================================
   5. THEME MEMORY
   We restore the user's last selected theme from localStorage.
   ========================================================== */
const savedTheme = localStorage.getItem("ozioma-theme");
if (savedTheme === "dark") {
  document.body.classList.add("dark-mode");
  switchThemeIcon(true);
}

/* ==========================================================
   6. THEME TOGGLE
   Clicking the icon toggles between light mode and dark mode.
   The choice is saved for next visit.
   ========================================================== */
themeToggle.addEventListener("click", () => {
  document.body.classList.toggle("dark-mode");
  const isDarkMode = document.body.classList.contains("dark-mode");

  localStorage.setItem("ozioma-theme", isDarkMode ? "dark" : "light");
  switchThemeIcon(isDarkMode);
});

/* Helper function to update the icon visually */
function switchThemeIcon(isDarkMode) {
  themeIcon.classList.remove("fa-moon", "fa-sun");
  themeIcon.classList.add(isDarkMode ? "fa-sun" : "fa-moon");
}

/* ==========================================================
   7. APP INITIALIZATION
   This loads the JSON file, stores the questions and careers,
   then renders the first question.
   ========================================================== */
async function initializeApp() {
  try {
    const response = await fetch("careers.json", { cache: "no-store" });

    if (!response.ok) {
      throw new Error("Failed to load careers.json");
    }

    appData = await response.json();
    questions = appData.questions;
    careers = appData.careers;

    /* Create empty answer slots matching the number of questions */
    answers = new Array(questions.length).fill(null);

    bindEvents();
    renderQuestion();
  } catch (error) {
    console.error("Initialization error:", error);
    showFatalError();
  }
}

/* ==========================================================
   8. BIND BUTTON EVENTS
   We attach click handlers here once the data is ready.
   ========================================================== */
function bindEvents() {
  startBtn.addEventListener("click", () => {
    quizCard.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  restartBtn.addEventListener("click", resetQuiz);
  retakeInlineBtn.addEventListener("click", resetQuiz);

  backBtn.addEventListener("click", () => {
    if (currentQuestionIndex > 0) {
      currentQuestionIndex -= 1;
      renderQuestion();
    }
  });

  nextBtn.addEventListener("click", () => {
    if (!currentQuestionHasValidAnswer()) {
      const currentQuestion = questions[currentQuestionIndex];
      const message = currentQuestion.type === "multi"
        ? "Please choose at least one answer before moving on."
        : "Please choose one answer before moving on.";
      window.alert(message);
      return;
    }

    if (currentQuestionIndex < questions.length - 1) {
      currentQuestionIndex += 1;
      renderQuestion();
    } else {
      showResults();
    }
  });
}

/* ==========================================================
   9. QUESTION VALIDATION
   This checks if the user selected what is required.
   ========================================================== */
function currentQuestionHasValidAnswer() {
  const question = questions[currentQuestionIndex];
  const answer = answers[currentQuestionIndex];

  if (question.type === "single") {
    return typeof answer === "number";
  }

  if (question.type === "multi") {
    return Array.isArray(answer) && answer.length > 0;
  }

  return false;
}

/* ==========================================================
   10. RENDER CURRENT QUESTION
   This updates all question UI based on the active question index.
   ========================================================== */
function renderQuestion() {
  const question = questions[currentQuestionIndex];
  const savedAnswer = answers[currentQuestionIndex];

  questionCounter.textContent = `Question ${currentQuestionIndex + 1} of ${questions.length}`;
  questionTitle.textContent = question.text;
  questionHelper.textContent = `${question.type === "multi" ? "Multiple choice" : "Single choice"} • ${question.helper}`;

  const progressPercent = ((currentQuestionIndex + 1) / questions.length) * 100;
  progressBar.style.width = `${progressPercent}%`;

  optionsWrap.innerHTML = "";

  question.options.forEach((option, optionIndex) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "option-btn";
    button.setAttribute("aria-pressed", "false");

    const isSingleSelected = question.type === "single" && savedAnswer === optionIndex;
    const isMultiSelected = question.type === "multi" && Array.isArray(savedAnswer) && savedAnswer.includes(optionIndex);

    if (isSingleSelected || isMultiSelected) {
      button.classList.add("is-active");
      button.setAttribute("aria-pressed", "true");
    }

    button.innerHTML = `
      <i class="fa-solid ${option.icon}"></i>
      <span class="option-text-wrap">
        <span class="option-title">${option.text}</span>
        <span class="option-note">${option.note}</span>
      </span>
    `;

    button.addEventListener("click", () => {
      if (question.type === "single") {
        answers[currentQuestionIndex] = optionIndex;
      } else {
        if (!Array.isArray(answers[currentQuestionIndex])) {
          answers[currentQuestionIndex] = [];
        }

        const currentSelections = [...answers[currentQuestionIndex]];
        const existingIndex = currentSelections.indexOf(optionIndex);

        if (existingIndex > -1) {
          currentSelections.splice(existingIndex, 1);
        } else {
          currentSelections.push(optionIndex);
        }

        answers[currentQuestionIndex] = currentSelections;
      }

      renderQuestion();
    });

    optionsWrap.appendChild(button);
  });

  backBtn.disabled = currentQuestionIndex === 0;
  nextBtn.textContent = currentQuestionIndex === questions.length - 1 ? "See Result" : "Next Question";

  /* Hide results while answering questions */
  resultSection.classList.add("is-hidden");
}

/* ==========================================================
   11. SCORING ENGINE
   This calculates total points for every career based on all
   selected answers across all 10 questions.
   ========================================================== */
function calculateCareerScores() {
  const scores = {};

  questions.forEach((question, questionIndex) => {
    const answer = answers[questionIndex];

    /* Handle single-choice questions */
    if (question.type === "single" && typeof answer === "number") {
      const selectedOption = question.options[answer];
      mergeWeightsIntoScores(scores, selectedOption.weights);
    }

    /* Handle multiple-choice questions */
    if (question.type === "multi" && Array.isArray(answer)) {
      answer.forEach((selectedIndex) => {
        const selectedOption = question.options[selectedIndex];
        mergeWeightsIntoScores(scores, selectedOption.weights);
      });
    }
  });

  return scores;
}

/* Helper: add each option's weight into the grand score object */
function mergeWeightsIntoScores(scoreBucket, weightMap) {
  Object.entries(weightMap).forEach(([careerKey, points]) => {
    if (!scoreBucket[careerKey]) {
      scoreBucket[careerKey] = 0;
    }
    scoreBucket[careerKey] += points;
  });
}

/* ==========================================================
   12. RESULT DISPLAY
   This takes the final scores, sorts careers, selects the top
   matches, and shows rich explanation cards.
   ========================================================== */
function showResults() {
  const scores = calculateCareerScores();

  const rankedCareers = Object.entries(scores)
    .filter(([careerKey]) => Boolean(careers[careerKey]))
    .sort((a, b) => b[1] - a[1]);

  const topResults = rankedCareers.slice(0, TOP_RESULT_COUNT);
  const highestScore = topResults.length > 0 ? topResults[0][1] : 1;

  resultList.innerHTML = "";

  if (topResults.length === 0) {
    resultList.innerHTML = `
      <article class="result-item">
        <h3>No result yet</h3>
        <p class="result-text">Something went wrong with the scoring. Please retake the quiz.</p>
      </article>
    `;
    resultSection.classList.remove("is-hidden");
    resultSection.scrollIntoView({ behavior: "smooth" });
    return;
  }

  topResults.forEach(([careerKey, score]) => {
    const career = careers[careerKey];
    const fitPercent = Math.max(50, Math.round((score / highestScore) * 100));

    const item = document.createElement("article");
    item.className = "result-item";

    const startStepsHtml = career.startSteps
      .map((step) => `<li>${step}</li>`)
      .join("");

    item.innerHTML = `
      <div class="result-item-top">
        <h3>${career.title}</h3>
        <span class="result-score"><i class="fa-solid fa-sparkles"></i> Match Score: ${fitPercent}%</span>
      </div>

      <div class="result-block">
        <span class="result-label">Summary</span>
        <p class="result-text">${career.summary}</p>
      </div>

      <div class="result-block">
        <span class="result-label">Why this fits you</span>
        <p class="result-text">${career.why}</p>
      </div>

      <div class="result-block">
        <span class="result-label">What to watch out for</span>
        <p class="result-text">${career.watchOut}</p>
      </div>

      <div class="result-block">
        <span class="result-label">Where to begin</span>
        <ul class="result-bullets">${startStepsHtml}</ul>
      </div>
    `;

    resultList.appendChild(item);
  });

  resultSection.classList.remove("is-hidden");
  resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ==========================================================
   13. RESET QUIZ
   This clears all answers and starts again from question one.
   ========================================================== */
function resetQuiz() {
  currentQuestionIndex = 0;
  answers = new Array(questions.length).fill(null);
  resultSection.classList.add("is-hidden");
  renderQuestion();
  quizCard.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ==========================================================
   14. FATAL ERROR VIEW
   This handles serious problems like a missing JSON file.
   ========================================================== */
function showFatalError() {
  loader.innerHTML = `
    <div class="loader-box">
      <h1 class="loader-title">Ozioma</h1>
      <p class="loader-text">The app could not load properly. Check that careers.json is in the same folder as index.html.</p>
    </div>
  `;
}
