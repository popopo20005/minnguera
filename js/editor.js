// Ensure storage.js functions are available
if (typeof openDB !== 'function') {
    console.error("storage.js seems not loaded or initialized before editor.js");
    // Optionally, alert the user or stop execution
}

// --- DOM Element References ---
const editorView = document.getElementById('editor-view');
const categoryManagementArea = document.getElementById('category-management-area');
const newCategoryNameInput = document.getElementById('new-category-name');
const addCategoryBtn = document.getElementById('add-category-btn');
const categoryListEditSelect = document.getElementById('category-list-edit');
const deleteCategoryBtn = document.getElementById('delete-category-btn');

const problemFormArea = document.getElementById('problem-form-area');
const problemIdInput = document.getElementById('problem-id');
const problemCategorySelect = document.getElementById('problem-category');
const problemQuestionTextarea = document.getElementById('problem-question');
const problemAnswerTrueRadio = document.getElementById('problem-answer-true');
const problemAnswerFalseRadio = document.getElementById('problem-answer-false');
const problemExplanationTextarea = document.getElementById('problem-explanation');
const saveProblemBtn = document.getElementById('save-problem-btn');
const clearFormBtn = document.getElementById('clear-form-btn');

 const problemListArea = document.getElementById('problem-list-area');
 const filterCategorySelect = document.getElementById('filter-category');
 const searchQuestionInput = document.getElementById('search-question'); // Added search input ref
 const problemTable = document.getElementById('problem-table'); // Added table ref
 const problemTableHead = problemTable.querySelector('thead'); // Added table head ref
 const problemTableBody = problemTable.querySelector('tbody');

 const importExportArea = document.getElementById('import-export-area');
const importFileInput = document.getElementById('import-file');
 const exportCsvBtn = document.getElementById('export-csv-btn');
 const showCsvFormatInfoLink = document.getElementById('show-csv-format-info'); // Added link ref
 const csvFormatInfoDiv = document.getElementById('csv-format-info'); // Added info div ref

 const generateCsvArea = document.getElementById('generate-csv-area');
 const csvTextInput = document.getElementById('csv-text-input');
 const generateCsvFromTextBtn = document.getElementById('generate-csv-from-text-btn');

 // --- State Variables for Search and Sort ---
 let currentSearchTerm = '';
 let currentSortKey = null; // 'category', 'question', 'answer'
 let currentSortDirection = 'asc'; // 'asc' or 'desc'
 let editorProblemsCache = []; // Renamed from allProblemsCache


 // --- Initialization ---
 // This function is called by main.js when switching to the editor view
async function initializeEditorView() {
    console.log("Initializing Editor View...");
    await loadCategories(); // Load categories into all dropdowns first
    // Load all problems initially and store in cache
    try {
        editorProblemsCache = await getAllProblems();
    } catch (error) {
        console.error("Failed to fetch initial problems:", error);
        alert("問題の初期読み込みに失敗しました。");
        editorProblemsCache = []; // Ensure it's an empty array on failure
    }
    await loadProblems(); // Display problems (will use cache)
    setupEditorEventListeners();
}

function setupEditorEventListeners() {
    // --- Event Listeners (ensure they are added only once) ---
    if (!addCategoryBtn.dataset.listenerAttached) {
        addCategoryBtn.addEventListener('click', handleAddCategory);
        addCategoryBtn.dataset.listenerAttached = 'true';
    }
    if (!deleteCategoryBtn.dataset.listenerAttached) {
        deleteCategoryBtn.addEventListener('click', handleDeleteCategory);
        deleteCategoryBtn.dataset.listenerAttached = 'true';
    }
    if (!saveProblemBtn.dataset.listenerAttached) {
        saveProblemBtn.addEventListener('click', handleSaveProblem);
        saveProblemBtn.dataset.listenerAttached = 'true';
    }
    if (!clearFormBtn.dataset.listenerAttached) {
        clearFormBtn.addEventListener('click', clearProblemForm);
        clearFormBtn.dataset.listenerAttached = 'true';
    }
    if (!filterCategorySelect.dataset.listenerAttached) {
        filterCategorySelect.addEventListener('change', handleFilterChange);
        filterCategorySelect.dataset.listenerAttached = 'true';
    }
    if (!exportCsvBtn.dataset.listenerAttached) {
        exportCsvBtn.addEventListener('click', handleExportCsv);
        exportCsvBtn.dataset.listenerAttached = 'true';
    }
    if (!importFileInput.dataset.listenerAttached) {
        importFileInput.addEventListener('change', handleImportCsv);
        importFileInput.dataset.listenerAttached = 'true';
    }
    if (!generateCsvFromTextBtn.dataset.listenerAttached) {
        generateCsvFromTextBtn.addEventListener('click', handleGenerateCsvFromText);
        generateCsvFromTextBtn.dataset.listenerAttached = 'true';
    }

    // Event delegation for edit/delete buttons in the table
    if (!problemTableBody.dataset.listenerAttached) {
        problemTableBody.addEventListener('click', (event) => {
            if (event.target.classList.contains('edit-btn')) {
                const id = parseInt(event.target.dataset.id, 10);
                handleEditProblem(id);
            } else if (event.target.classList.contains('delete-btn')) {
                const id = parseInt(event.target.dataset.id, 10);
                handleDeleteProblem(id);
            }
        });
        problemTableBody.dataset.listenerAttached = 'true';
    }

    // Add listener for search input
    if (searchQuestionInput && !searchQuestionInput.dataset.listenerAttached) {
        searchQuestionInput.addEventListener('input', handleSearchInput);
        searchQuestionInput.dataset.listenerAttached = 'true';
    }

    // Add listeners for table header clicks (for sorting)
    if (problemTableHead && !problemTableHead.dataset.listenerAttached) {
         problemTableHead.querySelectorAll('.sortable-header').forEach(header => {
             header.addEventListener('click', handleSortHeaderClick);
         });
         problemTableHead.dataset.listenerAttached = 'true';
     }

     // Listener for CSV format info link
     if (showCsvFormatInfoLink && !showCsvFormatInfoLink.dataset.listenerAttached) {
         showCsvFormatInfoLink.addEventListener('click', (event) => {
             event.preventDefault(); // Prevent default link behavior
             if (csvFormatInfoDiv) {
                 csvFormatInfoDiv.style.display = csvFormatInfoDiv.style.display === 'none' ? 'block' : 'none';
             }
         });
         showCsvFormatInfoLink.dataset.listenerAttached = 'true';
     }
 }

 function handleSearchInput(event) {
    currentSearchTerm = event.target.value.toLowerCase();
    loadProblems(); // Reload problems with the new search term
}

function handleSortHeaderClick(event) {
    const newSortKey = event.currentTarget.dataset.sortKey;
    if (!newSortKey) return; 

    if (currentSortKey === newSortKey) {
        currentSortDirection = currentSortDirection === 'asc' ? 'desc' : 'asc';
    } else {
        currentSortKey = newSortKey;
        currentSortDirection = 'asc';
    }
    loadProblems();
}


// --- Category Management ---

async function loadCategories() {
    try {
        const categories = await getAllCategories();
        console.log("Loading categories:", categories);

        categoryListEditSelect.innerHTML = '';
        problemCategorySelect.innerHTML = '';
        filterCategorySelect.innerHTML = '<option value="">すべて</option>';

        if (categories.length === 0) {
             categoryListEditSelect.innerHTML = '<option value="">カテゴリーなし</option>';
             problemCategorySelect.innerHTML = '<option value="">カテゴリーなし</option>';
             deleteCategoryBtn.disabled = true;
        } else {
            categories.forEach(cat => {
                const option = document.createElement('option');
                option.value = cat;
                option.textContent = cat;
                categoryListEditSelect.appendChild(option.cloneNode(true));
                problemCategorySelect.appendChild(option.cloneNode(true));
                filterCategorySelect.appendChild(option.cloneNode(true));
            });
             deleteCategoryBtn.disabled = false;
        }
         const quizCategorySelect = document.getElementById('quiz-category');
         if (quizCategorySelect) {
             quizCategorySelect.innerHTML = '<option value="">カテゴリー選択...</option>';
             categories.forEach(cat => {
                 const option = document.createElement('option');
                 option.value = cat;
                 option.textContent = cat;
                 quizCategorySelect.appendChild(option);
             });
         }
    } catch (error) {
        console.error("Failed to load categories:", error);
        alert("カテゴリーの読み込みに失敗しました。");
    }
}

async function handleAddCategory() {
    const name = newCategoryNameInput.value.trim();
    if (!name) {
        alert("カテゴリー名を入力してください。");
        return;
    }
    try {
        await addCategory(name);
        newCategoryNameInput.value = '';
        await loadCategories();
        alert(`カテゴリー「${name}」を追加しました。`);
    } catch (error) {
        console.error("Failed to add category:", error);
        alert(`カテゴリーの追加に失敗しました: ${error.message || error}`);
    }
}

async function handleDeleteCategory() {
    const name = categoryListEditSelect.value;
    if (!name) {
        alert("削除するカテゴリーを選択してください。");
        return;
    }
    if (!confirm(`カテゴリー「${name}」を削除しますか？\n注意: このカテゴリーに属する問題も削除されます！`)) {
        return;
    }
    try {
        const problemsToDelete = await getProblemsByCategory(name);
        await Promise.all(problemsToDelete.map(p => deleteProblem(p.id)));
        await deleteCategory(name);
        editorProblemsCache = await getAllProblems(); // Refresh cache
        await loadCategories();
        await loadProblems();
        alert(`カテゴリー「${name}」と関連する問題を削除しました。`);
    } catch (error) {
        console.error("Failed to delete category and associated problems:", error);
        alert(`カテゴリーの削除に失敗しました: ${error.message || error}`);
    }
}

// --- Problem Management ---

function clearProblemForm() {
    problemIdInput.value = '';
    problemCategorySelect.selectedIndex = 0;
    problemQuestionTextarea.value = '';
    problemAnswerTrueRadio.checked = true;
    problemExplanationTextarea.value = '';
    saveProblemBtn.textContent = '保存';
}

async function handleSaveProblem() {
    const id = problemIdInput.value ? parseInt(problemIdInput.value, 10) : null;
    const category = problemCategorySelect.value;
    const question = problemQuestionTextarea.value.trim();
    const answer = problemAnswerTrueRadio.checked;
    const explanation = problemExplanationTextarea.value.trim();

    if (!category) { alert("カテゴリーを選択してください。"); return; }
    if (!question) { alert("問題文を入力してください。"); return; }
    if (!explanation) { alert("解説を入力してください。"); return; }

    const problemData = { category, question, answer, explanation };
    if (id) problemData.id = id;

    try {
        if (id) {
            await updateProblem(problemData);
            alert(`問題 ID:${id} を更新しました。`);
        } else {
            const newId = await addProblem(problemData);
            alert(`問題 ID:${newId} を追加しました。`);
        }
        editorProblemsCache = await getAllProblems(); // Refresh cache
        clearProblemForm();
        await loadProblems();
    } catch (error) {
        console.error("Failed to save problem:", error);
        alert(`問題の保存に失敗しました: ${error.message || error}`);
    }
}

async function handleEditProblem(id) {
    console.log(`Editing problem ID: ${id}`);
    try {
        const problem = await getProblemById(id);
        if (!problem) { alert("指定された問題が見つかりません。"); return; }
        problemIdInput.value = problem.id;
        problemCategorySelect.value = problem.category;
        problemQuestionTextarea.value = problem.question;
        problem.answer ? problemAnswerTrueRadio.checked = true : problemAnswerFalseRadio.checked = true;
        problemExplanationTextarea.value = problem.explanation;
        saveProblemBtn.textContent = '更新';
        problemFormArea.scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
        console.error("Failed to load problem for editing:", error);
        alert("問題の読み込み中にエラーが発生しました。");
    }
}

async function handleDeleteProblem(id) {
    const problem = editorProblemsCache.find(p => p.id === id);
    const questionPreview = problem ? `「${problem.question.substring(0, 30)}...」` : `ID:${id}`;
    if (!confirm(`問題 ${questionPreview} を削除してもよろしいですか？`)) return;

    try {
        await deleteProblem(id);
        editorProblemsCache = await getAllProblems(); // Refresh cache
        alert(`問題 ID:${id} を削除しました。`);
        await loadProblems();
        if (parseInt(problemIdInput.value, 10) === id) clearProblemForm();
    } catch (error) {
        console.error("Failed to delete problem:", error);
        alert(`問題の削除に失敗しました: ${error.message || error}`);
    }
}

async function loadProblems() {
    const filterCategoryValue = filterCategorySelect.value; 
    let problemsToDisplay = [...editorProblemsCache]; 

    if (filterCategoryValue) {
        problemsToDisplay = problemsToDisplay.filter(p => p.category === filterCategoryValue);
    }

    if (currentSearchTerm) {
        problemsToDisplay = problemsToDisplay.filter(p =>
            p.question.toLowerCase().includes(currentSearchTerm) ||
            p.explanation.toLowerCase().includes(currentSearchTerm)
        );
    }

    if (currentSortKey) {
        problemsToDisplay.sort((a, b) => {
            let valA = a[currentSortKey];
            let valB = b[currentSortKey];
            if (typeof valA === 'boolean') { 
                valA = valA ? 1 : 0;
                valB = valB ? 1 : 0;
            } else if (typeof valA === 'string') {
                valA = valA.toLowerCase();
                valB = valB.toLowerCase();
            }
            let comparison = 0;
            if (valA > valB) comparison = 1;
            else if (valA < valB) comparison = -1;
            return currentSortDirection === 'asc' ? comparison : comparison * -1;
        });
    }

    problemTableHead.querySelectorAll('.sortable-header').forEach(th => {
        th.classList.remove('sort-asc', 'sort-desc');
        const indicator = th.querySelector('.sort-indicator');
        if (indicator) indicator.textContent = ''; 
        if (th.dataset.sortKey === currentSortKey) {
            th.classList.add(currentSortDirection === 'asc' ? 'sort-asc' : 'sort-desc');
            if (indicator) indicator.textContent = currentSortDirection === 'asc' ? ' ▲' : ' ▼';
        }
    });

    problemTableBody.innerHTML = '';
    if (problemsToDisplay.length === 0) {
        const row = problemTableBody.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 4;
        cell.textContent = '該当する問題がありません。';
        cell.style.textAlign = 'center';
    } else {
        problemsToDisplay.forEach(problem => {
            const row = problemTableBody.insertRow();
            row.insertCell().textContent = problem.category;
            // row.insertCell().textContent = problem.question.length > 50 ? problem.question.substring(0, 50) + '...' : problem.question; // ←問題文は非表示
            row.insertCell().textContent = problem.answer ? '○' : '×';
            const actionCell = row.insertCell();
            actionCell.innerHTML = `
                <button class="edit-btn" data-id="${problem.id}">編集</button>
                <button class="delete-btn" data-id="${problem.id}">削除</button>
            `;
        });
    }
}

function handleFilterChange() {
    loadProblems(); 
}

// --- CSV Import / Export ---

function parseCsvLine(line) {
    // console.log("[parseCsvLine] Raw line:", line); 
    const fields = [];
    let currentField = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
            if (inQuotes && i + 1 < line.length && line[i+1] === '"') { 
                currentField += '"';
                i++; 
            } else {
                inQuotes = !inQuotes; 
            }
        } else if (char === ',' && !inQuotes) {
            fields.push(currentField);
            currentField = '';
        } else {
            currentField += char;
        }
    }
    fields.push(currentField); 
    // console.log("[parseCsvLine] Fields before map:", fields); 

    const processedFields = fields.map(field => {
        if (field.startsWith('"') && field.endsWith('"')) {
            return field.substring(1, field.length - 1).replace(/""/g, '"');
        }
        return field; 
    });
    // console.log("[parseCsvLine] Processed fields:", processedFields); 
    return processedFields;
}

function parseCsv(csvString) {
    console.log("[parseCsv] Starting CSV parsing. Total length:", csvString.length);
    const problems = [];
    const lines = csvString.split(/\r?\n/);
    console.log(`[parseCsv] Split into ${lines.length} lines.`);

    if (lines.length < 1) {
        console.warn("[parseCsv] CSV string is empty or has no lines.");
        return problems;
    }

    const headerLine = lines[0].trim();
    if (!headerLine) {
        console.error("[parseCsv] Header line is empty.");
        throw new Error("CSVヘッダー行が空です。");
    }
    console.log("[parseCsv] Raw header line:", headerLine);
    const headerFields = parseCsvLine(headerLine).map(h => h.toLowerCase().trim()); 
    console.log("[parseCsv] Parsed header fields:", headerFields);

    const expectedHeader = ['category', 'question', 'answer', 'explanation'];
    if (!expectedHeader.every(h => headerFields.includes(h))) {
        console.error("[parseCsv] Header mismatch. Expected:", expectedHeader, "Got:", headerFields);
        throw new Error(`CSVヘッダーが無効です。必須列: ${expectedHeader.join(', ')} (実際のヘッダー: ${headerFields.join(', ')})`);
    }

    const catIndex = headerFields.indexOf('category');
    const qIndex = headerFields.indexOf('question');
    const ansIndex = headerFields.indexOf('answer');
    const expIndex = headerFields.indexOf('explanation');
    let skippedLinesCount = 0;

    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        console.log(`[parseCsv] Processing line ${i}: "${line}"`);
        if (!line) {
            console.log(`[parseCsv] Skipping empty line ${i + 1}.`);
            skippedLinesCount++;
            continue;
        }

        const values = parseCsvLine(line);
        console.log(`[parseCsv] Parsed values for line ${i + 1}:`, values);

        if (values.length === 4) { 
            try {
                const category = values[catIndex]?.trim() || '';
                const question = values[qIndex]?.trim() || '';
                const answerStr = values[ansIndex]?.trim().toUpperCase() || '';
                const explanation = values[expIndex]?.trim() || '';

                if (!category) {
                    console.warn(`[parseCsv] Skipping row ${i + 1}: Category is empty. Line: "${line}"`);
                    skippedLinesCount++;
                    continue;
                }
                if (!question) {
                    console.warn(`[parseCsv] Skipping row ${i + 1}: Question is empty. Line: "${line}"`);
                    skippedLinesCount++;
                    continue;
                }
                 if (!explanation) { 
                    console.warn(`[parseCsv] Skipping row ${i + 1}: Explanation is empty. Line: "${line}"`);
                    skippedLinesCount++;
                    continue;
                }
                if (answerStr !== 'TRUE' && answerStr !== 'FALSE') {
                    console.warn(`[parseCsv] Skipping row ${i + 1}: Invalid answer format ('${answerStr}', TRUE/FALSE expected). Line: "${line}"`);
                    skippedLinesCount++;
                    continue;
                }
                problems.push({ category, question, answer: answerStr === 'TRUE', explanation });
            } catch (parseError) {
                console.warn(`[parseCsv] Error parsing fields for row ${i + 1}: ${parseError.message}. Line: "${line}"`, parseError);
                skippedLinesCount++;
            }
        } else {
            console.warn(`[parseCsv] Skipping row ${i + 1}: Incorrect number of columns (${values.length} found, expected 4). Line: "${line}", Parsed values:`, values);
            skippedLinesCount++;
        }
    }
    console.log(`[parseCsv] Finished parsing. Total problems parsed: ${problems.length}, Total lines skipped: ${skippedLinesCount}`);
    return problems;
}


function handleExportCsv() {
    getAllProblems().then(problems => {
        if (problems.length === 0) {
            alert("エクスポートする問題がありません。");
            return;
        }
        const header = ['category', 'question', 'answer', 'explanation'];
        const rows = problems.map(p => [
            `"${p.category.replace(/"/g, '""')}"`,
            `"${p.question.replace(/"/g, '""')}"`,
            p.answer ? 'TRUE' : 'FALSE',
            `"${p.explanation.replace(/"/g, '""')}"`
        ]);
        const csvContent = [header.join(','), ...rows.map(row => row.join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", "quiz_problems.csv");
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        console.log("CSV Exported");
    }).catch(error => {
        console.error("Failed to export CSV:", error);
        alert("CSVのエクスポートに失敗しました。");
    });
}

function handleImportCsv(event) {
    const file = event.target.files[0];
    if (!file) return;

    editorProblemsCache = []; 
    console.log("[handleImportCsv] editorProblemsCache cleared.");

    const reader = new FileReader();
    reader.onload = async (e) => {
        const csvContent = e.target.result;
        try {
            const problemsToImport = parseCsv(csvContent);
            if (problemsToImport.length === 0) {
                alert("CSVファイルに有効な問題データが見つかりませんでした。");
                return;
            }
            if (!confirm(`${problemsToImport.length} 件の問題をインポートしますか？`)) {
                importFileInput.value = ''; return;
            }
            
            let successfulImports = 0;
            let failedImports = 0;
            const existingCategories = new Set(await getAllCategories());
            
            const results = await Promise.allSettled(problemsToImport.map(async (problem, index) => {
                if (!problem.category || !problem.question || typeof problem.answer !== 'boolean' || !problem.explanation) {
                     // This specific problem object might be malformed from parseCsv if a line was truly bad
                     console.warn(`[handleImportCsv] Problem object at index ${index} is invalid before attempting to add. Problem:`, problem);
                     throw new Error(`Invalid data structure for problem at index ${index}`);
                }
                if (!existingCategories.has(problem.category)) {
                    try {
                        await addCategory(problem.category);
                        existingCategories.add(problem.category);
                    } catch (addCatError) {
                        throw new Error(`Failed to add category "${problem.category}" for problem at index ${index}: ${addCatError.message}`);
                    }
                }
                await addProblem(problem);
            }));

            results.forEach((result, index) => {
                if (result.status === 'fulfilled') {
                    successfulImports++;
                } else {
                    failedImports++;
                    // The original CSV line number is i+1 (from parseCsv loop), and problemsToImport is 0-indexed.
                    // So, problem at index `j` in problemsToImport roughly corresponds to original CSV line `j + header_lines + initial_skipped_lines`.
                    // This is an approximation for logging.
                    console.warn(`[handleImportCsv] Failed to import problem (index ${index} in problemsToImport array): ${result.reason}`);
                }
            });
            console.log(`[handleImportCsv] Import processing finished. Successful: ${successfulImports}, Failed: ${failedImports}`);
            alert(`インポート完了: ${successfulImports}件成功, ${failedImports}件エラー`);

            // Wait a bit before refreshing, to allow DB operations to settle.
            setTimeout(async () => {
                console.log("[handleImportCsv] Refreshing problems cache and views after timeout...");
                try {
                    editorProblemsCache = await getAllProblems(); 
                    await loadProblems();
                    await loadCategories();
                    console.log("[handleImportCsv] Cache and views refreshed.");
                } catch (refreshError) {
                    console.error("[handleImportCsv] Error refreshing data after import:", refreshError);
                    alert("インポート後のデータ再読み込みに失敗しました。");
                }
            }, 500); // 500ms delay

        } catch (error) {
            console.error("CSV Import Error:", error);
            alert(`CSVのインポート中にエラーが発生しました: ${error.message}`);
        } finally {
            importFileInput.value = '';
        }
    };
    reader.onerror = (error) => {
        console.error("File Reading Error:", error);
        alert("ファイルの読み込みに失敗しました。");
        importFileInput.value = '';
    };
    reader.readAsText(file);
}

function handleGenerateCsvFromText() {
    const textContent = csvTextInput.value.trim();
    if (!textContent) {
        alert("テキストエリアにCSVデータを入力または貼り付けてください。");
        return;
    }
    const csvHeader = 'category,question,answer,explanation';
    const fullCsvContent = `${csvHeader}\n${textContent}`;
    try {
        const blob = new Blob([fullCsvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", "generated_quiz_problems.csv");
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        console.log("CSV Generated from text");
    } catch (error) {
        console.error("Failed to generate CSV from text:", error);
        alert("テキストからのCSV生成に失敗しました。");
    }
}

function updateEditorTexts() {
  // タイトル
  const editorTitle = document.querySelector('#editor-view h2');
  if (editorTitle) editorTitle.textContent = t('editorTitle');
  // カテゴリー管理
  const catMgmtTitle = document.querySelector('#category-management-area h3');
  if (catMgmtTitle) catMgmtTitle.textContent = t('categoryManagement');
  const newCatLabel = document.querySelector('label[for="new-category-name"]');
  if (newCatLabel) newCatLabel.textContent = t('newCategoryName');
  const addCatBtn = document.getElementById('add-category-btn');
  if (addCatBtn) addCatBtn.textContent = t('addCategory');
  const regCatLabel = document.querySelector('label[for="category-list-edit"]');
  if (regCatLabel) regCatLabel.textContent = t('registeredCategories');
  const delCatBtn = document.getElementById('delete-category-btn');
  if (delCatBtn) delCatBtn.textContent = t('deleteCategory');
  // 問題追加・編集
  const problemFormTitle = document.querySelector('#problem-form-area h3');
  if (problemFormTitle) problemFormTitle.textContent = t('problemForm');
  const catLabel = document.querySelector('label[for="problem-category"]');
  if (catLabel) catLabel.textContent = t('category');
  const questionLabel = document.querySelector('label[for="problem-question"]');
  if (questionLabel) questionLabel.textContent = t('questionLabel');
  const answerLabel = document.querySelector('label[for="problem-answer-true"]');
  if (answerLabel) answerLabel.textContent = t('answerLabel');
  const explanationLabel = document.querySelector('label[for="problem-explanation"]');
  if (explanationLabel) explanationLabel.textContent = t('explanationLabel');
  const saveBtn = document.getElementById('save-problem-btn');
  if (saveBtn) saveBtn.textContent = t('saveProblem');
  const clearBtn = document.getElementById('clear-form-btn');
  if (clearBtn) clearBtn.textContent = t('clearForm');
  // 問題一覧
  const problemListTitle = document.querySelector('#problem-list-area h3');
  if (problemListTitle) problemListTitle.textContent = t('problemList');
  const filterCatLabel = document.querySelector('label[for="filter-category"]');
  if (filterCatLabel) filterCatLabel.textContent = t('filterCategory');
  const searchQLabel = document.querySelector('label[for="search-question"]');
  if (searchQLabel) searchQLabel.textContent = t('searchQuestion');
  const ths = document.querySelectorAll('#problem-table th');
  if (ths.length >= 4) {
    ths[0].textContent = t('category');
    ths[1].textContent = t('questionLabel');
    ths[2].textContent = t('answerLabel');
    ths[3].textContent = t('operation');
  }
  // インポート・エクスポート
  const importExportTitle = document.querySelector('#import-export-area h3');
  if (importExportTitle) importExportTitle.textContent = t('importExport');
  const importCSVLabel = document.querySelector('label[for="import-file"]');
  if (importCSVLabel) importCSVLabel.textContent = t('importCSV');
  const exportCSVBtn = document.getElementById('export-csv-btn');
  if (exportCSVBtn) exportCSVBtn.textContent = t('exportCSV');
  // テキストからCSV生成
  const generateCSVTitle = document.querySelector('#generate-csv-area h3');
  if (generateCSVTitle) generateCSVTitle.textContent = t('generateCSV');
  const csvInputLabel = document.querySelector('label[for="csv-text-input"]');
  if (csvInputLabel) csvInputLabel.textContent = t('csvInput');
  const generateCSVBtn = document.getElementById('generate-csv-from-text-btn');
  if (generateCSVBtn) generateCSVBtn.textContent = t('generateCSVFromText');
  // 戻るボタン
  const backBtn = document.getElementById('back-to-menu-from-editor-btn');
  if (backBtn) backBtn.textContent = t('backToMenu');
  // CSV説明・プロンプト例の多言語化処理は削除
}
document.addEventListener('languageChanged', updateEditorTexts);
updateEditorTexts();

// Make initializeEditorView globally accessible if called from main.js without modules
window.initializeEditorView = initializeEditorView;
