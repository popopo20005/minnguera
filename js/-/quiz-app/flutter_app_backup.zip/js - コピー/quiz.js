// Ensure storage.js functions are available
if (typeof openDB !== 'function') {
    console.error("storage.js seems not loaded or initialized before quiz.js");
}

// --- DOM Element References ---
const quizView = document.getElementById('quiz-view');
const categorySelectionArea = document.getElementById('category-selection-area');
const quizCategorySelect = document.getElementById('quiz-category');
 const startSelectedQuizBtn = document.getElementById('start-selected-quiz-btn');
 const startAllQuizBtn = document.getElementById('start-all-quiz-btn');
 const startIncorrectQuizBtn = document.getElementById('start-incorrect-quiz-btn');
 const quizSetSelectionArea = document.createElement('div'); // Create area dynamically or add to HTML
 const quizSetSelect = document.createElement('select');    // Create select dynamically or add to HTML
 const startQuizSetBtn = document.createElement('button'); // Create button dynamically or add to HTML

 const quizArea = document.getElementById('quiz-area');
const quizCategoryDisplay = document.getElementById('quiz-category-display');
const quizProgress = document.getElementById('quiz-progress');
const quizQuestion = document.getElementById('quiz-question');
const quizTrueBtn = document.getElementById('quiz-true-btn');
const quizFalseBtn = document.getElementById('quiz-false-btn');
const quizFeedback = document.getElementById('quiz-feedback');
const quizResult = document.getElementById('quiz-result');
const quizExplanation = document.getElementById('quiz-explanation');
const nextQuestionBtn = document.getElementById('next-question-btn');
const quitQuizBtn = document.getElementById('quit-quiz-btn'); // Added reference

const quizEndArea = document.getElementById('quiz-end-area');
const quizFinalScore = document.getElementById('quiz-final-score');
const backToMenuFromQuizBtn = document.getElementById('back-to-menu-from-quiz-btn'); // Already handled by main.js

// --- Quiz State Variables ---
let currentQuizProblems = [];
let currentProblemIndex = 0;
let correctAnswers = 0;
let currentCategoryName = '';

// --- Initialization & Category Loading ---
// Called by main.js when switching to the quiz view
async function loadCategoriesForQuizSelection() {
    console.log("Loading categories for quiz selection...");
    try {
        const categories = await getAllCategories();
        quizCategorySelect.innerHTML = '<option value="">カテゴリー選択...</option>'; // Reset
        if (categories.length === 0) {
            quizCategorySelect.innerHTML = '<option value="">カテゴリーなし</option>';
            startSelectedQuizBtn.disabled = true;
        } else {
            categories.forEach(cat => {
                const option = document.createElement('option');
                option.value = cat;
                option.textContent = cat;
                quizCategorySelect.appendChild(option);
            });
            startSelectedQuizBtn.disabled = false;
          }
          // Check if there are any incorrect problems to enable the button
          console.log("[quiz.js loadCategories] Calling getAllHistory to check for incorrect problems...");
          const allHistory = await getAllHistory();
          const incorrectEntries = allHistory.filter(entry => entry.isCorrect === false);
          const incorrectIds = [...new Set(incorrectEntries.map(entry => entry.problemId))]; // Get unique problem IDs
          console.log("[quiz.js loadCategories] Found incorrect history problem IDs:", incorrectIds);
          startIncorrectQuizBtn.disabled = incorrectIds.length === 0;
          console.log(`[quiz.js loadCategories] 'Start Incorrect Quiz' button disabled state set to: ${startIncorrectQuizBtn.disabled}`);

          // Load Quiz Sets into the new select element
          await loadQuizSetsForSelection();

      } catch (error) {
         console.error("Failed to load categories or quiz sets for quiz:", error);
         alert("クイズ用のカテゴリーまたは問題集の読み込みに失敗しました。");
     }
      resetQuizView(); // Ensure view is in initial state
 }

 // Function to load quiz sets into the selection dropdown
 async function loadQuizSetsForSelection() {
     try {
         console.log("[quiz.js loadQuizSets] Loading quiz sets for selection...");
         const quizSets = await getAllQuizSets(); // Assumes getAllQuizSets is available from storage.js

         // Prepare the selection area (add elements to the DOM if not already present)
         // This part assumes you might add the elements directly to index.html later
         // or dynamically create and append them here.
         // For dynamic creation:
         quizSetSelectionArea.innerHTML = ''; // Clear previous content
         quizSetSelectionArea.id = 'quiz-set-selection-area'; // Assign an ID if needed
         const label = document.createElement('label');
         label.htmlFor = 'quiz-set-select';
         label.textContent = '保存した問題集で開始:';
         quizSetSelect.id = 'quiz-set-select';
         startQuizSetBtn.id = 'start-quiz-set-btn';
         startQuizSetBtn.textContent = '選択した問題集で開始';

         quizSetSelectionArea.appendChild(label);
         quizSetSelectionArea.appendChild(quizSetSelect);
         quizSetSelectionArea.appendChild(startQuizSetBtn);

         // Find a place to insert the new selection area in the DOM
         // Example: Insert after the category selection area
         const catSelectArea = document.getElementById('category-selection-area');
         if (catSelectArea && !document.getElementById('quiz-set-selection-area')) { // Insert only if not exists
             catSelectArea.parentNode.insertBefore(quizSetSelectionArea, catSelectArea.nextSibling);
             // Add some spacing
             const hr = document.createElement('hr');
             catSelectArea.parentNode.insertBefore(hr, quizSetSelectionArea);
         }


         quizSetSelect.innerHTML = '<option value="">問題集を選択...</option>'; // Reset
         if (quizSets.length === 0) {
             quizSetSelect.innerHTML = '<option value="">問題集なし</option>';
             startQuizSetBtn.disabled = true;
         } else {
             quizSets.forEach(set => {
                 const option = document.createElement('option');
                 option.value = set.id; // Use quiz set ID as value
                 option.textContent = `${set.name} (${set.problemIds.length}問)`;
                 quizSetSelect.appendChild(option);
             });
             startQuizSetBtn.disabled = false;
         }
         console.log("[quiz.js loadQuizSets] Quiz sets loaded.");
     } catch (error) {
         console.error("Failed to load quiz sets for selection:", error);
         // Handle error - maybe disable the quiz set selection
         if(quizSetSelect) quizSetSelect.innerHTML = '<option value="">読込エラー</option>';
         if(startQuizSetBtn) startQuizSetBtn.disabled = true;
     }
 }

function setupQuizEventListeners() {
    // Ensure listeners are added only once
    if (!startSelectedQuizBtn.dataset.listenerAttached) {
        startSelectedQuizBtn.addEventListener('click', () => startQuiz('selected'));
        startSelectedQuizBtn.dataset.listenerAttached = 'true';
    }
    if (!startAllQuizBtn.dataset.listenerAttached) {
        startAllQuizBtn.addEventListener('click', () => startQuiz('all'));
        startAllQuizBtn.dataset.listenerAttached = 'true';
    }
    if (!startIncorrectQuizBtn.dataset.listenerAttached) {
         startIncorrectQuizBtn.addEventListener('click', () => startQuiz('incorrect'));
         startIncorrectQuizBtn.dataset.listenerAttached = 'true';
     }
     // Add listener for the new quiz set start button
     if (!startQuizSetBtn.dataset.listenerAttached) {
         startQuizSetBtn.addEventListener('click', () => startQuiz('quizSet'));
         startQuizSetBtn.dataset.listenerAttached = 'true';
     }
     if (!quizTrueBtn.dataset.listenerAttached) {
        quizTrueBtn.addEventListener('click', () => handleAnswer(true));
        quizTrueBtn.dataset.listenerAttached = 'true';
    }
    if (!quizFalseBtn.dataset.listenerAttached) {
        quizFalseBtn.addEventListener('click', () => handleAnswer(false));
        quizFalseBtn.dataset.listenerAttached = 'true';
    }
    if (!nextQuestionBtn.dataset.listenerAttached) {
        nextQuestionBtn.addEventListener('click', displayNextQuestion);
        nextQuestionBtn.dataset.listenerAttached = 'true';
    }
    if (!quitQuizBtn.dataset.listenerAttached) { // Added listener for quit button
        quitQuizBtn.addEventListener('click', handleQuitQuiz);
        quitQuizBtn.dataset.listenerAttached = 'true';
    }
}

// --- Quiz Logic ---

async function startQuiz(type) {
    console.log(`Starting quiz type: ${type}`);
    currentProblemIndex = 0;
    correctAnswers = 0;
    currentQuizProblems = [];
    currentCategoryName = '';

    try {
        switch (type) {
            case 'selected':
                const selectedCategory = quizCategorySelect.value;
                if (!selectedCategory) {
                    alert("カテゴリーを選択してください。");
                    return;
                }
                currentQuizProblems = await getProblemsByCategory(selectedCategory);
                currentCategoryName = selectedCategory;
                break;
            case 'all':
                currentQuizProblems = await getAllProblems();
                 currentCategoryName = '全問題';
                 break;
             case 'incorrect':
                 // Get incorrect IDs using the new method (getAllHistory + filter)
                 const allHistoryForStart = await getAllHistory();
                 const incorrectEntriesForStart = allHistoryForStart.filter(entry => entry.isCorrect === false);
                 const incorrectIdsForStart = [...new Set(incorrectEntriesForStart.map(entry => entry.problemId))];

                 if (incorrectIdsForStart.length === 0) {
                     alert("間違えた問題はありません。");
                     // Ensure button is disabled if somehow clicked when it shouldn't be
                     startIncorrectQuizBtn.disabled = true;
                    return;
                 }
                 // Fetch the actual problem objects using the IDs
                 const allProblems = await getAllProblems(); // Could optimize this if needed
                  currentQuizProblems = allProblems.filter(p => incorrectIdsForStart.includes(p.id));
                  currentCategoryName = '間違えた問題';
                  break;
             case 'quizSet': // Added case for starting with a quiz set
                 const selectedQuizSetId = parseInt(quizSetSelect.value, 10);
                 if (!selectedQuizSetId) {
                     alert("問題集を選択してください。");
                     return;
                 }
                 const quizSet = await getQuizSetById(selectedQuizSetId); // Assumes getQuizSetById is available
                 if (!quizSet || quizSet.problemIds.length === 0) {
                     alert("選択された問題集が見つからないか、問題が含まれていません。");
                     return;
                 }
                 const allProblemsForSet = await getAllProblems();
                 // Filter problems based on IDs in the set, preserving order if needed (or shuffle later)
                 const problemIdMap = new Map(allProblemsForSet.map(p => [p.id, p]));
                 currentQuizProblems = quizSet.problemIds
                                         .map(id => problemIdMap.get(id))
                                         .filter(p => p !== undefined); // Filter out problems that might have been deleted
                 currentCategoryName = `問題集: ${quizSet.name}`; // Set display name
                 break;
             default:
                 console.error("Invalid quiz type");
                 return;
        }

        if (currentQuizProblems.length === 0) {
            alert("選択された条件に該当する問題がありません。");
            resetQuizView();
            return;
        }

        // Shuffle problems for variety
        currentQuizProblems = shuffleArray(currentQuizProblems);

        // Show quiz area, hide selection
        categorySelectionArea.style.display = 'none';
        quizArea.style.display = 'block';
        quizEndArea.style.display = 'none';

        displayNextQuestion();

    } catch (error) {
        console.error("Failed to start quiz:", error);
        alert(`クイズの開始に失敗しました: ${error.message || error}`);
        resetQuizView();
    }
}

function displayNextQuestion() {
    quizFeedback.style.display = 'none'; // Hide feedback from previous question
    quizTrueBtn.disabled = false;
    quizFalseBtn.disabled = false;

    if (currentProblemIndex < currentQuizProblems.length) {
        const problem = currentQuizProblems[currentProblemIndex];
        quizCategoryDisplay.textContent = `カテゴリー: ${problem.category}`; // Show category of current question
        quizProgress.textContent = `問題 ${currentProblemIndex + 1} / ${currentQuizProblems.length}`;
        quizQuestion.textContent = problem.question;
    } else {
        // Quiz finished
        endQuiz();
    }
}

async function handleAnswer(userAnswer) {
    quizTrueBtn.disabled = true;
    quizFalseBtn.disabled = true;

    const problem = currentQuizProblems[currentProblemIndex];
    const correctAnswer = problem.answer;
    const isCorrect = (userAnswer === correctAnswer);

    quizFeedback.style.display = 'block';
    quizExplanation.textContent = `解説: ${problem.explanation}`;

    if (isCorrect) {
        correctAnswers++;
        quizResult.textContent = "正解！";
        quizFeedback.className = 'correct'; // Use class for styling
    } else {
        quizResult.textContent = `不正解... (正解は ${correctAnswer ? '○' : '×'})`;
        quizFeedback.className = 'incorrect';
    }

    // Save to history
    try {
        await addHistory({
            problemId: problem.id,
            isCorrect: isCorrect,
            category: problem.category // Store category for filtering history
        });
    } catch (error) {
        console.error("Failed to save history:", error);
        // Non-critical error, maybe notify user subtly
    }

    currentProblemIndex++; // Move to next index *after* processing current answer
}

function endQuiz() {
    quizArea.style.display = 'none';
    quizEndArea.style.display = 'block';
     quizFinalScore.textContent = `結果: ${correctAnswers} / ${currentQuizProblems.length} 正解`;

      // Removed the call to loadCategoriesForQuizSelection() here.
      // The quiz end screen will now persist until the user clicks "Back to Menu".
      // Category selection screen will refresh when the user navigates back to it.
 }

 function resetQuizView() {
     categorySelectionArea.style.display = 'block';
     quizArea.style.display = 'none';
     quizEndArea.style.display = 'none';
     quizFeedback.style.display = 'none';
     quizCategorySelect.selectedIndex = 0; // Reset dropdown
     // Re-enable buttons that might have been disabled
     startSelectedQuizBtn.disabled = quizCategorySelect.options.length <= 1; // Disable if only placeholder exists
     startAllQuizBtn.disabled = false; // Assuming there might always be problems
     // Check incorrect button status again using the new method
     getAllHistory().then(allHistory => {
         const incorrectEntries = allHistory.filter(entry => entry.isCorrect === false);
         const incorrectIds = [...new Set(incorrectEntries.map(entry => entry.problemId))];
         startIncorrectQuizBtn.disabled = incorrectIds.length === 0;
         console.log(`[quiz.js resetQuizView] 'Start Incorrect Quiz' button disabled state updated to: ${startIncorrectQuizBtn.disabled}`);
     }).catch(error => {
         console.error("[quiz.js resetQuizView] Error checking incorrect history:", error);
         startIncorrectQuizBtn.disabled = true; // Disable button on error
     });
 }

function handleQuitQuiz() {
    console.log("Quitting quiz...");
    if (confirm("クイズを中止してメニューに戻りますか？\n（現在の解答状況は保存されません）")) {
        resetQuizView(); // Reset the quiz UI elements
        // Call the global showView function (made available by main.js)
        if (window.showView) {
             window.showView('menu');
         } else {
             console.error("showView function is not available globally.");
             // Fallback or error handling if showView isn't global
             alert("メニューに戻れませんでした。開発者ツールを確認してください。");
         }
     }
 }


 async function handleAnswer(userAnswer) { // Made handleAnswer async to await addHistory properly
     quizTrueBtn.disabled = true;
     quizFalseBtn.disabled = true;

     const problem = currentQuizProblems[currentProblemIndex];
     const correctAnswer = problem.answer;
     const isCorrect = (userAnswer === correctAnswer);

     quizFeedback.style.display = 'block';
     quizExplanation.textContent = `解説: ${problem.explanation}`;

     if (isCorrect) {
         correctAnswers++;
         quizResult.textContent = "正解！";
         quizFeedback.className = 'correct'; // Use class for styling
     } else {
         quizResult.textContent = `不正解... (正解は ${correctAnswer ? '○' : '×'})`;
         quizFeedback.className = 'incorrect';
     }

     // Save to history
     const historyEntryData = {
         problemId: problem.id,
         isCorrect: isCorrect,
         category: problem.category // Store category for filtering history
     };
     try {
         // Log specifically when saving an incorrect answer
         if (!isCorrect) {
             console.log("[quiz.js handleAnswer] Saving INCORRECT answer history:", historyEntryData);
         } else {
              console.log("[quiz.js handleAnswer] Saving CORRECT answer history:", historyEntryData);
          }
          await addHistory(historyEntryData);
          console.log("[quiz.js handleAnswer] History saved successfully."); // Log success
      } catch (error) {
          console.error("[quiz.js handleAnswer] Failed to save history:", error);
          // Notify user directly if saving fails
          alert(`解答履歴の保存に失敗しました。\nエラー: ${error.message || error}\n開発者コンソールで詳細を確認してください。`);
          // Removed duplicated lines that were here
      }

      currentProblemIndex++; // Move to next index *after* processing current answer
  }


 // --- Utility Functions ---
 function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]]; // Swap elements
    }
    return array;
}

// --- Initial Setup ---
setupQuizEventListeners();

 // Function called by quizSetManager.js to start a quiz with specific IDs
 async function startQuizWithProblemIds(setName, problemIds) {
     console.log(`Starting quiz with problem set "${setName}" and IDs:`, problemIds);
     currentProblemIndex = 0;
     correctAnswers = 0;
     currentQuizProblems = [];
     currentCategoryName = `問題集: ${setName}`; // Set display name

     if (!problemIds || problemIds.length === 0) {
         alert("問題集に問題が含まれていません。");
         resetQuizView(); // Go back to selection
         return;
     }

     try {
         // Fetch the actual problem objects using the IDs
         const allProblems = await getAllProblems();
         const problemIdMap = new Map(allProblems.map(p => [p.id, p]));
         currentQuizProblems = problemIds
                                 .map(id => problemIdMap.get(id))
                                 .filter(p => p !== undefined); // Filter out deleted problems

         if (currentQuizProblems.length === 0) {
             alert("問題集に含まれる問題が見つかりませんでした（削除された可能性があります）。");
             resetQuizView();
             return;
         }

         // Shuffle problems for variety
         currentQuizProblems = shuffleArray(currentQuizProblems);

         // Show quiz area, hide selection
         categorySelectionArea.style.display = 'none';
         // Hide quiz set selection area if it was dynamically added and visible
         const quizSetArea = document.getElementById('quiz-set-selection-area');
         if (quizSetArea) quizSetArea.style.display = 'none';

         quizArea.style.display = 'block';
         quizEndArea.style.display = 'none';

         displayNextQuestion();

     } catch (error) {
         console.error("Failed to start quiz with problem IDs:", error);
         alert(`問題集でのクイズ開始に失敗しました: ${error.message || error}`);
         resetQuizView();
     }
 }
 // Make the function globally accessible
 window.startQuizWithProblemIds = startQuizWithProblemIds;


  // Make loadCategoriesForQuizSelection globally accessible if called from main.js
  window.loadCategoriesForQuizSelection = loadCategoriesForQuizSelection;


  // NOTE: The original handleAnswer function was moved and made async above to handle the alert correctly.
  // The previous location of handleAnswer is removed by this diff. Ensure no duplication.
