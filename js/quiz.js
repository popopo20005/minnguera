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

// Quiz set selection elements - will be created dynamically and reused
let quizSetSelectionArea = null;
let quizSetSelect = null;
let startQuizSetBtn = null;
let startQuizSetIncorrectBtn = null; // 追加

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

const incorrectProblemSelectionModal = document.getElementById('incorrect-problem-selection-modal');
const incorrectProblemList = document.getElementById('incorrect-problem-list');
const selectAllIncorrectBtn = document.getElementById('select-all-incorrect-btn');
const deselectAllIncorrectBtn = document.getElementById('deselect-all-incorrect-btn');
const startQuizWithSelectedIncorrectBtn = document.getElementById('start-quiz-with-selected-incorrect-btn');
const cancelIncorrectSelectionBtn = document.getElementById('cancel-incorrect-selection-btn');

// --- State for incorrect selection ---
let incorrectProblemsForSelection = [];
let incorrectSelectionMode = null; // 'all', 'category', 'quizSet'
let incorrectSelectionCategory = null;
let incorrectSelectionQuizSetId = null;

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
      
      // Re-setup event listeners after loading categories
      setupQuizEventListeners();
 }

 // Function to load quiz sets into the selection dropdown
 async function loadQuizSetsForSelection() {
     try {
         console.log("[quiz.js loadQuizSets] Loading quiz sets for selection...");
         const quizSets = await getAllQuizSets(); // Assumes getAllQuizSets is available from storage.js

         // Prepare the selection area (add elements to the DOM if not already present)
         if (!quizSetSelectionArea) {
             quizSetSelectionArea = document.getElementById('quiz-set-selection-area') || document.createElement('div');
             quizSetSelectionArea.id = 'quiz-set-selection-area';
         } else {
             quizSetSelectionArea.innerHTML = '';
         }
         if (!quizSetSelect) {
             quizSetSelect = document.getElementById('quiz-set-select') || document.createElement('select');
             quizSetSelect.id = 'quiz-set-select';
         }
         if (!startQuizSetBtn) {
             startQuizSetBtn = document.getElementById('start-selected-quiz-set-btn') || document.createElement('button');
             startQuizSetBtn.id = 'start-selected-quiz-set-btn';
         }
         if (!startQuizSetIncorrectBtn) {
            startQuizSetIncorrectBtn = document.getElementById('start-selected-quiz-set-incorrect-btn') || document.createElement('button');
            startQuizSetIncorrectBtn.id = 'start-selected-quiz-set-incorrect-btn';
         }
         // For dynamic creation:
         const label = document.createElement('label');
         label.htmlFor = 'quiz-set-select';
         label.textContent = '保存した問題集で開始:';
         startQuizSetBtn.textContent = '選択した問題集で開始';
         startQuizSetIncorrectBtn.textContent = '選択した問題集の間違い問題で開始';

         quizSetSelectionArea.appendChild(label);
         quizSetSelectionArea.appendChild(quizSetSelect);
         quizSetSelectionArea.appendChild(startQuizSetBtn);
         quizSetSelectionArea.appendChild(startQuizSetIncorrectBtn);

         // Find a place to insert the new selection area in the DOM
         const catSelectArea = document.getElementById('category-selection-area');
         console.log("[quiz.js loadQuizSets] catSelectArea found:", !!catSelectArea);
         console.log("[quiz.js loadQuizSets] quiz-set-selection-area exists:", !!document.getElementById('quiz-set-selection-area'));
         
         if (catSelectArea && !document.getElementById('quiz-set-selection-area')) { // Insert only if not exists
             catSelectArea.parentNode.insertBefore(quizSetSelectionArea, catSelectArea.nextSibling);
             // Add some spacing
             const hr = document.createElement('hr');
             catSelectArea.parentNode.insertBefore(hr, quizSetSelectionArea);
             console.log("[quiz.js loadQuizSets] Quiz set selection area inserted into DOM");
         } else {
             console.log("[quiz.js loadQuizSets] Quiz set selection area already exists or catSelectArea not found");
         }


         quizSetSelect.innerHTML = '<option value="">問題集を選択...</option>'; // Reset
         if (quizSets.length === 0) {
             quizSetSelect.innerHTML = '<option value="">問題集なし</option>';
             startQuizSetBtn.disabled = true;
             startQuizSetIncorrectBtn.disabled = true;
         } else {
             quizSets.forEach(set => {
                 const option = document.createElement('option');
                 option.value = set.id; // Use quiz set ID as value
                 option.textContent = `${set.name} (${set.problemIds.length}問)`;
                 quizSetSelect.appendChild(option);
             });
             startQuizSetBtn.disabled = false;
             startQuizSetIncorrectBtn.disabled = false;
         }
         console.log("[quiz.js loadQuizSets] Quiz sets loaded.");
     } catch (error) {
         console.error("Failed to load quiz sets for selection:", error);
         if(quizSetSelect) quizSetSelect.innerHTML = '<option value="">読込エラー</option>';
         if(startQuizSetBtn) startQuizSetBtn.disabled = true;
         if(startQuizSetIncorrectBtn) startQuizSetIncorrectBtn.disabled = true;
     }
 }

function setupQuizEventListeners() {
    // Ensure listeners are added only once
    if (startSelectedQuizBtn && !startSelectedQuizBtn.dataset.listenerAttached) {
        startSelectedQuizBtn.addEventListener('click', () => startQuiz('selected'));
        startSelectedQuizBtn.dataset.listenerAttached = 'true';
    }
    if (!startAllQuizBtn.dataset.listenerAttached) {
        startAllQuizBtn.addEventListener('click', () => startQuiz('all'));
        startAllQuizBtn.dataset.listenerAttached = 'true';
    }
    if (!startIncorrectQuizBtn.dataset.listenerAttached) {
         startIncorrectQuizBtn.addEventListener('click', async () => {
            await showIncorrectSelectionModal('all');
        });
         startIncorrectQuizBtn.dataset.listenerAttached = 'true';
     }
     // Add listener for the new quiz set start button
     if (startQuizSetBtn && !startQuizSetBtn.dataset.listenerAttached) {
         startQuizSetBtn.addEventListener('click', () => startQuiz('quizSet'));
         startQuizSetBtn.dataset.listenerAttached = 'true';
     }
    // 追加: 問題集の間違い問題のみで開始
    if (startQuizSetIncorrectBtn && !startQuizSetIncorrectBtn.dataset.listenerAttached) {
        startQuizSetIncorrectBtn.addEventListener('click', async () => {
            await showIncorrectSelectionModal('quizSet');
        });
        startQuizSetIncorrectBtn.dataset.listenerAttached = 'true';
    }
    // 追加: 選択したカテゴリーの間違い問題で開始
    const startSelectedIncorrectQuizBtn = document.getElementById('start-selected-incorrect-quiz-btn');
    if (startSelectedIncorrectQuizBtn && !startSelectedIncorrectQuizBtn.dataset.listenerAttached) {
        startSelectedIncorrectQuizBtn.addEventListener('click', async () => {
            await showIncorrectSelectionModal('category');
        });
        startSelectedIncorrectQuizBtn.dataset.listenerAttached = 'true';
    }
    // 新規: カテゴリーから問題を選んでプレイ
    const selectProblemsFromCategoryBtn = document.getElementById('select-problems-from-category-btn');
    if (selectProblemsFromCategoryBtn && !selectProblemsFromCategoryBtn.dataset.listenerAttached) {
        selectProblemsFromCategoryBtn.addEventListener('click', async () => {
            await showSelectProblemsModal('category');
        });
        selectProblemsFromCategoryBtn.dataset.listenerAttached = 'true';
    }
    // 新規: 問題集から問題を選んでプレイ
    const selectProblemsFromQuizsetBtn = document.getElementById('select-problems-from-quizset-btn');
    if (selectProblemsFromQuizsetBtn && !selectProblemsFromQuizsetBtn.dataset.listenerAttached) {
        selectProblemsFromQuizsetBtn.addEventListener('click', async () => {
            await showSelectProblemsModal('quizSet');
        });
        selectProblemsFromQuizsetBtn.dataset.listenerAttached = 'true';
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
    if (selectAllIncorrectBtn) {
        selectAllIncorrectBtn.onclick = () => {
            incorrectProblemList.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.checked = true);
        };
    }
    if (deselectAllIncorrectBtn) {
        deselectAllIncorrectBtn.onclick = () => {
            incorrectProblemList.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.checked = false);
        };
    }
    if (cancelIncorrectSelectionBtn) {
        cancelIncorrectSelectionBtn.onclick = () => {
            incorrectProblemSelectionModal.style.display = 'none';
        };
    }
    if (startQuizWithSelectedIncorrectBtn) {
        startQuizWithSelectedIncorrectBtn.onclick = () => {
            const checkedIds = Array.from(incorrectProblemList.querySelectorAll('input[type="checkbox"]:checked')).map(cb => Number(cb.value));
            if (checkedIds.length === 0) {
                alert('1問以上選択してください');
                return;
            }
            startQuizWithProblemIdsForIncorrectSelection(checkedIds);
            incorrectProblemSelectionModal.style.display = 'none';
        };
    }
}

// 初期化時にイベントリスナーを設定
setupQuizEventListeners();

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
             case 'quizSetIncorrect': // 追加: 問題集の間違い問題のみ
                 const selectedQuizSetIdIncorrect = parseInt(quizSetSelect.value, 10);
                 if (!selectedQuizSetIdIncorrect) {
                     alert("問題集を選択してください。");
                     return;
                 }
                 const quizSetIncorrect = await getQuizSetById(selectedQuizSetIdIncorrect);
                 if (!quizSetIncorrect || !quizSetIncorrect.problemIds.length) {
                     alert("選択された問題集が見つからないか、問題が含まれていません。");
                     return;
                 }
                 // 履歴から間違えた問題IDを取得
                 const allHistoryQuizSet = await getAllHistory();
                 const incorrectEntriesQuizSet = allHistoryQuizSet.filter(entry => entry.isCorrect === false);
                 const incorrectIdsQuizSet = [...new Set(incorrectEntriesQuizSet.map(entry => entry.problemId))];
                 // 問題集内の間違い問題のみ抽出
                 const allProblemsQuizSet = await getAllProblems();
                 const quizSetProblemIdSet = new Set(quizSetIncorrect.problemIds);
                 currentQuizProblems = allProblemsQuizSet.filter(p => quizSetProblemIdSet.has(p.id) && incorrectIdsQuizSet.includes(p.id));
                 currentCategoryName = `問題集: ${quizSetIncorrect.name} (間違い問題のみ)`;
                 if (currentQuizProblems.length === 0) {
                     alert("この問題集で間違えた問題はありません。");
                     resetQuizView();
                     return;
                 }
                 break;
             case 'selectedIncorrect': // 追加: 選択したカテゴリーの間違い問題のみ
                 const selectedCategoryIncorrect = quizCategorySelect.value;
                 if (!selectedCategoryIncorrect) {
                     alert("カテゴリーを選択してください。");
                     return;
                 }
                 // 履歴から間違えた問題IDを取得
                 const allHistoryCat = await getAllHistory();
                 const incorrectEntriesCat = allHistoryCat.filter(entry => entry.isCorrect === false && entry.category === selectedCategoryIncorrect);
                 const incorrectIdsCat = [...new Set(incorrectEntriesCat.map(entry => entry.problemId))];
                 if (incorrectIdsCat.length === 0) {
                     alert("このカテゴリーで間違えた問題はありません。");
                     resetQuizView();
                     return;
                 }
                 // カテゴリー内の間違い問題のみ抽出
                 const allProblemsCat = await getProblemsByCategory(selectedCategoryIncorrect);
                 currentQuizProblems = allProblemsCat.filter(p => incorrectIdsCat.includes(p.id));
                 currentCategoryName = `${selectedCategoryIncorrect} (間違い問題のみ)`;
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

async function showIncorrectSelectionModal(mode) {
    // mode: 'all', 'category', 'quizSet'
    let problems = [];
    let title = '間違えた問題から出題する問題を選択';
    incorrectSelectionMode = mode;
    incorrectSelectionCategory = null;
    incorrectSelectionQuizSetId = null;
    if (mode === 'all') {
        const allHistory = await getAllHistory();
        const incorrectIds = [...new Set(allHistory.filter(e => e.isCorrect === false).map(e => e.problemId))];
        if (incorrectIds.length === 0) {
            alert('間違えた問題はありません。');
            return;
        }
        const allProblems = await getAllProblems();
        problems = allProblems.filter(p => incorrectIds.includes(p.id));
    } else if (mode === 'category') {
        const selectedCategory = quizCategorySelect.value;
        if (!selectedCategory) {
            alert('カテゴリーを選択してください。');
            return;
        }
        incorrectSelectionCategory = selectedCategory;
        const allHistory = await getAllHistory();
        const incorrectIds = [...new Set(allHistory.filter(e => e.isCorrect === false && e.category === selectedCategory).map(e => e.problemId))];
        if (incorrectIds.length === 0) {
            alert('このカテゴリーで間違えた問題はありません。');
            return;
        }
        const allProblems = await getProblemsByCategory(selectedCategory);
        problems = allProblems.filter(p => incorrectIds.includes(p.id));
    } else if (mode === 'quizSet') {
        const selectedQuizSetId = parseInt(quizSetSelect.value, 10);
        if (!selectedQuizSetId) {
            alert('問題集を選択してください。');
            return;
        }
        incorrectSelectionQuizSetId = selectedQuizSetId;
        const quizSet = await getQuizSetById(selectedQuizSetId);
        if (!quizSet || !quizSet.problemIds.length) {
            alert('選択された問題集が見つからないか、問題が含まれていません。');
            return;
        }
        const allHistory = await getAllHistory();
        const incorrectIds = [...new Set(allHistory.filter(e => e.isCorrect === false).map(e => e.problemId))];
        const allProblems = await getAllProblems();
        const quizSetProblemIdSet = new Set(quizSet.problemIds);
        problems = allProblems.filter(p => quizSetProblemIdSet.has(p.id) && incorrectIds.includes(p.id));
        if (problems.length === 0) {
            alert('この問題集で間違えた問題はありません。');
            return;
        }
    }
    incorrectProblemsForSelection = problems;
    incorrectProblemList.innerHTML = problems.map(p => `<li><label><input type='checkbox' value='${p.id}' checked> ${p.question.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</label></li>`).join('');
    incorrectProblemSelectionModal.style.display = 'flex';
}

function startQuizWithProblemIdsForIncorrectSelection(problemIds) {
    // クイズ状態を初期化し、選択した問題IDのみでクイズを開始
    let setName = '';
    let subjectName = null;
    if (incorrectSelectionMode === 'all') {
        setName = '間違い問題選択';
    } else if (incorrectSelectionMode === 'category') {
        setName = incorrectSelectionCategory + ' (間違い問題選択)';
    } else if (incorrectSelectionMode === 'quizSet') {
        setName = '問題集: ' + (quizSetSelect.options[quizSetSelect.selectedIndex]?.textContent || '') + ' (間違い問題選択)';
    }
    window.startQuizWithProblemIds(setName, problemIds, subjectName);
}

function displayNextQuestion() {
    // ここで必ずボタンを有効化
    quizTrueBtn.disabled = false;
    quizFalseBtn.disabled = false;
    quizFeedback.style.display = 'none'; // Hide feedback from previous question
    console.log('○×ボタン状態', quizTrueBtn.disabled, quizFalseBtn.disabled);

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

// クイズ終了処理
async function endQuiz() {
    quizArea.style.display = 'none';
    quizEndArea.style.display = 'block';
    quizFinalScore.textContent = `結果: ${correctAnswers} / ${currentQuizProblems.length} 正解`;

    // 問題集や科目ごとの統計データを保存
    await saveQuizSetStatsLocal();
}

// 問題集・科目統計データを保存する関数
async function saveQuizSetStatsLocal() {
    console.log('[saveQuizSetStats] 開始 - currentCategoryName:', currentCategoryName);
    console.log('[saveQuizSetStats] currentQuizProblems.length:', currentQuizProblems.length);
    console.log('[saveQuizSetStats] correctAnswers:', correctAnswers);
    
    try {
        // 現在の問題集情報を取得
        const quizSetName = currentCategoryName;
        // 「問題集: ... / ...」形式の場合は分割
        let baseQuizSetName = quizSetName;
        let subjectName = null;
        if (quizSetName && quizSetName.startsWith('問題集: ') && quizSetName.includes(' / ')) {
            const match = quizSetName.match(/^問題集: (.+) \/ (.+)$/);
            if (match) {
                baseQuizSetName = `問題集: ${match[1]}`;
                subjectName = match[2];
                console.log('[saveQuizSetStats] 科目別プレイ検出 - baseQuizSetName:', baseQuizSetName, 'subjectName:', subjectName);
            }
        }
        // 問題集でのプレイの場合
        if (baseQuizSetName && baseQuizSetName.startsWith('問題集: ')) {
            const quizSetNameOnly = baseQuizSetName.replace('問題集: ', '');
            console.log('[saveQuizSetStats] 問題集名:', quizSetNameOnly);
            // 問題集を検索
            const allQuizSets = await getAllQuizSets();
            console.log('[saveQuizSetStats] 全問題集:', allQuizSets.map(qs => ({id: qs.id, name: qs.name})));
            const quizSet = allQuizSets.find(qs => qs.name === quizSetNameOnly);
            console.log('[saveQuizSetStats] 見つかった問題集:', quizSet);
            
            if (quizSet) {
                // 全体統計を保存
                const overallStats = {
                    quizSetId: quizSet.id,
                    totalAnswered: currentQuizProblems.length,
                    totalCorrect: correctAnswers
                };
                console.log('[saveQuizSetStats] 全体統計を保存:', overallStats);
                // storage.jsのsaveQuizSetStats関数を呼び出し
                console.log('[saveQuizSetStats] typeof window.saveQuizSetStats:', typeof window.saveQuizSetStats);
                // storage.jsの関数を直接呼び出し（無限ループを防ぐ）
                if (typeof window.saveQuizSetStats === 'function') {
                    await window.saveQuizSetStats(overallStats);
                } else {
                    console.error('[saveQuizSetStats] storage.jsのsaveQuizSetStatsが見つかりません');
                }
                
                // 科目別プレイ時は、その科目のみの統計も保存
                if (subjectName) {
                    const subjectAnswered = currentQuizProblems.length;
                    const subjectCorrect = correctAnswers;
                    const subjectStats = {
                        quizSetId: quizSet.id,
                        subject: subjectName,
                        totalAnswered: subjectAnswered,
                        totalCorrect: subjectCorrect
                    };
                    console.log('[saveQuizSetStats] 科目別統計を保存:', subjectStats);
                    if (typeof window.saveQuizSetStats === 'function') {
                        await window.saveQuizSetStats(subjectStats);
                    }
                }
                console.log(`問題集統計を保存しました: ${quizSet.name}`);
            } else {
                console.error('[saveQuizSetStats] 問題集が見つかりません:', quizSetNameOnly);
            }
        }
        // 科目別プレイの場合（カテゴリー選択でプレイした場合）
        else if (quizSetName && quizSetName !== '全問題' && quizSetName !== '間違えた問題') {
            console.log('[saveQuizSetStats] カテゴリー選択プレイ検出:', quizSetName);
            // この科目を含む問題集を検索
            const allQuizSets = await getAllQuizSets();
            const allProblems = await getAllProblems();
            // 現在プレイした科目の問題IDを取得
            const currentSubjectProblemIds = currentQuizProblems.map(p => p.id);
            // この科目を含む問題集を検索
            for (const quizSet of allQuizSets) {
                // 問題集に含まれる問題を取得
                const quizSetProblems = allProblems.filter(p => quizSet.problemIds.includes(p.id));
                // 現在プレイした科目の問題が問題集に含まれているかチェック
                const matchingProblems = quizSetProblems.filter(p => p.category === quizSetName);
                if (matchingProblems.length > 0) {
                    console.log('[saveQuizSetStats] カテゴリー選択プレイで問題集を発見:', quizSet.name);
                    // 問題集の統計を更新
                    const overallStats = {
                        quizSetId: quizSet.id,
                        totalAnswered: currentQuizProblems.length,
                        totalCorrect: correctAnswers
                    };
                    // storage.jsのsaveQuizSetStats関数を呼び出し
                    if (typeof window.saveQuizSetStats === 'function') {
                        await window.saveQuizSetStats(overallStats);
                    }
                    // 科目別統計も保存
                    if (typeof window.saveQuizSetStats === 'function') {
                        await window.saveQuizSetStats({
                            quizSetId: quizSet.id,
                            subject: quizSetName,
                            totalAnswered: currentQuizProblems.length,
                            totalCorrect: correctAnswers
                        });
                    }
                    console.log(`科目別プレイの統計を問題集 ${quizSet.name} に追加しました`);
                }
            }
        } else {
            console.log('[saveQuizSetStats] 統計保存対象外:', quizSetName);
        }
    } catch (error) {
        console.error("Failed to save quiz set stats:", error);
        // 統計保存の失敗は非致命的なので、ユーザーには通知しない
    }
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


 // --- Utility Functions ---
 function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]]; // Swap elements
    }
    return array;
}

// --- 多言語化: クイズ画面UIのテキスト更新関数 ---
function updateQuizTexts() {
  // タイトル
  const quizTitle = quizView.querySelector('h2');
  if (quizTitle) quizTitle.textContent = t('quizTitle');
  // カテゴリー選択ラベル
  const catLabel = categorySelectionArea.querySelector('label[for="quiz-category"]');
  if (catLabel) catLabel.textContent = t('categorySelect');
  // ボタン
  if (startSelectedQuizBtn) startSelectedQuizBtn.textContent = t('startSelectedQuiz');
  if (startAllQuizBtn) startAllQuizBtn.textContent = t('startAllQuiz');
  if (startIncorrectQuizBtn) startIncorrectQuizBtn.textContent = t('startIncorrectQuiz');
  if (quitQuizBtn) quitQuizBtn.textContent = t('quitQuiz');
  if (quizTrueBtn) quizTrueBtn.textContent = t('trueBtn');
  if (quizFalseBtn) quizFalseBtn.textContent = t('falseBtn');
  if (nextQuestionBtn) nextQuestionBtn.textContent = t('nextQuestion');
  // クイズ終了画面
  const quizEndTitle = quizEndArea.querySelector('h3');
  if (quizEndTitle) quizEndTitle.textContent = t('quizEnd');
  if (backToMenuFromQuizBtn) backToMenuFromQuizBtn.textContent = t('backToMenu');
}

document.addEventListener('languageChanged', updateQuizTexts);
// 初期化時にも呼び出し
updateQuizTexts();

 // Function called by quizSetManager.js to start a quiz with specific IDs
 async function startQuizWithProblemIds(setName, problemIds, subjectName = null) {
     console.log(`Starting quiz with problem set "${setName}" and IDs:`, problemIds, 'subject:', subjectName);
     currentProblemIndex = 0;
     correctAnswers = 0;
     currentQuizProblems = [];
     if (subjectName) {
         currentCategoryName = `問題集: ${setName} / ${subjectName}`;
     } else {
         currentCategoryName = `問題集: ${setName}`;
     }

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
         // startQuizWithProblemIds での quizTrueBtn/quizFalseBtn.disabled = false; の行は削除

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

// 新規: カテゴリー/問題集から問題選択モーダル
async function showSelectProblemsModal(mode) {
    // mode: 'category' | 'quizSet'
    let problems = [];
    let setName = '';
    let subjectName = null;
    if (mode === 'category') {
        const selectedCategory = quizCategorySelect.value;
        if (!selectedCategory) {
            alert('カテゴリーを選択してください。');
            return;
        }
        setName = selectedCategory + ' (問題選択)';
        problems = await getProblemsByCategory(selectedCategory);
        if (!problems.length) {
            alert('このカテゴリーに問題がありません。');
            return;
        }
    } else if (mode === 'quizSet') {
        const selectedQuizSetId = parseInt(quizSetSelect.value, 10);
        if (!selectedQuizSetId) {
            alert('問題集を選択してください。');
            return;
        }
        const quizSet = await getQuizSetById(selectedQuizSetId);
        if (!quizSet || !quizSet.problemIds.length) {
            alert('選択された問題集が見つからないか、問題が含まれていません。');
            return;
        }
        setName = '問題集: ' + (quizSet.name || '') + ' (問題選択)';
        const allProblems = await getAllProblems();
        const quizSetProblemIdSet = new Set(quizSet.problemIds);
        problems = allProblems.filter(p => quizSetProblemIdSet.has(p.id));
        if (!problems.length) {
            alert('この問題集に問題がありません。');
            return;
        }
    }
    incorrectProblemsForSelection = problems;
    incorrectSelectionMode = 'select';
    incorrectSelectionCategory = setName;
    incorrectSelectionQuizSetId = null;
    incorrectProblemList.innerHTML = problems.map(p => `<li><label><input type='checkbox' value='${p.id}' checked> ${p.question.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</label></li>`).join('');
    incorrectProblemSelectionModal.style.display = 'flex';
    // startQuizWithSelectedIncorrectBtnの挙動を上書き
    startQuizWithSelectedIncorrectBtn.onclick = () => {
        const checkedIds = Array.from(incorrectProblemList.querySelectorAll('input[type="checkbox"]:checked')).map(cb => Number(cb.value));
        if (checkedIds.length === 0) {
            alert('1問以上選択してください');
            return;
        }
        window.startQuizWithProblemIds(setName, checkedIds, subjectName);
        incorrectProblemSelectionModal.style.display = 'none';
    };
}
