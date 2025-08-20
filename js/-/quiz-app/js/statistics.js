// Ensure storage.js functions are available
if (typeof openDB !== 'function' || typeof getAllHistory !== 'function' || typeof getAllProblems !== 'function' || typeof getAllCategories !== 'function') {
    console.error("storage.js or its functions seem not loaded or initialized before statistics.js");
}

// --- DOM Element References ---
const statsTotalAnsweredSpan = document.getElementById('stats-total-answered');
const statsTotalCorrectSpan = document.getElementById('stats-total-correct');
const statsOverallAccuracySpan = document.getElementById('stats-overall-accuracy');
const statsCategoryTbody = document.getElementById('stats-category-tbody');
const statsWorstProblemsListUl = document.getElementById('stats-worst-problems-list');

// --- Initialization Function (called by main.js) ---
async function initializeStatsView() {
    console.log("Initializing Statistics View...");
    await calculateAndDisplayStatistics();
}

// --- Statistics Calculation and Display Logic ---
async function calculateAndDisplayStatistics() {
    try {
        const historyEntries = await getAllHistory();
        const allProblems = await getAllProblems(); // Needed for problem text
        const allCategories = await getAllCategories();

        if (!statsTotalAnsweredSpan || !statsTotalCorrectSpan || !statsOverallAccuracySpan || !statsCategoryTbody || !statsWorstProblemsListUl) {
            console.error("One or more stats DOM elements not found.");
            return;
        }

        // 1. Overall Statistics
        const totalAnswered = historyEntries.length;
        const totalCorrect = historyEntries.filter(entry => entry.isCorrect).length;
        const overallAccuracy = totalAnswered > 0 ? ((totalCorrect / totalAnswered) * 100).toFixed(1) : 0;

        statsTotalAnsweredSpan.textContent = totalAnswered;
        statsTotalCorrectSpan.textContent = totalCorrect;
        statsOverallAccuracySpan.textContent = overallAccuracy;

        // 2. Category-wise Statistics
        statsCategoryTbody.innerHTML = ''; // Clear previous stats
        if (allCategories.length === 0 && totalAnswered > 0) {
             const row = statsCategoryTbody.insertRow();
             const cell = row.insertCell();
             cell.colSpan = 4;
             cell.textContent = "カテゴリーが登録されていません。";
        } else if (totalAnswered === 0) {
            const row = statsCategoryTbody.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 4;
            cell.textContent = "解答履歴がありません。";
        } else {
            allCategories.forEach(category => {
                const categoryHistory = historyEntries.filter(entry => entry.category === category);
                const catTotalAnswered = categoryHistory.length;
                const catTotalCorrect = categoryHistory.filter(entry => entry.isCorrect).length;
                const catAccuracy = catTotalAnswered > 0 ? ((catTotalCorrect / catTotalAnswered) * 100).toFixed(1) : 0;

                if (catTotalAnswered > 0) { // Only display categories with history
                    const row = statsCategoryTbody.insertRow();
                    row.insertCell().textContent = category;
                    row.insertCell().textContent = catTotalAnswered;
                    row.insertCell().textContent = catTotalCorrect;
                    row.insertCell().textContent = catAccuracy;
                }
            });
             if (statsCategoryTbody.rows.length === 0) { // If all categories had 0 answers
                const row = statsCategoryTbody.insertRow();
                const cell = row.insertCell();
                cell.colSpan = 4;
                cell.textContent = "各カテゴリーでの解答履歴がありません。";
            }
        }


        // 3. Worst Performing Problems (e.g., top 5 most incorrect)
        statsWorstProblemsListUl.innerHTML = ''; // Clear previous list
        const problemStats = {}; // { problemId: { incorrectCount: 0, total: 0, questionText: "" } }

        historyEntries.forEach(entry => {
            if (!problemStats[entry.problemId]) {
                const problemData = allProblems.find(p => p.id === entry.problemId);
                problemStats[entry.problemId] = {
                    incorrectCount: 0,
                    total: 0,
                    questionText: problemData ? problemData.question : `問題ID ${entry.problemId} (削除済?)`,
                    category: problemData ? problemData.category : "N/A"
                };
            }
            problemStats[entry.problemId].total++;
            if (!entry.isCorrect) {
                problemStats[entry.problemId].incorrectCount++;
            }
        });

        const worstProblems = Object.values(problemStats)
            .filter(p => p.incorrectCount > 0) // Only consider problems answered incorrectly at least once
            .sort((a, b) => {
                // Primary sort: by incorrectCount (descending)
                if (b.incorrectCount !== a.incorrectCount) {
                    return b.incorrectCount - a.incorrectCount;
                }
                // Secondary sort: by total attempts (descending, more attempts for same incorrect count is "worse")
                return b.total - a.total;
            })
            .slice(0, 5); // Get top 5

        if (worstProblems.length === 0 && totalAnswered > 0) {
            statsWorstProblemsListUl.innerHTML = '<li>すべて正解です！素晴らしい！</li>';
        } else if (totalAnswered === 0) {
             statsWorstProblemsListUl.innerHTML = '<li>解答履歴がありません。</li>';
        }
        else {
            worstProblems.forEach(p => {
                const li = document.createElement('li');
                const accuracy = p.total > 0 ? (((p.total - p.incorrectCount) / p.total) * 100).toFixed(0) : 0;
                li.textContent = `[${p.category}] ${p.questionText.substring(0,50)}... (不正解: ${p.incorrectCount}回, 正答率: ${accuracy}%)`;
                statsWorstProblemsListUl.appendChild(li);
            });
        }

    } catch (error) {
        console.error("Failed to calculate or display statistics:", error);
        alert("統計データの表示に失敗しました。");
        // Optionally clear stat fields or show error messages in them
        statsTotalAnsweredSpan.textContent = "エラー";
        statsTotalCorrectSpan.textContent = "エラー";
        statsOverallAccuracySpan.textContent = "エラー";
        statsCategoryTbody.innerHTML = '<tr><td colspan="4" style="color:red;">統計読込エラー</td></tr>';
        statsWorstProblemsListUl.innerHTML = '<li style="color:red;">統計読込エラー</li>';
    }
}

// Make initializer globally accessible
window.initializeStatsView = initializeStatsView;
