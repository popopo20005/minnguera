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

const generateCsvArea = document.getElementById('generate-csv-area');
const csvTextInput = document.getElementById('csv-text-input');
 const generateCsvFromTextBtn = document.getElementById('generate-csv-from-text-btn');

 // --- State Variables for Search and Sort ---
 let currentSearchTerm = '';
 let currentSortKey = null; // 'category', 'question', 'answer'
 let currentSortDirection = 'asc'; // 'asc' or 'desc'


 // --- Initialization ---
 // This function is called by main.js when switching to the editor view
async function initializeEditorView() {
    console.log("Initializing Editor View...");
    await loadCategories(); // Load categories into all dropdowns first
    await loadProblems();   // Load all problems initially
    setupEditorEventListeners();
}

function setupEditorEventListeners() {
    // --- Event Listeners (ensure they are added only once) ---
    // Use event delegation or check if listeners already exist if initializeEditorView can be called multiple times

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
}


// --- Category Management ---

async function loadCategories() {
    try {
        const categories = await getAllCategories();
        console.log("Loading categories:", categories);

        // Clear existing options (except the default 'すべて')
        categoryListEditSelect.innerHTML = '';
        problemCategorySelect.innerHTML = '';
        filterCategorySelect.innerHTML = '<option value="">すべて</option>'; // Keep the 'all' option

        if (categories.length === 0) {
            // Handle case with no categories yet
             categoryListEditSelect.innerHTML = '<option value="">カテゴリーなし</option>';
             problemCategorySelect.innerHTML = '<option value="">カテゴリーなし</option>';
             deleteCategoryBtn.disabled = true; // Disable delete if no categories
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
         // Also update quiz view category select if needed (might belong in quiz.js)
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
        newCategoryNameInput.value = ''; // Clear input
        await loadCategories(); // Refresh dropdowns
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

    // Confirmation
    if (!confirm(`カテゴリー「${name}」を削除しますか？\n注意: このカテゴリーに属する問題も削除されます！`)) {
        return;
    }

    try {
        // 1. Find problems associated with this category
        const problemsToDelete = await getProblemsByCategory(name);

        // 2. Delete associated problems
        // Use Promise.all to delete them concurrently (or sequentially if preferred)
        await Promise.all(problemsToDelete.map(p => deleteProblem(p.id)));
        console.log(`Deleted ${problemsToDelete.length} problems associated with category ${name}`);

        // 3. Delete the category itself
        await deleteCategory(name);

        await loadCategories(); // Refresh dropdowns
        await loadProblems();   // Refresh problem list (as problems were deleted)
        alert(`カテゴリー「${name}」と関連する問題を削除しました。`);
    } catch (error) {
        console.error("Failed to delete category and associated problems:", error);
        alert(`カテゴリーの削除に失敗しました: ${error.message || error}`);
    }
}


// --- Problem Management ---

function clearProblemForm() {
    problemIdInput.value = '';
    problemCategorySelect.selectedIndex = 0; // Reset to first category or handle no categories case
    problemQuestionTextarea.value = '';
    problemAnswerTrueRadio.checked = true; // Default to true (○)
    problemExplanationTextarea.value = '';
    saveProblemBtn.textContent = '保存'; // Reset button text
}

async function handleSaveProblem() {
    const id = problemIdInput.value ? parseInt(problemIdInput.value, 10) : null;
    const category = problemCategorySelect.value;
    const question = problemQuestionTextarea.value.trim();
    const answer = problemAnswerTrueRadio.checked; // true for ○, false for ×
    const explanation = problemExplanationTextarea.value.trim();

    if (!category) {
        alert("カテゴリーを選択してください。");
        return;
    }
    if (!question) {
        alert("問題文を入力してください。");
        return;
    }
     if (!explanation) {
        alert("解説を入力してください。");
        return;
    }


    const problemData = { category, question, answer, explanation };
    if (id) {
        problemData.id = id; // Include ID for updates
    }

    try {
        if (id) {
            // Update existing problem
            await updateProblem(problemData);
            alert(`問題 ID:${id} を更新しました。`);
        } else {
            // Add new problem
            const newId = await addProblem(problemData);
            alert(`問題 ID:${newId} を追加しました。`);
        }
        clearProblemForm();
        await loadProblems(filterCategorySelect.value); // Reload problems, respecting current filter
    } catch (error) {
        console.error("Failed to save problem:", error);
        alert(`問題の保存に失敗しました: ${error.message || error}`);
    }
}

async function handleEditProblem(id) {
    console.log(`Editing problem ID: ${id}`);
    try {
        const problem = await getProblemById(id);
        if (!problem) {
            alert("指定された問題が見つかりません。");
            return;
        }
        problemIdInput.value = problem.id;
        problemCategorySelect.value = problem.category;
        problemQuestionTextarea.value = problem.question;
        if (problem.answer) {
            problemAnswerTrueRadio.checked = true;
        } else {
            problemAnswerFalseRadio.checked = true;
        }
        problemExplanationTextarea.value = problem.explanation;
        saveProblemBtn.textContent = '更新'; // Change button text
        problemFormArea.scrollIntoView({ behavior: 'smooth' }); // Scroll to form
    } catch (error) {
        console.error("Failed to load problem for editing:", error);
        alert("問題の読み込み中にエラーが発生しました。");
    }
}

async function handleDeleteProblem(id) {
    // Get problem details to show in confirmation (optional but helpful)
    const problem = allProblemsCache.find(p => p.id === id); // Use cache if available
    const questionPreview = problem ? `「${problem.question.substring(0, 30)}...」` : `ID:${id}`;

    if (!confirm(`問題 ${questionPreview} を削除してもよろしいですか？`)) {
        return; // Do nothing if user cancels
    }
    try {
        await deleteProblem(id);
        alert(`問題 ID:${id} を削除しました。`);
        await loadProblems(filterCategorySelect.value); // Reload problems, respecting current filter
         // If the deleted problem was being edited, clear the form
         if (parseInt(problemIdInput.value, 10) === id) {
             clearProblemForm();
         }
    } catch (error) {
        console.error("Failed to delete problem:", error);
        alert(`問題の削除に失敗しました: ${error.message || error}`);
    }
}

async function loadProblems(filterCategory = '') {
    try {
        let problems;
        if (filterCategory) {
            console.log(`Loading problems for category: ${filterCategory}`);
            problems = await getProblemsByCategory(filterCategory);
        } else {
            console.log("Loading all problems");
            problems = await getAllProblems();
        }

        problemTableBody.innerHTML = ''; // Clear existing table rows

        if (problems.length === 0) {
            const row = problemTableBody.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 4; // Span across all columns
            cell.textContent = filterCategory ? 'このカテゴリーには問題がありません。' : '問題が登録されていません。';
            cell.style.textAlign = 'center';
        } else {
            problems.forEach(problem => {
                const row = problemTableBody.insertRow();
                row.insertCell().textContent = problem.category;
                row.insertCell().textContent = problem.question.length > 50 ? problem.question.substring(0, 50) + '...' : problem.question; // Truncate long questions
                row.insertCell().textContent = problem.answer ? '○' : '×';

                const actionCell = row.insertCell();
                actionCell.innerHTML = `
                    <button class="edit-btn" data-id="${problem.id}">編集</button>
                    <button class="delete-btn" data-id="${problem.id}">削除</button>
                `;
            });
        }
    } catch (error) {
        console.error("Failed to load problems:", error);
        alert("問題リストの読み込みに失敗しました。");
        problemTableBody.innerHTML = '<tr><td colspan="4" style="color: red; text-align: center;">問題の読み込みエラー</td></tr>';
    }
}

function handleFilterChange() {
    const selectedCategory = filterCategorySelect.value;
    loadProblems(selectedCategory);
}


// --- CSV Import / Export ---

function handleExportCsv() {
    getAllProblems().then(problems => {
        if (problems.length === 0) {
            alert("エクスポートする問題がありません。");
            return;
        }

        // Define CSV Header
        const header = ['category', 'question', 'answer', 'explanation'];
        // Convert problem data to CSV rows
        const rows = problems.map(p => [
            `"${p.category.replace(/"/g, '""')}"`, // Escape double quotes
            `"${p.question.replace(/"/g, '""')}"`,
            p.answer ? 'TRUE' : 'FALSE', // Use TRUE/FALSE for clarity
            `"${p.explanation.replace(/"/g, '""')}"`
        ]);

        // Combine header and rows
        const csvContent = [header.join(','), ...rows.map(row => row.join(','))].join('\n');

        // Create a Blob and trigger download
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
    if (!file) {
        return; // No file selected
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
        const csvContent = e.target.result;
        try {
            const problemsToImport = parseCsv(csvContent);
            if (problemsToImport.length === 0) {
                alert("CSVファイルに有効な問題データが見つかりませんでした。");
                return;
            }

            if (!confirm(`${problemsToImport.length} 件の問題をインポートしますか？\n（既存の同カテゴリー・問題文の問題は上書きされません）`)) {
                 importFileInput.value = ''; // Reset file input
                return;
            }

            let importedCount = 0;
            let skippedCount = 0; // Keep track of skipped rows due to format issues in parseCsv (though current parseCsv warns)
            let errorCount = 0;
            let newCategoriesAdded = new Set(); // Keep track of categories added during this import

            // Get existing categories ONCE before the loop
            const existingCategories = new Set(await getAllCategories());

            // Use Promise.allSettled to handle individual import errors without stopping the whole process
            const results = await Promise.allSettled(problemsToImport.map(async (problem) => {
                 // Basic validation (already done in parseCsv, but double-check)
                 if (!problem.category || !problem.question || typeof problem.answer !== 'boolean' || !problem.explanation) {
                     throw new Error(`Invalid data format for question: ${problem.question.substring(0, 20)}...`);
                 }

                 // Check if category exists, if not, add it automatically
                 if (!existingCategories.has(problem.category)) {
                     console.log(`Category "${problem.category}" not found, attempting to add.`);
                     try {
                         await addCategory(problem.category);
                         existingCategories.add(problem.category); // Add to our set to avoid re-adding
                         newCategoriesAdded.add(problem.category); // Track newly added ones for potential feedback
                         console.log(`Category "${problem.category}" added successfully.`);
                     } catch (addCatError) {
                         // If adding the category fails (e.g., DB error), throw an error for this problem
                         throw new Error(`Failed to automatically add category "${problem.category}": ${addCatError.message || addCatError}`);
                     }
                 }

                // We won't check for duplicates here, just add them.
                // If duplicate checking is needed, it would require fetching existing problems first.
                await addProblem(problem);
            }));

            results.forEach((result, index) => {
                if (result.status === 'fulfilled') {
                    importedCount++;
                } else {
                    errorCount++;
                    console.warn(`Failed to import row ${index + 1}: ${result.reason}`);
                    // Optionally collect specific error messages to show the user
                }
            });


            alert(`インポート完了: ${importedCount}件成功, ${errorCount}件エラー`);
            await loadProblems(filterCategorySelect.value); // Refresh list
            await loadCategories(); // Refresh categories in case new ones were implicitly added (if logic changes)

        } catch (error) {
            console.error("CSV Import Error:", error);
            alert(`CSVのインポート中にエラーが発生しました: ${error.message}`);
        } finally {
             importFileInput.value = ''; // Reset file input regardless of success/failure
        }
    };

    reader.onerror = (error) => {
        console.error("File Reading Error:", error);
        alert("ファイルの読み込みに失敗しました。");
        importFileInput.value = ''; // Reset file input
    };

    reader.readAsText(file); // Read the file as text
}

function parseCsv(csvString) {
    const problems = [];
    const lines = csvString.split(/\r?\n/); // Split lines, handle different line endings
    if (lines.length < 2) return problems; // Need header + at least one data row

    // Assume header is the first line
    const header = lines[0].split(',').map(h => h.trim().toLowerCase());
    const expectedHeader = ['category', 'question', 'answer', 'explanation'];

    // Basic header validation (check if expected columns exist)
    if (!expectedHeader.every(h => header.includes(h))) {
        throw new Error(`CSVヘッダーが無効です。必須列: ${expectedHeader.join(', ')}`);
    }

    // Get indices of required columns
    const catIndex = header.indexOf('category');
    const qIndex = header.indexOf('question');
    const ansIndex = header.indexOf('answer');
    const expIndex = header.indexOf('explanation');

    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue; // Skip empty lines

        // Simple CSV parsing (doesn't handle commas within quoted fields perfectly)
        // For robust parsing, a library might be better.
        const values = line.split(','); // This is a naive split

        // TODO: Improve CSV parsing to handle quoted fields containing commas.
        // This simple split will break if fields contain commas.
        // Example: "Category A","Question, with comma","TRUE","Explanation"

        if (values.length > Math.max(catIndex, qIndex, ansIndex, expIndex)) {
             try {
                const category = values[catIndex]?.trim().replace(/^"|"$/g, '').replace(/""/g, '"') || '';
                const question = values[qIndex]?.trim().replace(/^"|"$/g, '').replace(/""/g, '"') || '';
                const answerStr = values[ansIndex]?.trim().toUpperCase() || '';
                const explanation = values[expIndex]?.trim().replace(/^"|"$/g, '').replace(/""/g, '"') || '';

                // Basic validation for each row
                if (!category || !question || !explanation || (answerStr !== 'TRUE' && answerStr !== 'FALSE')) {
                     console.warn(`Skipping invalid row ${i + 1}: Missing data or invalid answer format ('TRUE'/'FALSE' expected). Line: ${line}`);
                    continue;
                }

                problems.push({
                    category: category,
                    question: question,
                    answer: answerStr === 'TRUE',
                    explanation: explanation
                });
             } catch (parseError) {
                 console.warn(`Skipping row ${i + 1} due to parsing error: ${parseError.message}. Line: ${line}`);
             }
        } else {
             console.warn(`Skipping row ${i + 1}: Incorrect number of columns. Line: ${line}`);
        }
    }
    return problems;
}

function handleGenerateCsvFromText() {
    const textContent = csvTextInput.value.trim();
    if (!textContent) {
        alert("テキストエリアにCSVデータを入力または貼り付けてください。");
        return;
    }

    // Add header row
    const csvHeader = 'category,question,answer,explanation';
    const fullCsvContent = `${csvHeader}\n${textContent}`;

    // Create a Blob and trigger download
    try {
        const blob = new Blob([fullCsvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", "generated_quiz_problems.csv"); // Different filename
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        console.log("CSV Generated from text");
        // Optionally clear the textarea after generation
        // csvTextInput.value = '';
    } catch (error) {
        console.error("Failed to generate CSV from text:", error);
        alert("テキストからのCSV生成に失敗しました。");
    }
}

// Make initializeEditorView globally accessible if called from main.js without modules
window.initializeEditorView = initializeEditorView;
