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

// 科目インデックス機能の追加
function initializeSubjectIndex() {
    const subjectContainer = document.createElement('div');
    subjectContainer.id = 'subject-index-container';
    subjectContainer.innerHTML = `
        <h3>科目インデックス</h3>
        <div id="subject-list">
            <p>科目が設定されていません。</p>
        </div>
        <button id="add-subject-btn">科目を追加</button>
    `;
    
    // 問題集編集画面に科目インデックスセクションを追加
    const quizSetEditorView = document.getElementById('quiz-set-editor-view');
    if (quizSetEditorView) {
        const hr = document.createElement('hr');
        quizSetEditorView.insertBefore(hr, quizSetEditorView.querySelector('#save-quiz-set-btn'));
        quizSetEditorView.insertBefore(subjectContainer, hr.nextSibling);
    }
}

function updateSubjectIndex(selectedProblems = []) {
    const subjectList = document.getElementById('subject-list');
    if (!subjectList) return;
    
    // 選択された問題から科目を抽出
    const subjects = [...new Set(selectedProblems.map(p => p.category))];
    
    if (subjects.length === 0) {
        subjectList.innerHTML = '<p>科目が設定されていません。</p>';
        return;
    }
    
    // 科目ごとの問題数を計算
    const subjectCounts = {};
    selectedProblems.forEach(problem => {
        if (!subjectCounts[problem.category]) {
            subjectCounts[problem.category] = 0;
        }
        subjectCounts[problem.category]++;
    });
    
    // 科目インデックスを表示
    subjectList.innerHTML = `
        <div class="subject-index">
            ${subjects.map(subject => `
                <div class="subject-item">
                    <span class="subject-name">${subject}</span>
                    <span class="subject-count">(${subjectCounts[subject]}問)</span>
                </div>
            `).join('')}
        </div>
    `;
}

// 既存のinitializeQuizSetEditorView関数を拡張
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

    // 科目インデックス機能を初期化
    initializeSubjectIndex();
    
    // 問題選択時に科目インデックスを更新
    const problemSelectionList = document.getElementById('quiz-set-problem-selection-list');
    if (problemSelectionList) {
        // 問題選択の変更を監視
        const observer = new MutationObserver(() => {
            const selectedProblems = getSelectedProblems();
            updateSubjectIndex(selectedProblems);
        });
        observer.observe(problemSelectionList, { childList: true, subtree: true });
    }

    if (quizSetId) {
        // 既存問題集の編集時
        try {
            const quizSet = await getQuizSetById(quizSetId);
            if (quizSet) {
                document.getElementById('quiz-set-name').value = quizSet.name;
                document.getElementById('quiz-set-id').value = quizSetId;
                
                // 既存の問題を選択状態にする
                if (quizSet.problemIds && quizSet.problemIds.length > 0) {
                    quizSet.problemIds.forEach(problemId => {
                        const checkbox = document.querySelector(`input[type="checkbox"][value="${problemId}"]`);
                        if (checkbox) checkbox.checked = true;
                    });
                    
                    // 既存の科目インデックスを表示（あれば）
                    if (quizSet.subjects && quizSet.subjects.length > 0) {
                        updateSubjectIndexFromExisting(quizSet);
                    } else {
                        // 科目インデックスがない場合は選択された問題から生成
                        const selectedProblems = getSelectedProblems();
                        updateSubjectIndex(selectedProblems);
                    }
                }
            }
        } catch (error) {
            console.error("Failed to load quiz set for editing:", error);
            alert("問題集の読み込みに失敗しました。");
        }
    } else {
        // 新規作成時は空の科目インデックスを表示
        updateSubjectIndex([]);
    }
    setupQuizSetEditorEventListeners();
}

// 既存の科目インデックスを表示する関数
function updateSubjectIndexFromExisting(quizSet) {
    const subjectList = document.getElementById('subject-list');
    if (!subjectList) return;
    
    if (!quizSet.subjects || quizSet.subjects.length === 0) {
        subjectList.innerHTML = '<p>科目が設定されていません。</p>';
        return;
    }
    
    // 既存の科目インデックスを表示
    subjectList.innerHTML = `
        <div class="subject-index">
            ${quizSet.subjects.map(subject => `
                <div class="subject-item">
                    <span class="subject-name">${subject}</span>
                    <span class="subject-count">(${quizSet.subjectMap[subject] || 0}問)</span>
                </div>
            `).join('')}
        </div>
    `;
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
        displayQuizSetList(quizSets);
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

// 選択された問題を取得するヘルパー関数
function getSelectedProblems() {
    const checkboxes = document.querySelectorAll('#quiz-set-problem-selection-list input[type="checkbox"]:checked');
    const selectedProblems = [];
    
    checkboxes.forEach(checkbox => {
        const problemId = parseInt(checkbox.value);
        const problem = quizSetManagerProblemsCache.find(p => p.id === problemId); // Use renamed cache variable
        if (problem) {
            selectedProblems.push(problem);
        }
    });
    
    return selectedProblems;
}

async function handleSaveQuizSet() {
    const quizSetName = document.getElementById('quiz-set-name').value.trim();
    const quizSetId = document.getElementById('quiz-set-id').value;
    
    if (!quizSetName) {
        alert("問題集名を入力してください。");
        return;
    }
    
    const selectedProblemIds = getSelectedProblemIds();
    if (selectedProblemIds.length === 0) {
        alert("問題を選択してください。");
        return;
    }
    
    try {
        // 選択された問題から科目インデックスを生成
        const selectedProblems = getSelectedProblems();
        const subjects = [...new Set(selectedProblems.map(p => p.category))];
        const subjectMap = {};
        
        selectedProblems.forEach(problem => {
            if (!subjectMap[problem.category]) {
                subjectMap[problem.category] = 0;
            }
            subjectMap[problem.category]++;
        });
        
        const quizSetData = {
            name: quizSetName,
            problemIds: selectedProblemIds,
            subjects: subjects,
            subjectMap: subjectMap
        };
        
        if (quizSetId) {
            quizSetData.id = parseInt(quizSetId);
        }
        
        await saveQuizSet(quizSetData);
        alert("問題集を保存しました。");
        showView('quizSet');
        initializeQuizSetView();
        
    } catch (error) {
        console.error("Failed to save quiz set:", error);
        alert("問題集の保存に失敗しました。");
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
        if (window.startQuizWithProblemIds) {
            if (window.showView) showView('quiz');
            window.startQuizWithProblemIds(quizSet.name, quizSet.problemIds, null); // subjectName=null（全科目）
        } else {
            console.error("startQuizWithProblemIds function not found in quiz.js");
            alert("クイズ開始機能が見つかりません。");
        }
    } catch (error) {
        console.error(`Failed to start quiz with set ${quizSetId}:`, error);
        alert("問題集でのクイズ開始に失敗しました。");
    }
}

// 科目別プレイボタンのイベントリスナー設定
function setupSubjectPlayEventListeners() {
    // 科目別プレイボタン
    document.querySelectorAll('.play-subject-btn').forEach(button => {
        button.addEventListener('click', async (e) => {
            const quizSetId = parseInt(e.target.dataset.quizSetId);
            const subject = e.target.dataset.subject;
            await startQuizBySubject(quizSetId, subject);
        });
    });
    
    // 全科目プレイボタン
    document.querySelectorAll('.play-all-quiz-set-btn').forEach(button => {
        button.addEventListener('click', async (e) => {
            const quizSetId = parseInt(e.target.dataset.id);
            await startQuizBySubject(quizSetId, null); // null = 全科目
        });
    });
}

// 科目別クイズ開始
async function startQuizBySubject(quizSetId, subject) {
    try {
        const quizSet = await getQuizSetById(quizSetId);
        if (!quizSet) {
            alert("問題集が見つかりません。");
            return;
        }
        
        // 問題集の問題を取得
        const allProblems = await getAllProblems();
        const problemIdMap = new Map(allProblems.map(p => [p.id, p]));
        
        let targetProblems = quizSet.problemIds
            .map(id => problemIdMap.get(id))
            .filter(p => p !== undefined);
        
        // 科目で絞り込み
        if (subject) {
            targetProblems = targetProblems.filter(p => p.category === subject);
        }
        
        if (targetProblems.length === 0) {
            alert(subject ? `「${subject}」の問題がありません。` : "問題集に問題がありません。");
            return;
        }
        
        // クイズ画面に移動して問題集でプレイ開始
        if (window.showView) {
            window.showView('quiz');
        }
        
        // 問題集でのクイズ開始（quiz.jsの関数を使用）
        if (window.startQuizWithProblemIds) {
            const displayName = quizSet.name;
            await window.startQuizWithProblemIds(displayName, targetProblems.map(p => p.id), subject || null);
        }
        
    } catch (error) {
        console.error("Failed to start quiz by subject:", error);
        alert("クイズの開始に失敗しました。");
    }
}

function displayQuizSetList(quizSets) {
    const quizSetList = document.getElementById('quiz-set-list');
    if (!quizSetList) return;
    
    if (quizSets.length === 0) {
        quizSetList.innerHTML = '<li>問題集がありません。</li>';
        return;
    }
    
    quizSetList.innerHTML = quizSets.map(quizSet => {
        // 科目インデックスの表示
        const subjectIndexHtml = quizSet.subjects && quizSet.subjects.length > 0 
            ? `<div class="subject-index-display">
                 <strong>科目:</strong> ${quizSet.subjects.map(subject => 
                     `${subject} (${quizSet.subjectMap[subject] || 0}問)`
                 ).join(', ')}
               </div>`
            : '<div class="subject-index-display"><em>科目未設定</em></div>';
        
        // 科目ごとのプレイボタン
        const subjectPlayButtons = quizSet.subjects && quizSet.subjects.length > 0
            ? `<div class="subject-play-buttons">
                 ${quizSet.subjects.map(subject => 
                     `<button class="play-subject-btn" data-quiz-set-id="${quizSet.id}" data-subject="${subject}">
                        ${subject}でプレイ
                      </button>`
                 ).join('')}
               </div>`
            : '';
        
        return `
            <li class="quiz-set-item">
                <div class="quiz-set-info">
                    <h4>${quizSet.name}</h4>
                    <p>問題数: ${quizSet.problemIds.length}問</p>
                    ${subjectIndexHtml}
                </div>
                <div class="quiz-set-actions">
                    <button class="edit-quiz-set-btn" data-id="${quizSet.id}">編集</button>
                    <button class="delete-quiz-set-btn" data-id="${quizSet.id}">削除</button>
                    <button class="play-all-quiz-set-btn" data-id="${quizSet.id}">全科目でプレイ</button>
                    ${subjectPlayButtons}
                </div>
            </li>
        `;
    }).join('');
    
    // 科目別プレイボタンのイベントリスナーを追加
    setupSubjectPlayEventListeners();
}

// --- Make Initializers Globally Accessible ---
window.initializeQuizSetView = initializeQuizSetView;
window.initializeQuizSetEditorView = initializeQuizSetEditorView;
// Placeholder for the function to be called from quizSetManager.js
// window.startQuizWithProblemIds is defined in quiz.js and made global there.
