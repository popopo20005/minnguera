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
    console.log("Initializing Stats View...");
    
    // 既存の統計表示
    await calculateAndDisplayStatistics();
    
    // 問題集統計表示を追加
    await displayQuizSetStats();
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

// 問題集・科目統計表示機能の追加
async function displayQuizSetStats() {
    try {
        const quizSetStats = await getAllQuizSetStats();
        const statsContainer = document.getElementById('quiz-set-stats-container');
        if (!statsContainer) return;
        
        if (quizSetStats.length === 0) {
            statsContainer.innerHTML = '<p>問題集の統計データがありません。</p>';
            return;
        }
        
        let statsHtml = '<h3>問題集別統計</h3>';      quizSetStats.forEach(quizSet => {
            const overallStats = quizSet.stats.overall || {};
            const accuracy = overallStats.accuracy || 0;
            const lastPlayed = overallStats.lastPlayed ? new Date(overallStats.lastPlayed).toLocaleDateString() : '未プレイ';
            
            statsHtml += `
                <div class="quiz-set-stat-item">
                    <h4>${quizSet.name}</h4>
                    <div class="stat-summary">
                        <p>全体正答率: ${accuracy.toFixed(1)}%</p>
                        <p>総解答数: ${overallStats.totalAnswered || 0}</p>
                        <p>総正解数: ${overallStats.totalCorrect || 0}</p>
                        <p>最終プレイ: ${lastPlayed}</p>
                    </div>
                    ${displaySubjectStats(quizSet)}
                </div>
            `;
        });
        
        statsContainer.innerHTML = statsHtml;
    } catch (error) {
        console.error("Failed to display quiz set stats:", error);
    }
}

function displaySubjectStats(quizSet) {
    if (!quizSet.subjects || quizSet.subjects.length === 0) {
        return '<p><em>科目データがありません。</em></p>';
    }
    
    let subjectHtml = '<div class="subject-stats"><h5>統計</h5>';  quizSet.subjects.forEach(subject => {
        const subjectStats = quizSet.stats[subject] || {};
        const accuracy = subjectStats.accuracy || 0;
        
        subjectHtml += `
            <div class="subject-stat-item">
                <span class="subject-name">${subject}</span>
                <span class="subject-accuracy">正答率: ${accuracy.toFixed(1)}%</span>
                <span class="subject-count">(${subjectStats.totalAnswered || 0}問)</span>
            </div>
        `;
    });
    subjectHtml += '</div>';    return subjectHtml;
}

function updateStatsTexts() {
  // タイトル
  const statsTitle = document.querySelector('#stats-view h2');
  if (statsTitle) statsTitle.textContent = t('statsTitle');
  // サマリー
  const totalAnsweredLabel = document.querySelector('label[for="stats-total-answered"]') || document.querySelector('#stats-summary p:nth-child(1)');
  if (totalAnsweredLabel) totalAnsweredLabel.childNodes[0].textContent = t('totalAnswered');
  const totalCorrectLabel = document.querySelector('label[for="stats-total-correct"]') || document.querySelector('#stats-summary p:nth-child(2)');
  if (totalCorrectLabel) totalCorrectLabel.childNodes[0].textContent = t('totalCorrect');
  const overallAccuracyLabel = document.querySelector('label[for="stats-overall-accuracy"]') || document.querySelector('#stats-summary p:nth-child(3)');
  if (overallAccuracyLabel) overallAccuracyLabel.childNodes[0].textContent = t('overallAccuracy');
  // カテゴリー別
  const catStatsTitle = document.querySelector('#stats-view h3');
  if (catStatsTitle) catStatsTitle.textContent = t('categoryStats');
  // 表ヘッダー
  const ths = document.querySelectorAll('#stats-category-table th');
  if (ths.length >= 4) {
    ths[0].textContent = t('category');
    ths[1].textContent = t('answered');
    ths[2].textContent = t('correct');
    ths[3].textContent = t('accuracy');
  }
  // ワースト問題
  const worstProblemsTitle = document.querySelectorAll('#stats-view h3')[1];
  if (worstProblemsTitle) worstProblemsTitle.textContent = t('worstProblems');
  // データなし
  const noDataLi = document.querySelector('#stats-worst-problems-list li');
  if (noDataLi && noDataLi.textContent.includes('データがありません')) noDataLi.textContent = t('noData');
  // 戻るボタン
  const backBtn = document.getElementById('back-to-menu-from-stats-btn');
  if (backBtn) backBtn.textContent = t('backToMenu');
}
document.addEventListener('languageChanged', updateStatsTexts);
updateStatsTexts();

// Make initializer globally accessible
window.initializeStatsView = initializeStatsView;
