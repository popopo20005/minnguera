document.addEventListener('DOMContentLoaded', () => {
    console.log("DOM fully loaded and parsed");

    // --- DOM Element References ---
    const views = {
         menu: document.getElementById('menu-view'),
         quiz: document.getElementById('quiz-view'),
         editor: document.getElementById('editor-view'),
         history: document.getElementById('history-view'),
         quizSet: document.getElementById('quiz-set-view'), // Added Quiz Set Management view
         quizSetEditor: document.getElementById('quiz-set-editor-view') // Added Quiz Set Editor view
     };

     const menuButtons = {
         startQuiz: document.getElementById('start-quiz-btn'),
         editProblems: document.getElementById('edit-problems-btn'),
         manageQuizSets: document.getElementById('manage-quiz-sets-btn'), // Added Manage Quiz Sets button
         viewHistory: document.getElementById('view-history-btn')
     };

     const backToMenuButtons = {
         fromQuiz: document.getElementById('back-to-menu-from-quiz-btn'), // This is actually on the quiz END screen
         fromEditor: document.getElementById('back-to-menu-from-editor-btn'),
         fromHistory: document.getElementById('back-to-menu-from-history-btn'),
         fromCatSelect: document.getElementById('back-to-menu-from-cat-select-btn'),
         fromQuizSet: document.getElementById('back-to-menu-from-quiz-set-btn') // Added Back button from Quiz Set Management
    };

    // --- View Switching Logic ---
    function showView(viewId) {
        console.log(`Switching to view: ${viewId}`);
        Object.values(views).forEach(view => {
            if (view) { // Check if element exists
                 view.classList.remove('active');
            } else {
                console.warn(`View element not found for ID used in Object.values`);
            }
        });
        const targetView = views[viewId];
        if (targetView) {
            targetView.classList.add('active');
        } else {
            console.error(`Target view element not found for ID: ${viewId}`);
        }
    }
    // Make showView globally accessible for other scripts (like quiz.js)
    window.showView = showView;

    // --- Event Listeners ---

    // Main Menu Button Listeners
    if (menuButtons.startQuiz) {
        menuButtons.startQuiz.addEventListener('click', () => {
            showView('quiz');
            // Potentially load categories into quiz view select here
            loadCategoriesForQuizSelection(); // Call function defined in quiz.js (or here if preferred)
        });
    } else { console.error("Start Quiz button not found"); }

    if (menuButtons.editProblems) {
        menuButtons.editProblems.addEventListener('click', () => {
            showView('editor');
            // Potentially load categories and problems into editor view here
            initializeEditorView(); // Call function defined in editor.js
        });
    } else { console.error("Edit Problems button not found"); }

    if (menuButtons.viewHistory) {
        menuButtons.viewHistory.addEventListener('click', () => {
            showView('history');
            // Potentially load history data here
            initializeHistoryView(); // Call function defined in history.js
         });
     } else { console.error("View History button not found"); }

     if (menuButtons.manageQuizSets) { // Added listener for Manage Quiz Sets button
         menuButtons.manageQuizSets.addEventListener('click', () => {
             showView('quizSet');
             initializeQuizSetView(); // Call function defined in quizSetManager.js
         });
     } else { console.error("Manage Quiz Sets button not found"); }


     // Back to Menu Button Listeners (including the new one)
     Object.values(backToMenuButtons).forEach(button => {
         if (button) {
             button.addEventListener('click', () => showView('menu'));
        } else {
             console.warn("A 'back to menu' button was not found.");
        }
    });


    // --- Initialization ---
    console.log("Initializing application...");
    showView('menu'); // Show main menu by default

    // Ensure DB is ready before potentially loading data into views
    openDB().then(() => {
        console.log("Database is ready.");
        // We might pre-load some data or check status here if needed
    }).catch(error => {
        console.error("Failed to open database on initial load:", error);
        alert("データベースの初期化に失敗しました。アプリが正しく動作しない可能性があります。");
    });

    // Placeholder functions (to be defined in respective JS files)
    // These ensure main.js doesn't break if other files aren't loaded yet
    // In a real app, you might use modules or ensure script load order.
      window.loadCategoriesForQuizSelection = window.loadCategoriesForQuizSelection || function() { console.log("loadCategoriesForQuizSelection called (placeholder)"); };
      window.initializeEditorView = window.initializeEditorView || function() { console.log("initializeEditorView called (placeholder)"); };
      window.initializeHistoryView = window.initializeHistoryView || function() { console.log("initializeHistoryView called (placeholder)"); };
      window.initializeQuizSetView = window.initializeQuizSetView || function() { console.log("initializeQuizSetView called (placeholder)"); }; // Added placeholder
      window.initializeQuizSetEditorView = window.initializeQuizSetEditorView || function(quizSetId = null) { console.log(`initializeQuizSetEditorView called (placeholder) with ID: ${quizSetId}`); }; // Added placeholder

      // --- Additional Event Listeners for Quiz Set Management ---
      const createNewQuizSetBtn = document.getElementById('create-new-quiz-set-btn');
      const cancelQuizSetEditBtn = document.getElementById('cancel-quiz-set-edit-btn');

      if (createNewQuizSetBtn) {
          createNewQuizSetBtn.addEventListener('click', () => {
              showView('quizSetEditor');
              initializeQuizSetEditorView(); // Call editor initializer for a new set
          });
      } else { console.error("Create New Quiz Set button not found"); }

      if (cancelQuizSetEditBtn) {
          cancelQuizSetEditBtn.addEventListener('click', () => {
              showView('quizSet'); // Go back to the list view
              // Optionally re-initialize list view if needed after cancel
              // initializeQuizSetView();
          });
      } else { console.error("Cancel Quiz Set Edit button not found"); }

  });
