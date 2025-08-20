// Ensure storage.js functions are available
if (typeof openDB !== 'function') {
    console.error("storage.js seems not loaded or initialized before quizSetManager.js");
}

// --- DOM Element References ---
 const quizSetView = document.getElementById('quiz-set-view');
 const quizSetListUl = document.getElementById('quiz-set-list');
 const sortQuizSetAscBtn = document.getElementById('sort-quiz-set-asc-btn');
 const sortQuizSetDescBtn = document.getElementById('sort-quiz-set-desc-btn');
 // createNewQuizSetBtn is handled in main.js

 const quizSetEditorView = document.getElementById('quiz-set-editor-view');
const quizSetEditorTitle = document.getElementById('quiz-set-editor-title');
const quizSetIdInput = document.getElementById('quiz-set-id');
const quizSetNameInput = document.getElementById('quiz-set-name');
const quizSetFilterCategorySelect = document.getElementById('quiz-set-filter-category');
const quizSetProblemSelectionListDiv = document.getElementById('quiz-set-problem-selection-list');
const saveQuizSetBtn = document.getElementById('save-quiz-set-btn');
// cancelQuizSetEditBtn is handled in main.js

// --- State Variables ---
let quizSetManagerProblemsCache = []; // Renamed from allProblemsCache

// --- Initialization Functions (called by main.js) ---

async function initializeQuizSetView() {
    console.log("Initializing Quiz Set Management View...");
    await loadAndDisplayQuizSets();
    setupQuizSetListViewEventListeners();
}

async function initializeQuizSetEditorView(quizSetId = null) {
    console.log(`Initializing Quiz Set Editor View for ID: ${quizSetId}`);
    quizSetIdInput.value = '';
    quizSetNameInput.value = '';
    quizSetProblemSelectionListDiv.innerHTML = '<p>問題を読み込み中...</p>';
    quizSetEditorTitle.textContent = '問題集 作成';

    try {
        console.log("[quizSetManager] initializeQuizSetEditorView: Fetching all problems for editor...");
        quizSetManagerProblemsCache = await getAllProblems(); // Use renamed cache variable
        console.log(`[quizSetManager] initializeQuizSetEditorView: Fetched ${quizSetManagerProblemsCache.length} problems. Content:`, JSON.stringify(quizSetManagerProblemsCache));
    } catch (error) {
        console.error("[quizSetManager] initializeQuizSetEditorView: Failed to fetch problems for editor:", error);
        quizSetProblemSelectionListDiv.innerHTML = '<p style="color: red;">問題の読み込みに失敗しました。</p>';
        return;
    }

    await loadCategoriesForQuizSetFilter();
    displayProblemSelectionList(quizSetManagerProblemsCache); // Use renamed cache variable

    if (quizSetId) {
        quizSetEditorTitle.textContent = '問題集 編集';
        try {
            const quizSet = await getQuizSetById(quizSetId);
            if (quizSet) {
                quizSetIdInput.value = quizSet.id;
                quizSetNameInput.value = quizSet.name;
                checkSelectedProblems(quizSet.problemIds);
            } else {
                console.error(`Quiz set with ID ${quizSetId} not found.`);
                alert("編集対象の問題集が見つかりません。");
                if (window.showView) showView('quizSet');
            }
        } catch (error) {
            console.error(`Failed to load quiz set ${quizSetId} for editing:`, error);
            alert("問題集の読み込みに失敗しました。");
            if (window.showView) showView('quizSet');
        }
    }
    setupQuizSetEditorEventListeners();
}

// --- Event Listener Setup ---

function setupQuizSetListViewEventListeners() {
    if (!quizSetListUl.dataset.listenerAttached) {
        quizSetListUl.addEventListener('click', async (event) => {
            const target = event.target;
            const quizSetId = parseInt(target.dataset.id, 10);
            if (target.classList.contains('edit-quiz-set-btn')) {
                if (window.showView) showView('quizSetEditor');
                await initializeQuizSetEditorView(quizSetId);
            } else if (target.classList.contains('delete-quiz-set-btn')) {
                handleDeleteQuizSet(quizSetId, target.dataset.name);
            } else if (target.classList.contains('start-quiz-set-btn')) {
                await startQuizWithSet(quizSetId);
            }
        });
        quizSetListUl.dataset.listenerAttached = 'true';
    }
    if (sortQuizSetAscBtn && !sortQuizSetAscBtn.dataset.listenerAttached) {
        sortQuizSetAscBtn.addEventListener('click', () => loadAndDisplayQuizSets('asc'));
        sortQuizSetAscBtn.dataset.listenerAttached = 'true';
    }
    if (sortQuizSetDescBtn && !sortQuizSetDescBtn.dataset.listenerAttached) {
        sortQuizSetDescBtn.addEventListener('click', () => loadAndDisplayQuizSets('desc'));
        sortQuizSetDescBtn.dataset.listenerAttached = 'true';
    }
}

function setupQuizSetEditorEventListeners() {
    if (!quizSetFilterCategorySelect.dataset.listenerAttached) {
        quizSetFilterCategorySelect.addEventListener('change', handleQuizSetFilterChange);
        quizSetFilterCategorySelect.dataset.listenerAttached = 'true';
    }
    if (!saveQuizSetBtn.dataset.listenerAttached) {
        saveQuizSetBtn.addEventListener('click', handleSaveQuizSet);
        saveQuizSetBtn.dataset.listenerAttached = 'true';
    }
}

// --- Quiz Set List View Logic ---

async function loadAndDisplayQuizSets(sortOrder = null) {
    try {
        console.log("[quizSetManager] loadAndDisplayQuizSets: Fetching all quiz sets...");
        let quizSets = await getAllQuizSets();
        console.log(`[quizSetManager] loadAndDisplayQuizSets: Fetched ${quizSets.length} quiz sets. Content:`, JSON.stringify(quizSets));
        quizSetListUl.innerHTML = '';

        if (sortOrder === 'asc') {
            quizSets.sort((a, b) => a.name.localeCompare(b.name, 'ja'));
        } else if (sortOrder === 'desc') {
            quizSets.sort((a, b) => b.name.localeCompare(a.name, 'ja'));
        }

        if (quizSets.length === 0) {
            quizSetListUl.innerHTML = '<li>保存されている問題集はありません。</li>';
            return;
        }
        quizSets.forEach(set => {
            const li = document.createElement('li');
            li.innerHTML = `
                <span>${set.name} (${set.problemIds.length}問)</span>
                <button class="start-quiz-set-btn" data-id="${set.id}" data-name="${set.name}">この問題集で開始</button>
                <button class="edit-quiz-set-btn" data-id="${set.id}" data-name="${set.name}">編集</button>
                <button class="delete-quiz-set-btn" data-id="${set.id}" data-name="${set.name}" style="background-color: #dc3545;">削除</button>
            `;
            quizSetListUl.appendChild(li);
        });
    } catch (error) {
        console.error("Failed to load quiz sets:", error);
        quizSetListUl.innerHTML = '<li style="color: red;">問題集の読み込みに失敗しました。</li>';
    }
}

function handleDeleteQuizSet(id, name) {
    if (!confirm(`問題集「${name}」を削除してもよろしいですか？`)) return;
    deleteQuizSet(id).then(() => {
        alert(`問題集「${name}」を削除しました。`);
        loadAndDisplayQuizSets();
    }).catch(error => {
        console.error(`Failed to delete quiz set ${id}:`, error);
        alert("問題集の削除に失敗しました。");
    });
}

// --- Quiz Set Editor View Logic ---

async function loadCategoriesForQuizSetFilter() {
    try {
        const categories = await getAllCategories();
        quizSetFilterCategorySelect.innerHTML = '<option value="">すべて</option>';
        categories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat;
            option.textContent = cat;
            quizSetFilterCategorySelect.appendChild(option);
        });
    } catch (error) {
        console.error("Failed to load categories for quiz set filter:", error);
    }
}

function handleQuizSetFilterChange() {
    const selectedCategory = quizSetFilterCategorySelect.value;
    let filteredProblems = quizSetManagerProblemsCache; // Use renamed cache variable
    if (selectedCategory) {
        filteredProblems = quizSetManagerProblemsCache.filter(p => p.category === selectedCategory); // Use renamed cache variable
    }
    displayProblemSelectionList(filteredProblems);
    const currentQuizSetId = quizSetIdInput.value ? parseInt(quizSetIdInput.value, 10) : null;
    if (currentQuizSetId) {
        getQuizSetById(currentQuizSetId).then(quizSet => {
            if (quizSet) checkSelectedProblems(quizSet.problemIds);
        });
    }
}

function displayProblemSelectionList(problems) {
    quizSetProblemSelectionListDiv.innerHTML = '';
    if (problems.length === 0) {
        quizSetProblemSelectionListDiv.innerHTML = '<p>表示する問題がありません。</p>';
        return;
    }
    problems.forEach(problem => {
        const div = document.createElement('div');
        div.style.marginBottom = '5px';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.id = `problem-select-${problem.id}`;
        checkbox.value = problem.id;
        checkbox.dataset.problemId = problem.id;
        const label = document.createElement('label');
        label.htmlFor = checkbox.id;
        label.textContent = ` [${problem.category}] ${problem.question.substring(0, 80)}${problem.question.length > 80 ? '...' : ''}`;
        div.appendChild(checkbox);
        div.appendChild(label);
        quizSetProblemSelectionListDiv.appendChild(div);
    });
}

function checkSelectedProblems(problemIds) {
    if (!problemIds || problemIds.length === 0) return;
    const checkboxes = quizSetProblemSelectionListDiv.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach(checkbox => {
        const problemId = parseInt(checkbox.value, 10);
        checkbox.checked = problemIds.includes(problemId);
    });
}

function getSelectedProblemIds() {
    const selectedIds = [];
    const checkedBoxes = quizSetProblemSelectionListDiv.querySelectorAll('input[type="checkbox"]:checked');
    checkedBoxes.forEach(checkbox => {
        selectedIds.push(parseInt(checkbox.value, 10));
    });
    return selectedIds;
}

async function handleSaveQuizSet() {
    const id = quizSetIdInput.value ? parseInt(quizSetIdInput.value, 10) : null;
    const name = quizSetNameInput.value.trim();
    const selectedProblemIds = getSelectedProblemIds();

    if (!name) { alert("問題集名を入力してください。"); return; }
    if (selectedProblemIds.length === 0) { alert("問題集に含める問題を1つ以上選択してください。"); return; }

    const quizSetData = { name: name, problemIds: selectedProblemIds };
    if (id) quizSetData.id = id;

    try {
        console.log("[quizSetManager] handleSaveQuizSet: Saving quiz set data:", JSON.stringify(quizSetData));
        const savedId = await saveQuizSet(quizSetData);
        console.log(`[quizSetManager] handleSaveQuizSet: Quiz set saved with ID: ${savedId}`);
        alert(`問題集「${name}」を${id ? '更新' : '保存'}しました。`);
        if (window.showView) showView('quizSet');
        await initializeQuizSetView();
    } catch (error) {
        console.error("Failed to save quiz set:", error);
        alert(`問題集の保存に失敗しました: ${error.message || error}`);
    }
}

async function startQuizWithSet(quizSetId) {
    console.log(`Request to start quiz with set ID: ${quizSetId}`);
    try {
        const quizSet = await getQuizSetById(quizSetId);
        if (!quizSet || quizSet.problemIds.length === 0) {
            alert("問題集が見つからないか、問題が含まれていません。");
            return;
        }
        console.log("Starting quiz with problems:", quizSet.problemIds);
        // alert(`（仮）問題集「${quizSet.name}」を開始します。\n（実際のクイズ開始処理は quiz.js に実装が必要です）`); // Removed placeholder alert

        if (window.startQuizWithProblemIds) {
            if (window.showView) showView('quiz');
            window.startQuizWithProblemIds(quizSet.name, quizSet.problemIds);
        } else {
            console.error("startQuizWithProblemIds function not found in quiz.js");
            alert("クイズ開始機能が見つかりません。");
        }
    } catch (error) {
        console.error(`Failed to start quiz with set ${quizSetId}:`, error);
        alert("問題集でのクイズ開始に失敗しました。");
    }
}

// --- Make Initializers Globally Accessible ---
window.initializeQuizSetView = initializeQuizSetView;
window.initializeQuizSetEditorView = initializeQuizSetEditorView;
// Placeholder for the function to be called from quizSetManager.js
// window.startQuizWithProblemIds is defined in quiz.js and made global there.
