// Ensure storage.js functions are available
if (typeof openDB !== 'function') {
    console.error("storage.js seems not loaded or initialized before quizSetManager.js");
}

// --- DOM Element References ---
 const quizSetView = document.getElementById('quiz-set-view');
 const quizSetListUl = document.getElementById('quiz-set-list');
 const sortQuizSetAscBtn = document.getElementById('sort-quiz-set-asc-btn'); // Added sort button ref
 const sortQuizSetDescBtn = document.getElementById('sort-quiz-set-desc-btn'); // Added sort button ref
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
let allProblemsCache = []; // Cache problems to avoid frequent DB reads in editor

// --- Initialization Functions (called by main.js) ---

async function initializeQuizSetView() {
    console.log("Initializing Quiz Set Management View...");
    await loadAndDisplayQuizSets();
    setupQuizSetListViewEventListeners(); // Setup listeners specific to the list view
}

async function initializeQuizSetEditorView(quizSetId = null) {
    console.log(`Initializing Quiz Set Editor View for ID: ${quizSetId}`);
    // Reset form fields
    quizSetIdInput.value = '';
    quizSetNameInput.value = '';
    quizSetProblemSelectionListDiv.innerHTML = '<p>問題を読み込み中...</p>'; // Clear previous list
    quizSetEditorTitle.textContent = '問題集 作成'; // Default title

    // Load all problems into cache if not already loaded or if forced refresh needed
    // For simplicity, load every time editor is opened. Could optimize later.
    try {
        console.log("Fetching all problems for editor...");
        allProblemsCache = await getAllProblems();
        console.log(`Fetched ${allProblemsCache.length} problems.`);
    } catch (error) {
        console.error("Failed to fetch problems for editor:", error);
        quizSetProblemSelectionListDiv.innerHTML = '<p style="color: red;">問題の読み込みに失敗しました。</p>';
        return; // Stop initialization if problems can't be loaded
    }

    // Load categories into the filter dropdown
    await loadCategoriesForQuizSetFilter();

    // Display all problems initially in the selection list
    displayProblemSelectionList(allProblemsCache);

    if (quizSetId) {
        // Editing an existing set
        quizSetEditorTitle.textContent = '問題集 編集';
        try {
            const quizSet = await getQuizSetById(quizSetId);
            if (quizSet) {
                quizSetIdInput.value = quizSet.id;
                quizSetNameInput.value = quizSet.name;
                // Check the boxes for problems included in this set
                checkSelectedProblems(quizSet.problemIds);
            } else {
                console.error(`Quiz set with ID ${quizSetId} not found.`);
                alert("編集対象の問題集が見つかりません。");
                showView('quizSet'); // Go back to list view
            }
        } catch (error) {
            console.error(`Failed to load quiz set ${quizSetId} for editing:`, error);
            alert("問題集の読み込みに失敗しました。");
            showView('quizSet');
        }
    }
    setupQuizSetEditorEventListeners(); // Setup listeners specific to the editor view
}

// --- Event Listener Setup ---

function setupQuizSetListViewEventListeners() {
    // Use event delegation for edit/delete/start buttons within the list
    if (!quizSetListUl.dataset.listenerAttached) {
        quizSetListUl.addEventListener('click', async (event) => {
            const target = event.target;
            const quizSetId = parseInt(target.dataset.id, 10);

            if (target.classList.contains('edit-quiz-set-btn')) {
                console.log(`Edit button clicked for ID: ${quizSetId}`);
                showView('quizSetEditor');
                await initializeQuizSetEditorView(quizSetId); // Load data for editing
            } else if (target.classList.contains('delete-quiz-set-btn')) {
                console.log(`Delete button clicked for ID: ${quizSetId}`);
                handleDeleteQuizSet(quizSetId, target.dataset.name);
            } else if (target.classList.contains('start-quiz-set-btn')) {
                console.log(`Start button clicked for ID: ${quizSetId}`);
                // Need to implement starting quiz with a specific set in quiz.js
                await startQuizWithSet(quizSetId);
            }
        });
         quizSetListUl.dataset.listenerAttached = 'true';
     }
     // Add listeners for sort buttons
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
    // Filter dropdown change
    if (!quizSetFilterCategorySelect.dataset.listenerAttached) {
        quizSetFilterCategorySelect.addEventListener('change', handleQuizSetFilterChange);
        quizSetFilterCategorySelect.dataset.listenerAttached = 'true';
    }
    // Save button click
    if (!saveQuizSetBtn.dataset.listenerAttached) {
        saveQuizSetBtn.addEventListener('click', handleSaveQuizSet);
        saveQuizSetBtn.dataset.listenerAttached = 'true';
    }
}

 // --- Quiz Set List View Logic ---

 async function loadAndDisplayQuizSets(sortOrder = null) { // Added sortOrder parameter
     try {
         let quizSets = await getAllQuizSets();
         quizSetListUl.innerHTML = ''; // Clear list

         // Sort the quiz sets if sortOrder is provided
         if (sortOrder === 'asc') {
             quizSets.sort((a, b) => a.name.localeCompare(b.name, 'ja')); // Sort ascending by name (Japanese locale)
         } else if (sortOrder === 'desc') {
             quizSets.sort((a, b) => b.name.localeCompare(a.name, 'ja')); // Sort descending by name (Japanese locale)
         }
         // Default (null) is usually insertion order or by ID from DB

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
    if (!confirm(`問題集「${name}」を削除してもよろしいですか？`)) {
        return;
    }
    deleteQuizSet(id).then(() => {
        alert(`問題集「${name}」を削除しました。`);
        loadAndDisplayQuizSets(); // Refresh the list
    }).catch(error => {
        console.error(`Failed to delete quiz set ${id}:`, error);
        alert("問題集の削除に失敗しました。");
    });
}

// --- Quiz Set Editor View Logic ---

async function loadCategoriesForQuizSetFilter() {
    try {
        const categories = await getAllCategories();
        quizSetFilterCategorySelect.innerHTML = '<option value="">すべて</option>'; // Reset
        categories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat;
            option.textContent = cat;
            quizSetFilterCategorySelect.appendChild(option);
        });
    } catch (error) {
        console.error("Failed to load categories for quiz set filter:", error);
        // Handle error - maybe disable filtering
    }
}

function handleQuizSetFilterChange() {
    const selectedCategory = quizSetFilterCategorySelect.value;
    let filteredProblems = allProblemsCache;
    if (selectedCategory) {
        filteredProblems = allProblemsCache.filter(p => p.category === selectedCategory);
    }
    displayProblemSelectionList(filteredProblems);
    // Re-check boxes based on currently selected problems (if editing)
    const currentQuizSetId = quizSetIdInput.value ? parseInt(quizSetIdInput.value, 10) : null;
    if (currentQuizSetId) {
        // This is slightly inefficient - ideally, we'd store the checked state separately
        // For now, re-fetch the set to get the correct problemIds
        getQuizSetById(currentQuizSetId).then(quizSet => {
            if (quizSet) checkSelectedProblems(quizSet.problemIds);
        });
    } else {
        // If creating new, just ensure currently checked items remain checked (handled by browser)
        // Or, if we want to preserve checks across filters, need more complex state management
    }
}


function displayProblemSelectionList(problems) {
    quizSetProblemSelectionListDiv.innerHTML = ''; // Clear previous list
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
        checkbox.dataset.problemId = problem.id; // Store ID for later retrieval

        const label = document.createElement('label');
        label.htmlFor = checkbox.id;
        label.textContent = ` [${problem.category}] ${problem.question.substring(0, 80)}${problem.question.length > 80 ? '...' : ''}`; // Show category and truncated question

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
        if (problemIds.includes(problemId)) {
            checkbox.checked = true;
        } else {
            // Ensure checkboxes for problems NOT in the list (but potentially visible due to filtering) are unchecked
            checkbox.checked = false;
        }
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

    if (!name) {
        alert("問題集名を入力してください。");
        return;
    }
    if (selectedProblemIds.length === 0) {
        alert("問題集に含める問題を1つ以上選択してください。");
        return;
    }

    const quizSetData = {
        name: name,
        problemIds: selectedProblemIds
    };
    if (id) {
        quizSetData.id = id; // Include ID for update
    }

    try {
        const savedId = await saveQuizSet(quizSetData);
        alert(`問題集「${name}」を${id ? '更新' : '保存'}しました。`);
        showView('quizSet'); // Go back to the list view
        await initializeQuizSetView(); // Refresh the list view
    } catch (error) {
        console.error("Failed to save quiz set:", error);
        alert(`問題集の保存に失敗しました: ${error.message || error}`);
    }
}

// --- Starting Quiz with a Set (Placeholder - needs implementation in quiz.js) ---
async function startQuizWithSet(quizSetId) {
    console.log(`Request to start quiz with set ID: ${quizSetId}`);
    try {
        const quizSet = await getQuizSetById(quizSetId);
        if (!quizSet || quizSet.problemIds.length === 0) {
            alert("問題集が見つからないか、問題が含まれていません。");
            return;
        }
        // **TODO:** Need to modify quiz.js to accept a list of problem IDs
        // and start the quiz with those specific problems.
        // For now, just log and switch view.
        console.log("Starting quiz with problems:", quizSet.problemIds);
        alert(`（仮）問題集「${quizSet.name}」を開始します。\n（実際のクイズ開始処理は quiz.js に実装が必要です）`);

        // Call a new function in quiz.js (e.g., startQuizWithProblemIds)
        if (window.startQuizWithProblemIds) {
             showView('quiz'); // Switch view first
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
window.startQuizWithProblemIds = window.startQuizWithProblemIds || function(setName, problemIds) { console.log(`Placeholder: startQuizWithProblemIds called for set "${setName}" with IDs:`, problemIds); };
