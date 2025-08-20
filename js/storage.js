 const DB_NAME = 'quizAppDB';
 const DB_VERSION = 2; // Increment DB version for schema change
 const STORES = {
     PROBLEMS: 'problems',
     CATEGORIES: 'categories',
     HISTORY: 'history',
     QUIZ_SETS: 'quizSets' // Added store for custom quiz sets
 };

let db;

/**
 * IndexedDBデータベースを開き、初期化する
 * @returns {Promise<IDBDatabase>} データベースインスタンス
 */
function openDB() {
    return new Promise((resolve, reject) => {
        if (db) {
            resolve(db);
            return;
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = (event) => {
            console.error("Database error:", event.target.error);
            reject("Database error: " + event.target.error);
        };

        request.onsuccess = (event) => {
            db = event.target.result;
            console.log("Database opened successfully");
            resolve(db);
        };

        // データベースのバージョンが古い場合や存在しない場合に実行
        request.onupgradeneeded = (event) => {
            console.log("Database upgrade needed");
            const tempDb = event.target.result;

            // カテゴリストア
            if (!tempDb.objectStoreNames.contains(STORES.CATEGORIES)) {
                const categoryStore = tempDb.createObjectStore(STORES.CATEGORIES, { keyPath: 'name' });
                console.log(`Object store ${STORES.CATEGORIES} created`);
            }

            // 問題ストア
            if (!tempDb.objectStoreNames.contains(STORES.PROBLEMS)) {
                const problemStore = tempDb.createObjectStore(STORES.PROBLEMS, { keyPath: 'id', autoIncrement: true });
                problemStore.createIndex('categoryIndex', 'category', { unique: false });
                console.log(`Object store ${STORES.PROBLEMS} created`);
            }

            // 履歴ストア
            if (!tempDb.objectStoreNames.contains(STORES.HISTORY)) {
                const historyStore = tempDb.createObjectStore(STORES.HISTORY, { keyPath: 'id', autoIncrement: true });
                historyStore.createIndex('problemIdIndex', 'problemId', { unique: false });
                historyStore.createIndex('isCorrectIndex', 'isCorrect', { unique: false });
                historyStore.createIndex('timestampIndex', 'timestamp', { unique: false });
                  historyStore.createIndex('categoryIndex', 'category', { unique: false }); // カテゴリでの絞り込み用
                 console.log(`Object store ${STORES.HISTORY} created`);
             }

             // 問題集ストア (New in v2)
             if (!tempDb.objectStoreNames.contains(STORES.QUIZ_SETS)) {
                 const quizSetStore = tempDb.createObjectStore(STORES.QUIZ_SETS, { keyPath: 'id', autoIncrement: true });
                 quizSetStore.createIndex('nameIndex', 'name', { unique: false }); // Index for searching by name (optional but good)
                 console.log(`Object store ${STORES.QUIZ_SETS} created`);
             }
         };
    });
}

/**
 * 指定されたストアのトランザクションを取得するヘルパー関数
 * @param {string} storeName ストア名
 * @param {IDBTransactionMode} mode トランザクションモード ('readonly' or 'readwrite')
 * @returns {Promise<IDBObjectStore>} オブジェクトストア
 */
async function getStore(storeName, mode = 'readonly') {
    const currentDb = await openDB();
    const transaction = currentDb.transaction(storeName, mode);
    return transaction.objectStore(storeName);
}

// --- カテゴリー操作 ---

async function addCategory(name) {
    if (!name || typeof name !== 'string' || name.trim() === '') {
        throw new Error("Invalid category name");
    }
    const store = await getStore(STORES.CATEGORIES, 'readwrite');
    return new Promise((resolve, reject) => {
        const request = store.add({ name: name.trim() });
        request.onsuccess = () => resolve();
        request.onerror = (event) => {
            // If it's a ConstraintError, it means the category already exists, which is fine.
            if (event.target.error && event.target.error.name === 'ConstraintError') {
                console.log(`[storage.js addCategory] Category "${name.trim()}" already exists. Proceeding.`);
                resolve(); // Resolve successfully as if it were added or already there.
            } else {
                console.error(`[storage.js addCategory] Failed to add category "${name.trim()}":`, event.target.error);
                reject("Failed to add category: " + (event.target.error ? event.target.error.name : 'Unknown error'));
            }
        };
    });
}

async function deleteCategory(name) {
     if (!name) throw new Error("Category name is required");
    const store = await getStore(STORES.CATEGORIES, 'readwrite');
     // TODO: Consider deleting associated problems or preventing deletion if problems exist.
     // For now, just delete the category entry. Problems might become orphaned.
    return new Promise((resolve, reject) => {
        const request = store.delete(name);
        request.onsuccess = () => resolve();
        request.onerror = (event) => reject("Failed to delete category: " + event.target.error);
    });
}


async function getAllCategories() {
    const store = await getStore(STORES.CATEGORIES);
    return new Promise((resolve, reject) => {
        const request = store.getAll();
        request.onsuccess = (event) => resolve(event.target.result.map(cat => cat.name));
        request.onerror = (event) => reject("Failed to get categories: " + event.target.error);
    });
}

// --- 問題操作 ---

async function addProblem(problem) {
    // Basic validation
    if (!problem || !problem.category || !problem.question || typeof problem.answer !== 'boolean' || !problem.explanation) {
        throw new Error("Invalid problem data");
    }
    const store = await getStore(STORES.PROBLEMS, 'readwrite');
    return new Promise((resolve, reject) => {
        // Remove id if present, let IndexedDB auto-increment handle it
        const { id, ...problemData } = problem;
        const request = store.add(problemData);
        request.onsuccess = (event) => resolve(event.target.result); // Resolve with the new ID
        request.onerror = (event) => reject("Failed to add problem: " + event.target.error);
    });
}

async function updateProblem(problem) {
     if (!problem || !problem.id || !problem.category || !problem.question || typeof problem.answer !== 'boolean' || !problem.explanation) {
        throw new Error("Invalid problem data for update");
    }
    const store = await getStore(STORES.PROBLEMS, 'readwrite');
    return new Promise((resolve, reject) => {
        const request = store.put(problem); // put handles both add and update
        request.onsuccess = () => resolve();
        request.onerror = (event) => reject("Failed to update problem: " + event.target.error);
    });
}

async function deleteProblem(id) {
    if (typeof id !== 'number' || id <= 0) {
         throw new Error("Invalid problem ID");
    }
    const store = await getStore(STORES.PROBLEMS, 'readwrite');
    return new Promise((resolve, reject) => {
        const request = store.delete(id);
        request.onsuccess = () => resolve();
        request.onerror = (event) => reject("Failed to delete problem: " + event.target.error);
        // Also consider deleting related history entries? Maybe not, history should persist.
    });
}

async function getAllProblems() {
    const store = await getStore(STORES.PROBLEMS);
    return new Promise((resolve, reject) => {
        const request = store.getAll();
        request.onsuccess = (event) => resolve(event.target.result);
        request.onerror = (event) => reject("Failed to get all problems: " + event.target.error);
    });
}

async function getProblemsByCategory(category) {
    if (!category) throw new Error("Category name is required");
    const store = await getStore(STORES.PROBLEMS);
    const index = store.index('categoryIndex');
    return new Promise((resolve, reject) => {
        const request = index.getAll(category);
        request.onsuccess = (event) => resolve(event.target.result);
        request.onerror = (event) => reject(`Failed to get problems for category ${category}: ` + event.target.error);
    });
}

async function getProblemById(id) {
     if (typeof id !== 'number' || id <= 0) {
         throw new Error("Invalid problem ID");
    }
    const store = await getStore(STORES.PROBLEMS);
    return new Promise((resolve, reject) => {
        const request = store.get(id);
        request.onsuccess = (event) => resolve(event.target.result); // result is undefined if not found
        request.onerror = (event) => reject("Failed to get problem by ID: " + event.target.error);
    });
}

// --- 履歴操作 ---

async function addHistory(historyEntry) {
    // Basic validation
    if (!historyEntry || typeof historyEntry.problemId !== 'number' || typeof historyEntry.isCorrect !== 'boolean' || !historyEntry.category) {
        throw new Error("Invalid history entry data");
    }
    const store = await getStore(STORES.HISTORY, 'readwrite');
    const entryWithTimestamp = { ...historyEntry, timestamp: new Date() };
    return new Promise((resolve, reject) => {
        const request = store.add(entryWithTimestamp);
        request.onsuccess = () => resolve();
        request.onerror = (event) => reject("Failed to add history entry: " + event.target.error);
    });
}

 async function getAllHistory() {
     const store = await getStore(STORES.HISTORY);
     // Removed duplicate store declaration line that was here
     const index = store.index('timestampIndex'); // Get history sorted by time (descending)
     const historyEntries = [];
    return new Promise((resolve, reject) => {
        // Use openCursor instead of getAll to avoid potential type issues with null query
        const request = index.openCursor(null, 'prev'); // 'prev' for descending order

        request.onsuccess = (event) => {
            const cursor = event.target.result;
            if (cursor) {
                historyEntries.push(cursor.value); // Add the entry to our array
                cursor.continue(); // Move to the next item
            } else {
                // No more entries
                resolve(historyEntries); // Resolve with the collected array
            }
        };
        request.onerror = (event) => {
            reject("Failed to get all history using cursor: " + event.target.error);
        };
    });
 }

 /* // Function no longer needed, filtering will happen in quiz.js using getAllHistory
 async function getIncorrectHistoryProblemIds() {
     const store = await getStore(STORES.HISTORY);
     const index = store.index('isCorrectIndex');
     const incorrectProblemIds = new Set(); // Use a Set to automatically handle uniqueness
    return new Promise((resolve, reject) => {
        // Open cursor for the entire index and filter manually
         // Open cursor for the entire index and filter manually
         console.log("[storage.js getIncorrect] Opening cursor on isCorrectIndex...");
         const request = index.openCursor();

         request.onsuccess = (event) => {
             const cursor = event.target.result;
             if (cursor) {
                 // console.log("[storage.js getIncorrect] Cursor points to:", cursor.value); // Log every value cursor points to
                 // Check if the current entry is incorrect
                 const isIncorrect = cursor.value.isCorrect === false;
                 // console.log(`[storage.js getIncorrect] Checking entry ID ${cursor.value.problemId}: isCorrect === false ? ${isIncorrect}`);
                 if (isIncorrect) {
                     incorrectProblemIds.add(cursor.value.problemId); // Add problemId to the Set
                     console.log(`[storage.js getIncorrect] Found incorrect entry, added ID: ${cursor.value.problemId}`); // Log when adding
                 }
                 cursor.continue(); // Move to the next entry regardless
            } else {
                // No more incorrect entries
                resolve(Array.from(incorrectProblemIds)); // Convert Set back to array and resolve
            }
        };
         // Removed duplicate resolve(problemIds) line that was here
         request.onerror = (event) => reject("Failed to get incorrect history: " + event.target.error);
     });
 }
 */

 async function clearHistory() {
    const store = await getStore(STORES.HISTORY, 'readwrite');
    return new Promise((resolve, reject) => {
        const request = store.clear();
        request.onsuccess = () => resolve();
        request.onerror = (event) => reject("Failed to clear history: " + event.target.error);
    });
}

// 初期化処理
openDB().catch(error => console.error("Failed to initialize database:", error));

// Export functions if using modules (optional for simple script includes)
 // --- 問題集 (Quiz Set) 操作 ---

 /**
  * 新しい問題集を追加または既存の問題集を更新する
  * @param {object} quizSet - 問題集オブジェクト { name: string, problemIds: number[], subjects?: string[], subjectMap?: object }
  * @returns {Promise<number>} 追加された問題集のID (更新の場合はundefined)
  */
 async function saveQuizSet(quizSet) {
     if (!quizSet || !quizSet.name || !Array.isArray(quizSet.problemIds)) {
         throw new Error("Invalid quiz set data. Requires name and problemIds array.");
     }

     // 科目インデックスの初期化（既存データの互換性のため）
     if (!quizSet.subjects) {
         quizSet.subjects = [];
     }
     if (!quizSet.subjectMap) {
         quizSet.subjectMap = {};
     }

     const store = await getStore(STORES.QUIZ_SETS, 'readwrite');
     return new Promise((resolve, reject) => {
         const request = store.put(quizSet); // put handles both add (if no id) and update (if id exists)
         request.onsuccess = (event) => resolve(event.target.result); // Returns the key (id) on success
         request.onerror = (event) => reject("Failed to save quiz set: " + event.target.error);
     });
 }

 /**
  * 全ての問題集を取得する
  * @returns {Promise<object[]>} 問題集オブジェクトの配列
  */
 async function getAllQuizSets() {
     const store = await getStore(STORES.QUIZ_SETS);
     return new Promise((resolve, reject) => {
         const request = store.getAll();
         request.onsuccess = (event) => resolve(event.target.result);
         request.onerror = (event) => reject("Failed to get all quiz sets: " + event.target.error);
     });
 }

 /**
  * IDを指定して問題集を取得する
  * @param {number} id - 問題集のID
  * @returns {Promise<object|undefined>} 問題集オブジェクト、見つからなければundefined
  */
 async function getQuizSetById(id) {
     if (typeof id !== 'number' || id <= 0) {
         throw new Error("Invalid quiz set ID");
     }
     const store = await getStore(STORES.QUIZ_SETS);
     return new Promise((resolve, reject) => {
         const request = store.get(id);
         request.onsuccess = (event) => resolve(event.target.result);
         request.onerror = (event) => reject("Failed to get quiz set by ID: " + event.target.error);
     });
 }

 /**
  * IDを指定して問題集を削除する
  * @param {number} id - 問題集のID
  * @returns {Promise<void>}
  */
 async function deleteQuizSet(id) {
     if (typeof id !== 'number' || id <= 0) {
         throw new Error("Invalid quiz set ID");
     }
     const store = await getStore(STORES.QUIZ_SETS, 'readwrite');
     return new Promise((resolve, reject) => {
         const request = store.delete(id);
         request.onsuccess = () => resolve();
         request.onerror = (event) => reject("Failed to delete quiz set: " + event.target.error);
     });
 }

 // --- 問題集・科目統計操作 ---

 /**
  * 問題集ごとの統計データを保存する
  * @param {object} statsData - 統計データ { quizSetId: number, subject?: string, totalAnswered: number, totalCorrect: number, lastPlayed: Date }
  * @returns {Promise<void>}
  */
 async function saveQuizSetStats(statsData) {
     console.log('[storage.js saveQuizSetStats] 開始:', statsData);
     if (!statsData || !statsData.quizSetId || typeof statsData.totalAnswered !== 'number' || typeof statsData.totalCorrect !== 'number') {
         console.error('[storage.js saveQuizSetStats] 無効なデータ:', statsData);
         throw new Error("Invalid quiz set stats data");
     }

     const store = await getStore(STORES.QUIZ_SETS, 'readwrite');
     return new Promise((resolve, reject) => {
         // 既存の問題集データを取得
         const request = store.get(statsData.quizSetId);
         request.onsuccess = (event) => {
             const quizSet = event.target.result;
             console.log('[storage.js saveQuizSetStats] 取得した問題集:', quizSet);
             if (!quizSet) {
                 console.error('[storage.js saveQuizSetStats] 問題集が見つかりません:', statsData.quizSetId);
                 reject("Quiz set not found");
                 return;
             }

             // 統計データを追加・更新
             if (!quizSet.stats) {
                 quizSet.stats = {};
             }

             const key = statsData.subject || 'overall';
             quizSet.stats[key] = {
                 totalAnswered: statsData.totalAnswered,
                 totalCorrect: statsData.totalCorrect,
                 lastPlayed: new Date(),
                 accuracy: statsData.totalAnswered > 0 ? (statsData.totalCorrect / statsData.totalAnswered * 100) : 0
             };
             console.log('[storage.js saveQuizSetStats] 更新後の統計:', quizSet.stats);

             // 更新された問題集を保存
             const updateRequest = store.put(quizSet);
             updateRequest.onsuccess = () => {
                 console.log('[storage.js saveQuizSetStats] 統計保存完了');
                 resolve();
             };
             updateRequest.onerror = (event) => {
                 console.error('[storage.js saveQuizSetStats] 保存エラー:', event.target.error);
                 reject("Failed to update quiz set stats: " + event.target.error);
             };
         };
         request.onerror = (event) => {
             console.error('[storage.js saveQuizSetStats] 問題集取得エラー:', event.target.error);
             reject("Failed to get quiz set: " + event.target.error);
         };
     });
 }

 /**
  * 問題集の統計データを取得する
  * @param {number} quizSetId - 問題集ID
  * @returns {Promise<object>} 統計データ
  */
 async function getQuizSetStats(quizSetId) {
     if (typeof quizSetId !== 'number' || quizSetId <= 0) {
         throw new Error("Invalid quiz set ID");
     }

     const store = await getStore(STORES.QUIZ_SETS);
     return new Promise((resolve, reject) => {
         const request = store.get(quizSetId);
         request.onsuccess = (event) => {
             const quizSet = event.target.result;
             if (!quizSet) {
                 resolve(null);
                 return;
             }
             resolve(quizSet.stats || {});
         };
         request.onerror = (event) => reject("Failed to get quiz set stats: " + event.target.error);
     });
 }

 /**
  * 全問題集の統計データを取得する
  * @returns {Promise<object[]>} 問題集と統計データの配列
  */
 async function getAllQuizSetStats() {
     const store = await getStore(STORES.QUIZ_SETS);
     return new Promise((resolve, reject) => {
         const request = store.getAll();
         request.onsuccess = (event) => {
             const quizSets = event.target.result;
             const statsData = quizSets.map(quizSet => ({
                 id: quizSet.id,
                 name: quizSet.name,
                 subjects: quizSet.subjects || [],
                 stats: quizSet.stats || {}
             }));
             resolve(statsData);
         };
         request.onerror = (event) => reject("Failed to get all quiz set stats: " + event.target.error);
     });
 }


 // Export functions if using modules (optional for simple script includes)
 // export { openDB, addCategory, deleteCategory, getAllCategories, addProblem, updateProblem, deleteProblem, getAllProblems, getProblemsByCategory, getProblemById, addHistory, getAllHistory, /* getIncorrectHistoryProblemIds, */ clearHistory, saveQuizSet, getAllQuizSets, getQuizSetById, deleteQuizSet };

// Make functions globally accessible
window.openDB = openDB;
window.addCategory = addCategory;
window.deleteCategory = deleteCategory;
window.getAllCategories = getAllCategories;
window.addProblem = addProblem;
window.updateProblem = updateProblem;
window.deleteProblem = deleteProblem;
window.getAllProblems = getAllProblems;
window.getProblemsByCategory = getProblemsByCategory;
window.getProblemById = getProblemById;
window.addHistory = addHistory;
window.getAllHistory = getAllHistory;
window.clearHistory = clearHistory;
window.saveQuizSet = saveQuizSet;
window.getAllQuizSets = getAllQuizSets;
window.getQuizSetById = getQuizSetById;
window.deleteQuizSet = deleteQuizSet;
window.saveQuizSetStats = saveQuizSetStats;
window.getQuizSetStats = getQuizSetStats;
window.getAllQuizSetStats = getAllQuizSetStats;
