// Ensure storage.js functions are available
if (typeof openDB !== 'function') {
    console.error("storage.js seems not loaded or initialized before history.js");
}

// --- DOM Element References ---
const historyView = document.getElementById('history-view');
const filterHistoryCategorySelect = document.getElementById('filter-history-category');
const filterHistoryResultSelect = document.getElementById('filter-history-result');
const clearHistoryBtn = document.getElementById('clear-history-btn');
const historyTableBody = document.querySelector('#history-table tbody');

// --- Initialization ---
// Called by main.js when switching to the history view
async function initializeHistoryView() {
    console.log("Initializing History View...");
    await loadCategoriesForHistoryFilter();
    await loadAndDisplayHistory();
    setupHistoryEventListeners();
}

function setupHistoryEventListeners() {
    // Ensure listeners are added only once
    if (!filterHistoryCategorySelect.dataset.listenerAttached) {
        filterHistoryCategorySelect.addEventListener('change', handleHistoryFilterChange);
        filterHistoryCategorySelect.dataset.listenerAttached = 'true';
    }
    if (!filterHistoryResultSelect.dataset.listenerAttached) {
        filterHistoryResultSelect.addEventListener('change', handleHistoryFilterChange);
        filterHistoryResultSelect.dataset.listenerAttached = 'true';
    }
    if (!clearHistoryBtn.dataset.listenerAttached) {
        clearHistoryBtn.addEventListener('click', handleClearHistory);
        clearHistoryBtn.dataset.listenerAttached = 'true';
    }
}

// --- Category Loading for Filter ---
async function loadCategoriesForHistoryFilter() {
    try {
        const categories = await getAllCategories();
        console.log("Loading categories for history filter:", categories);
        filterHistoryCategorySelect.innerHTML = '<option value="">すべて</option>'; // Reset, keep 'all'
        categories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat;
            option.textContent = cat;
            filterHistoryCategorySelect.appendChild(option);
        });
    } catch (error) {
        console.error("Failed to load categories for history filter:", error);
        // Don't alert, filter just won't work fully
    }
}

// --- History Loading and Display ---
async function loadAndDisplayHistory() {
    const filterCategory = filterHistoryCategorySelect.value;
    const filterResult = filterHistoryResultSelect.value; // '', 'correct', 'incorrect'

     console.log(`Loading history with filters: Category='${filterCategory}', Result='${filterResult}'`);

     try {
         console.log("Attempting to get all history entries...");
         const historyEntries = await getAllHistory(); // Gets all history, sorted by timestamp desc
         console.log(`Successfully retrieved ${historyEntries.length} history entries.`);

         console.log("Attempting to get all problems for mapping...");
         const allProblems = await getAllProblems(); // Fetch all problems to map ID to question text
         console.log(`Successfully retrieved ${allProblems.length} problems.`);

         // Create a map for quick problem lookup by ID
         const problemMap = new Map(allProblems.map(p => [p.id, p]));
         console.log("Problem map created.");

        historyTableBody.innerHTML = ''; // Clear existing rows

        if (historyEntries.length === 0) {
            displayNoHistoryMessage();
            return;
         }

         let displayedCount = 0;
         console.log("Processing history entries...");
         historyEntries.forEach((entry, index) => {
             console.log(`Processing entry ${index + 1}:`, entry); // Log each entry
             // Apply filters
             if (filterCategory && entry.category !== filterCategory) {
                 console.log(`  Skipping entry ${index + 1} due to category filter.`);
                return; // Skip if category doesn't match filter
             }
             if (filterResult) {
                 const expectedResult = filterResult === 'correct';
                 if (entry.isCorrect !== expectedResult) {
                      console.log(`  Skipping entry ${index + 1} due to result filter.`);
                     return; // Skip if result doesn't match filter
                 }
             }

             const problem = problemMap.get(entry.problemId);
             console.log(`  Mapped problem for ID ${entry.problemId}:`, problem); // Log the mapped problem
             const questionText = problem ? problem.question : `(問題 ID: ${entry.problemId} は削除されました)`;
             // Find user's answer (assuming ○/× quiz, need to infer from isCorrect and actual answer if stored)
            // For simplicity, let's just show Correct/Incorrect for now.
            // If we stored the user's actual answer (true/false) in history, we could display it.

            const row = historyTableBody.insertRow();
            row.insertCell().textContent = new Date(entry.timestamp).toLocaleString('ja-JP');
            row.insertCell().textContent = entry.category;
            row.insertCell().textContent = questionText.length > 40 ? questionText.substring(0, 40) + '...' : questionText; // Truncate
            // Placeholder for user's answer - would need to store it in history object
            row.insertCell().textContent = '-'; // Or infer based on isCorrect/problem.answer if needed
            const resultCell = row.insertCell();
            resultCell.textContent = entry.isCorrect ? '正解' : '不正解';
            resultCell.style.color = entry.isCorrect ? 'green' : 'red';

            displayedCount++;
        });

         if (displayedCount === 0) {
             console.log("No history entries matched the filters.");
             displayNoHistoryMessage(true); // Indicate no results match filters
         } else {
             console.log(`Finished processing. Displayed ${displayedCount} history entries.`);
         }

     } catch (error) {
         console.error("Failed to load or display history:", error); // Log the specific error
         alert("履歴の読み込みまたは表示に失敗しました。"); // Keep the user alert
         historyTableBody.innerHTML = '<tr><td colspan="5" style="color: red; text-align: center;">履歴の読み込みエラー</td></tr>';
    }
}

function displayNoHistoryMessage(isFiltered = false) {
    historyTableBody.innerHTML = ''; // Clear first
    const row = historyTableBody.insertRow();
    const cell = row.insertCell();
    cell.colSpan = 5; // Span all columns
    cell.textContent = isFiltered ? '指定された条件に一致する履歴はありません。' : '解答履歴はありません。';
    cell.style.textAlign = 'center';
    cell.style.padding = '20px';
}

// --- Event Handlers ---
function handleHistoryFilterChange() {
    loadAndDisplayHistory(); // Reload history with new filter values
}

async function handleClearHistory() {
    if (!confirm("本当にすべての解答履歴を削除しますか？この操作は元に戻せません。")) {
        return;
    }
    try {
        await clearHistory();
        alert("解答履歴をすべて削除しました。");
        await loadAndDisplayHistory(); // Refresh the view
        // Also update the 'Start Incorrect Quiz' button status on the quiz view
        if (window.loadCategoriesForQuizSelection) {
             window.loadCategoriesForQuizSelection();
        }
    } catch (error) {
        console.error("Failed to clear history:", error);
        alert(`履歴の削除に失敗しました: ${error.message || error}`);
    }
}

function updateHistoryTexts() {
  // タイトル
  const historyTitle = document.querySelector('#history-view h2');
  if (historyTitle) historyTitle.textContent = t('historyTitle');
  // ラベル
  const filterCatLabel = document.querySelector('label[for="filter-history-category"]');
  if (filterCatLabel) filterCatLabel.textContent = t('filterCategory');
  const filterResultLabel = document.querySelector('label[for="filter-history-result"]');
  if (filterResultLabel) filterResultLabel.textContent = t('filterResult');
  // セレクト
  const filterCatSelect = document.getElementById('filter-history-category');
  if (filterCatSelect) filterCatSelect.options[0].textContent = t('all');
  const filterResultSelect = document.getElementById('filter-history-result');
  if (filterResultSelect) {
    filterResultSelect.options[0].textContent = t('all');
    filterResultSelect.options[1].textContent = t('correctOnly');
    filterResultSelect.options[2].textContent = t('incorrectOnly');
  }
  // ボタン
  const clearBtn = document.getElementById('clear-history-btn');
  if (clearBtn) clearBtn.textContent = t('clearHistory');
  // 表ヘッダー
  const ths = document.querySelectorAll('#history-table th');
  if (ths.length >= 5) {
    ths[0].textContent = t('date');
    ths[1].textContent = t('category');
    ths[2].textContent = t('question');
    ths[3].textContent = t('answer');
    ths[4].textContent = t('result');
  }
  // 戻るボタン
  const backBtn = document.getElementById('back-to-menu-from-history-btn');
  if (backBtn) backBtn.textContent = t('backToMenu');
}
document.addEventListener('languageChanged', updateHistoryTexts);
updateHistoryTexts();

// Make initializeHistoryView globally accessible if called from main.js
window.initializeHistoryView = initializeHistoryView;
