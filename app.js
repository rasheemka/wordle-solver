// Application state and UI logic
let solver;
let currentGuessNumber = 1;

// Initialize when page loads
document.addEventListener('DOMContentLoaded', async () => {
    solver = new WordleSolver();
    solver.initialize(
        WORD_LISTS.allWords,
        WORD_LISTS.validWords,
        WORD_LISTS.answersToDate
    );
    
    // Set today's date in the date picker
    setTodayDate();
    
    // Auto-fetch today's answer in the background (hidden) with retry
    const statusElement = document.getElementById('answerStatus');
    
    async function fetchWithRetry(maxRetries = 3, delayMs = 1000) {
        for (let i = 0; i < maxRetries; i++) {
            try {
                console.log(`Attempting to fetch answer (attempt ${i + 1}/${maxRetries})...`);
                const answer = await solver.fetchTodayAnswer();
                console.log('Successfully fetched answer on load:', answer);
                console.log('solver.todayAnswer is now:', solver.todayAnswer);
                statusElement.textContent = '✓ Ready to solve today\'s Wordle!';
                statusElement.className = 'answer-status loaded';
                
                // Hide after 2 seconds
                setTimeout(() => {
                    statusElement.style.display = 'none';
                }, 2000);
                return; // Success, exit
            } catch (err) {
                console.error(`Fetch attempt ${i + 1} failed:`, err);
                
                if (i < maxRetries - 1) {
                    // Wait before retrying
                    statusElement.textContent = `⏳ Loading answer (attempt ${i + 2}/${maxRetries})...`;
                    statusElement.className = 'answer-status';
                    await new Promise(resolve => setTimeout(resolve, delayMs));
                } else {
                    // Final failure
                    console.error('Could not auto-fetch today\'s answer after retries:', err);
                    statusElement.textContent = '⚠️ Answer not loaded - click "Today" to retry';
                    statusElement.className = 'answer-status error';
                }
            }
        }
    }
    
    fetchWithRetry();
    
    updateUI();
    setupEventListeners();
});

function setTodayDate() {
    // Set date picker to today's date in Eastern Time
    const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    });
    
    const parts = formatter.formatToParts(new Date());
    const year = parts.find(p => p.type === 'year').value;
    const month = parts.find(p => p.type === 'month').value;
    const day = parts.find(p => p.type === 'day').value;
    const dateStr = `${year}-${month}-${day}`;
    
    document.getElementById('wordleDate').value = dateStr;
    document.getElementById('wordleDate').max = dateStr; // Can't pick future dates
}

function setupEventListeners() {
    // Settings
    document.getElementById('hardMode').addEventListener('change', (e) => {
        solver.hardMode = e.target.checked;
    });

    document.getElementById('advancedMode').addEventListener('change', (e) => {
        solver.advancedMode = e.target.checked;
    });

    document.getElementById('fullGuessPool').addEventListener('change', (e) => {
        solver.useFullGuessPool = e.target.checked;
    });

    document.getElementById('fullWordList').addEventListener('change', (e) => {
        solver.useFullWordList = e.target.checked;
        resetGameWithoutConfirm();
        updateUI();
    });

    document.getElementById('removeUsedAnswers').addEventListener('change', (e) => {
        solver.removeUsedAnswers = e.target.checked;
        resetGameWithoutConfirm();
        updateUI();
    });
    
    // Date selector
    document.getElementById('loadDateBtn').addEventListener('click', loadDateAnswer);
    document.getElementById('todayBtn').addEventListener('click', loadTodayAnswer);

    // Letter button clicks to cycle through states
    document.querySelectorAll('.letter-btn').forEach(btn => {
        btn.addEventListener('click', () => cycleLetterState(btn));
    });

    // Guess input - auto-uppercase
    document.querySelectorAll('.guess-input').forEach(input => {
        input.addEventListener('input', (e) => {
            e.target.value = e.target.value.toUpperCase();
            updateLetterButtons(e.target);
        });
    });
}

function cycleLetterState(btn) {
    const states = ['gray', 'yellow', 'green'];
    const currentState = btn.dataset.state;
    const currentIndex = states.indexOf(currentState);
    const nextState = states[(currentIndex + 1) % states.length];
    
    btn.dataset.state = nextState;
    btn.className = `letter-btn ${nextState}`;
    
    // Update button text based on guess input
    const row = btn.closest('.guess-row');
    const input = row.querySelector('.guess-input');
    updateLetterButtons(input);
}

function updateLetterButtons(input) {
    const row = input.closest('.guess-row');
    const buttons = row.querySelectorAll('.letter-btn');
    const word = input.value.toUpperCase();
    
    buttons.forEach((btn, i) => {
        btn.textContent = word[i] || '_';
    });
}

function addGuess() {
    const row = document.querySelector(`.guess-row[data-guess="${currentGuessNumber}"]`);
    const input = row.querySelector('.guess-input');
    const word = input.value.toUpperCase();
    
    if (word.length !== 5) {
        alert('Please enter a 5-letter word');
        return;
    }

    // Get score from buttons
    const buttons = row.querySelectorAll('.letter-btn');
    const score = Array.from(buttons).map(btn => btn.dataset.state);

    // Validate guess
    const prevGuess = solver.guesses.length > 0 ? solver.guesses[solver.guesses.length - 1] : null;
    const validation = solver.validateGuess(
        word, 
        prevGuess ? prevGuess.word : null,
        prevGuess ? prevGuess.score : null
    );

    if (!validation.valid) {
        alert(validation.error);
        return;
    }

    // Add guess to solver
    solver.addGuess(word, score);
    
    // Disable this row
    input.disabled = true;
    buttons.forEach(btn => btn.disabled = true);
    row.querySelector('.add-guess-btn').disabled = true;
    
    // Check if solved
    if (score.every(s => s === 'green')) {
        showSuccess();
        return;
    }

    // Add new guess row if not at limit
    if (currentGuessNumber < 6) {
        currentGuessNumber++;
        addGuessRow();
    }
    
    updateUI();
}

function addGuessRow() {
    const container = document.getElementById('guessesContainer');
    const newRow = document.createElement('div');
    newRow.className = 'guess-row';
    newRow.dataset.guess = currentGuessNumber;
    newRow.innerHTML = `
        <input type="text" class="guess-input" maxlength="5" placeholder="Guess ${currentGuessNumber}">
        <div class="score-inputs">
            <button class="letter-btn" data-pos="0" data-state="gray">_</button>
            <button class="letter-btn" data-pos="1" data-state="gray">_</button>
            <button class="letter-btn" data-pos="2" data-state="gray">_</button>
            <button class="letter-btn" data-pos="3" data-state="gray">_</button>
            <button class="letter-btn" data-pos="4" data-state="gray">_</button>
        </div>
        <button class="add-guess-btn" onclick="autoScoreAndSubmit(${currentGuessNumber})">✓</button>
    `;
    
    container.appendChild(newRow);
    
    // Add event listeners to new elements
    newRow.querySelectorAll('.letter-btn').forEach(btn => {
        btn.addEventListener('click', () => cycleLetterState(btn));
    });
    
    newRow.querySelector('.guess-input').addEventListener('input', (e) => {
        e.target.value = e.target.value.toUpperCase();
        updateLetterButtons(e.target);
    });
    
    // Focus the new input
    newRow.querySelector('.guess-input').focus();
}

function updateUI() {
    const remaining = solver.getRemainingWords();
    
    // Update stats
    document.getElementById('remainingCount').textContent = remaining.length;
    
    // Update recommendation (keep it blank by default)
    const recElement = document.getElementById('recommendedWord');
    if (remaining.length === 0) {
        recElement.textContent = 'No words remaining!';
        recElement.style.background = '#dc3545';
    }
    
    // Update word list
    updateWordList(remaining);
}

async function calculateRecommendation() {
    const remaining = solver.getRemainingWords();
    const recElement = document.getElementById('recommendedWord');
    const topGuessesElement = document.getElementById('topGuesses');
    const progressContainer = document.getElementById('progressContainer');
    const progressBar = document.getElementById('progressBar');
    const progressText = document.getElementById('progressText');
    
    if (remaining.length === 0) {
        alert('No words remaining to analyze!');
        return;
    }
    
    // Show calculating message
    recElement.textContent = '🔄 Calculating...';
    recElement.style.background = 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)';
    topGuessesElement.innerHTML = '';
    
    // Show progress bar for advanced mode
    if (solver.advancedMode) {
        progressContainer.style.display = 'block';
        progressBar.style.width = '0%';
        progressText.textContent = 'Starting recursive analysis...';
    }
    
    // Progress callback for advanced algorithm
    const progressCallback = async (current, total, message) => {
        const percent = Math.round((current / total) * 100);
        progressBar.style.width = percent + '%';
        progressText.textContent = message || `Progress: ${current}/${total} (${percent}%)`;
        
        // Allow UI to update
        await new Promise(resolve => setTimeout(resolve, 0));
    };
    
    // Use setTimeout to allow UI to update before calculation
    setTimeout(async () => {
        try {
            const result = await solver.calculateBestGuess(progressCallback);
            
            // Hide progress bar
            progressContainer.style.display = 'none';
            
            if (result && result.topGuess) {
                let displayText = result.topGuess + ' ⭐';
                
                // Add stats if available
                if (result.stats) {
                    if (result.stats.precomputed) {
                        displayText += ' (pre-computed optimal)';
                    } else if (result.stats.maxDepth) {
                        displayText += ` (max depth: ${result.stats.maxDepth})`;
                    }
                }
                
                recElement.textContent = displayText;
                recElement.style.background = 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)';
                
                // Show additional top guesses if there are multiple
                if (result.topGuesses && result.topGuesses.length > 1) {
                    topGuessesElement.innerHTML = '<div style="font-size: 0.85em; color: #666; margin-bottom: 5px; width: 100%; text-align: center;">Other top candidates:</div>';
                    result.topGuesses.slice(1).forEach(word => {
                        const item = document.createElement('div');
                        item.className = 'top-guess-item';
                        item.textContent = word;
                        item.onclick = () => useSpecificGuess(word);
                        item.title = 'Click to use this guess';
                        topGuessesElement.appendChild(item);
                    });
                }
            } else {
                recElement.textContent = 'Could not calculate recommendation';
                recElement.style.background = '#6c757d';
            }
        } catch (error) {
            console.error('Error calculating recommendation:', error);
            progressContainer.style.display = 'none';
            recElement.textContent = 'Error calculating recommendation';
            recElement.style.background = '#6c757d';
        }
    }, 50);
}

function useRecommendation() {
    const recElement = document.getElementById('recommendedWord');
    const recommendedText = recElement.textContent.trim();
    
    // Check if there's a recommendation
    if (!recommendedText || recommendedText === 'No words remaining!' || recommendedText === '🔄 Calculating...') {
        alert('Please calculate a recommendation first using the "Calculate Best Guess" button!');
        return;
    }
    
    // Extract just the word - remove ⭐ and anything in parentheses
    let word = recommendedText.split(' ⭐')[0].trim();
    word = word.replace(/\s*\(.*?\)\s*$/g, '').trim();
    
    useSpecificGuess(word);
}

function useSpecificGuess(word) {
    if (word.length !== 5) {
        alert('Invalid recommendation. Please calculate again.');
        return;
    }
    
    // Get current guess row
    const row = document.querySelector(`.guess-row[data-guess="${currentGuessNumber}"]`);
    if (!row) {
        alert('No active guess row available!');
        return;
    }
    
    const input = row.querySelector('.guess-input');
    if (input.disabled) {
        alert('Current guess row is already completed!');
        return;
    }
    
    // Fill in the word
    input.value = word;
    
    // Update the letter buttons
    updateLetterButtons(input);
    
    // Focus the input so user can see it and proceed with scoring
    input.focus();
}

function updateWordList(words) {
    const listElement = document.getElementById('wordList');
    const countElement = document.getElementById('wordListCount');
    
    countElement.textContent = words.length > 0 ? `(${words.length})` : '';
    
    if (words.length === 0) {
        listElement.innerHTML = '<p style="text-align: center; padding: 20px; color: #999;">No words available</p>';
        return;
    }
    
    // Limit display to first 100 words for performance
    const displayWords = words.slice(0, 100);
    listElement.innerHTML = displayWords
        .map(word => `<div class="word-item">${word}</div>`)
        .join('');
    
    if (words.length > 100) {
        listElement.innerHTML += `<div class="word-item" style="grid-column: 1/-1; background: #f0f0f0;">...and ${words.length - 100} more</div>`;
    }
}

function showSuccess() {
    const recElement = document.getElementById('recommendedWord');
    recElement.textContent = '🎉 Solved!';
    recElement.style.background = 'linear-gradient(135deg, #6aaa64 0%, #5a9954 100%)';
}

function resetGame() {
    if (!confirm('Reset the game? This will clear all your guesses.')) {
        return;
    }
    resetGameWithoutConfirm();
}

function resetGameWithoutConfirm() {
    // Reset solver
    solver.reset();
    currentGuessNumber = 1;
    
    // Clear guess rows
    const container = document.getElementById('guessesContainer');
    container.innerHTML = `
        <div class="guess-row" data-guess="1">
            <input type="text" class="guess-input" maxlength="5" placeholder="Guess 1">
            <div class="score-inputs">
                <button class="letter-btn" data-pos="0" data-state="gray">_</button>
                <button class="letter-btn" data-pos="1" data-state="gray">_</button>
                <button class="letter-btn" data-pos="2" data-state="gray">_</button>
                <button class="letter-btn" data-pos="3" data-state="gray">_</button>
                <button class="letter-btn" data-pos="4" data-state="gray">_</button>
            </div>
            <button class="add-guess-btn" onclick="autoScoreAndSubmit(1)">✓</button>
        </div>
    `;
    
    // Re-setup event listeners
    setupEventListeners();
    
    // Update UI
    updateUI();
    
    // Focus first input
    document.querySelector('.guess-input').focus();
}

function autoScoreAndSubmit(guessNumber) {
    const row = document.querySelector(`.guess-row[data-guess="${guessNumber}"]`);
    if (!row) {
        alert('Invalid guess row!');
        return;
    }
    
    const input = row.querySelector('.guess-input');
    const word = input.value.toUpperCase();
    
    if (word.length !== 5) {
        alert('Please enter a 5-letter word first!');
        return;
    }
    
    // Validate guess BEFORE auto-scoring
    const prevGuess = solver.guesses.length > 0 ? solver.guesses[solver.guesses.length - 1] : null;
    const validation = solver.validateGuess(
        word, 
        prevGuess ? prevGuess.word : null,
        prevGuess ? prevGuess.score : null
    );

    if (!validation.valid) {
        alert(validation.error);
        return;
    }
    
    // Auto-score if answer is available
    if (solver.todayAnswer) {
        console.log('Auto-scoring:', word, 'against', solver.todayAnswer);
        const score = solver.scoreGuessAgainstAnswer(word, solver.todayAnswer);
        console.log('Score result:', score);
        
        if (score) {
            // Update the letter buttons with the score
            const buttons = row.querySelectorAll('.letter-btn');
            buttons.forEach((btn, i) => {
                btn.dataset.state = score[i];
                btn.className = `letter-btn ${score[i]}`;
            });
        }
    } else {
        console.warn('No answer loaded, cannot auto-score');
    }
    
    // Now submit the guess (use the current button states)
    const buttons = row.querySelectorAll('.letter-btn');
    const score = Array.from(buttons).map(btn => btn.dataset.state);

    // Add guess to solver
    solver.addGuess(word, score);
    
    // Disable this row
    input.disabled = true;
    buttons.forEach(btn => btn.disabled = true);
    row.querySelector('.add-guess-btn').disabled = true;
    
    // Check if solved
    if (score.every(s => s === 'green')) {
        showSuccess();
        return;
    }

    // Add new guess row if not at limit
    if (currentGuessNumber < 6) {
        currentGuessNumber++;
        addGuessRow();
    }
    
    updateUI();
}

function autoScore(guessNumber) {
    if (!solver.todayAnswer) {
        alert('Could not auto-score: Today\'s answer is not available. Check your internet connection.');
        return;
    }
    
    const row = document.querySelector(`.guess-row[data-guess="${guessNumber}"]`);
    if (!row) {
        alert('Invalid guess row!');
        return;
    }
    
    const input = row.querySelector('.guess-input');
    const word = input.value.toUpperCase();
    
    if (word.length !== 5) {
        alert('Please enter a 5-letter word first!');
        return;
    }
    
    // Calculate the score
    const score = solver.scoreGuessAgainstAnswer(word, solver.todayAnswer);
    
    if (!score) {
        alert('Error calculating score!');
        return;
    }
    
    // Update the letter buttons
    const buttons = row.querySelectorAll('.letter-btn');
    buttons.forEach((btn, i) => {
        btn.dataset.state = score[i];
        btn.className = `letter-btn ${score[i]}`;
    });
    
    // Show feedback
    if (score.every(s => s === 'green')) {
        setTimeout(() => {
            alert('🎉 Correct! You got today\'s Wordle!');
        }, 100);
    }
}

async function loadDateAnswer() {
    const dateInput = document.getElementById('wordleDate');
    const dateStr = dateInput.value;
    
    if (!dateStr) {
        alert('Please select a date first!');
        return;
    }
    
    const statusElement = document.getElementById('answerStatus');
    statusElement.style.display = 'block';
    statusElement.textContent = `🔄 Loading answer for ${dateStr}...`;
    statusElement.className = 'answer-status';
    
    // Retry logic for date loading
    for (let i = 0; i < 3; i++) {
        try {
            console.log(`Loading answer for ${dateStr} (attempt ${i + 1}/3)...`);
            const answer = await solver.fetchAnswerForDate(dateStr);
            console.log(`Loaded answer for ${dateStr}:`, answer);
            statusElement.textContent = `✓ Loaded Wordle for ${dateStr}`;
            statusElement.className = 'answer-status loaded';
            
            // Reset game with new answer
            resetGameWithoutConfirm();
            
            setTimeout(() => {
                statusElement.style.display = 'none';
            }, 2000);
            return; // Success
        } catch (err) {
            console.error(`Attempt ${i + 1} failed:`, err);
            
            if (i < 2) {
                statusElement.textContent = `⏳ Retrying ${dateStr} (attempt ${i + 2}/3)...`;
                await new Promise(resolve => setTimeout(resolve, 1000));
            } else {
                statusElement.textContent = `⚠️ Could not load answer for ${dateStr}`;
                statusElement.className = 'answer-status error';
            }
        }
    }
}

async function loadTodayAnswer() {
    setTodayDate();
    
    const statusElement = document.getElementById('answerStatus');
    statusElement.style.display = 'block';
    statusElement.textContent = '🔄 Loading today\'s answer...';
    statusElement.className = 'answer-status';
    
    // Retry logic
    for (let i = 0; i < 3; i++) {
        try {
            console.log(`Loading today's answer (attempt ${i + 1}/3)...`);
            const answer = await solver.fetchTodayAnswer();
            console.log('Successfully loaded today\'s answer:', answer);
            statusElement.textContent = '✓ Ready to solve today\'s Wordle!';
            statusElement.className = 'answer-status loaded';
            
            resetGameWithoutConfirm();
            
            setTimeout(() => {
                statusElement.style.display = 'none';
            }, 2000);
            return; // Success
        } catch (err) {
            console.error(`Attempt ${i + 1} failed:`, err);
            
            if (i < 2) {
                statusElement.textContent = `⏳ Retrying (attempt ${i + 2}/3)...`;
                await new Promise(resolve => setTimeout(resolve, 1000));
            } else {
                statusElement.textContent = '⚠️ Could not load today\'s answer';
                statusElement.className = 'answer-status error';
            }
        }
    }
}

// Benchmark Mode
let benchmarkState = {
    running: false,
    results: [],
    currentIndex: 0,
    totalPuzzles: 0
};

function initializeBenchmarkDates() {
    const today = new Date();
    const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    });
    const parts = formatter.formatToParts(today);
    const todayStr = `${parts.find(p => p.type === 'year').value}-${parts.find(p => p.type === 'month').value}-${parts.find(p => p.type === 'day').value}`;
    
    // Set end date to today
    document.getElementById('benchmarkEndDate').value = todayStr;
    document.getElementById('benchmarkEndDate').max = todayStr;
    
    // Set start date to 30 days ago by default
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const startParts = formatter.formatToParts(thirtyDaysAgo);
    const startStr = `${startParts.find(p => p.type === 'year').value}-${startParts.find(p => p.type === 'month').value}-${startParts.find(p => p.type === 'day').value}`;
    document.getElementById('benchmarkStartDate').value = startStr;
    document.getElementById('benchmarkStartDate').min = '2021-06-19';
}

async function runBenchmark() {
    const startDate = document.getElementById('benchmarkStartDate').value;
    const endDate = document.getElementById('benchmarkEndDate').value;
    
    if (!startDate || !endDate) {
        alert('Please select both start and end dates');
        return;
    }
    
    if (new Date(startDate) > new Date(endDate)) {
        alert('Start date must be before end date');
        return;
    }
    
    // Reset state
    benchmarkState = {
        running: true,
        results: [],
        currentIndex: 0,
        totalPuzzles: 0
    };
    
    // Generate date range
    const dates = [];
    const current = new Date(startDate);
    const end = new Date(endDate);
    
    while (current <= end) {
        const formatter = new Intl.DateTimeFormat('en-US', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        });
        const parts = formatter.formatToParts(current);
        const dateStr = `${parts.find(p => p.type === 'year').value}-${parts.find(p => p.type === 'month').value}-${parts.find(p => p.type === 'day').value}`;
        dates.push(dateStr);
        current.setDate(current.getDate() + 1);
    }
    
    benchmarkState.totalPuzzles = dates.length;
    
    // Show progress
    document.getElementById('benchmarkProgress').style.display = 'block';
    document.getElementById('benchmarkResults').style.display = 'none';
    document.querySelector('.benchmark-btn').disabled = true;
    document.querySelector('.benchmark-stop-btn').disabled = false;
    
    // Run through all dates
    for (let i = 0; i < dates.length && benchmarkState.running; i++) {
        benchmarkState.currentIndex = i;
        const dateStr = dates[i];
        
        try {
            const result = await solvePuzzle(dateStr);
            benchmarkState.results.push(result);
            
            // Update progress
            const progress = Math.round(((i + 1) / dates.length) * 100);
            document.getElementById('benchmarkProgressBar').style.width = progress + '%';
            document.getElementById('benchmarkProgressText').textContent = 
                `Testing ${dateStr} (${i + 1}/${dates.length}) - ${result.guesses} guesses`;
            
            // Small delay to avoid hammering the API
            await new Promise(resolve => setTimeout(resolve, 100));
            
        } catch (error) {
            console.error(`Error testing ${dateStr}:`, error);
            benchmarkState.results.push({
                date: dateStr,
                success: false,
                guesses: 7,
                answer: 'ERROR'
            });
        }
    }
    
    // Show results
    if (benchmarkState.running) {
        displayBenchmarkResults();
    }
    
    // Reset UI
    document.querySelector('.benchmark-btn').disabled = false;
    document.querySelector('.benchmark-stop-btn').disabled = true;
    benchmarkState.running = false;
}

async function solvePuzzle(dateStr) {
    // Fetch the answer for this date
    await solver.fetchAnswerForDate(dateStr);
    const answer = solver.todayAnswer;
    
    // Reset the solver
    solver.reset();
    
    // Use advanced algorithm
    const maxGuesses = 6;
    const guesses = [];
    
    for (let guessNum = 1; guessNum <= maxGuesses; guessNum++) {
        // Get recommendation
        let recommendation;
        try {
            recommendation = await solver.calculateBestGuess();
        } catch (error) {
            console.error(`Error calculating guess for ${dateStr} on guess ${guessNum}:`, error);
            recommendation = null;
        }
        
        const guess = recommendation ? recommendation.topGuess : solver.activeWords[0];
        
        if (!guess) {
            // No valid guess available - puzzle failed
            console.warn(`No valid guess for ${dateStr} on guess ${guessNum}. Remaining words:`, solver.activeWords.length);
            return {
                date: dateStr,
                answer: answer,
                guesses: 7, // Mark as failure
                success: false,
                guessWords: guesses,
                failReason: `No valid guess on attempt ${guessNum}`
            };
        }
        
        guesses.push(guess);
        
        // Score the guess
        const score = solver.scoreGuessAgainstAnswer(guess, answer);
        
        // Check if solved
        if (score.every(s => s === 'green')) {
            return {
                date: dateStr,
                answer: answer,
                guesses: guessNum,
                success: true,
                guessWords: guesses
            };
        }
        
        // Add guess to solver
        solver.addGuess(guess, score);
        
        // Debug: log remaining words
        if (solver.activeWords.length <= 5) {
            console.log(`${dateStr} guess ${guessNum} (${guess}): ${solver.activeWords.length} words remain:`, solver.activeWords);
        }
    }
    
    // Failed to solve in 6 guesses
    console.warn(`Failed to solve ${dateStr} (answer: ${answer}) in 6 guesses. Guesses:`, guesses);
    return {
        date: dateStr,
        answer: answer,
        guesses: 7,
        success: false,
        guessWords: guesses,
        failReason: `Not solved in 6 guesses. Remaining: ${solver.activeWords.length} words`
    };
}

function stopBenchmark() {
    benchmarkState.running = false;
    document.querySelector('.benchmark-stop-btn').disabled = true;
}

function displayBenchmarkResults() {
    const results = benchmarkState.results;
    
    // Calculate stats
    const total = results.length;
    const successes = results.filter(r => r.success).length;
    const failures = results.filter(r => !r.success).length;
    const successRate = total > 0 ? ((successes / total) * 100).toFixed(1) : 0;
    
    const totalGuesses = results.filter(r => r.success).reduce((sum, r) => sum + r.guesses, 0);
    const avgGuesses = successes > 0 ? (totalGuesses / successes).toFixed(2) : 0;
    
    // Distribution
    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    results.filter(r => r.success).forEach(r => {
        distribution[r.guesses]++;
    });
    
    // Log failures for debugging
    const failedPuzzles = results.filter(r => !r.success);
    if (failedPuzzles.length > 0) {
        console.group('Failed Puzzles:');
        failedPuzzles.forEach(f => {
            console.log(`${f.date} - Answer: ${f.answer}`);
            console.log(`  Guesses: ${f.guessWords.join(', ')}`);
            if (f.failReason) console.log(`  Reason: ${f.failReason}`);
        });
        console.groupEnd();
    }
    
    // Update UI
    document.getElementById('benchmarkTotal').textContent = total;
    document.getElementById('benchmarkAverage').textContent = avgGuesses;
    document.getElementById('benchmarkSuccess').textContent = successRate + '%';
    document.getElementById('benchmarkFailures').textContent = failures;
    
    // Display distribution
    const distDiv = document.getElementById('guessDistribution');
    distDiv.innerHTML = '';
    
    const maxCount = Math.max(...Object.values(distribution));
    
    for (let i = 1; i <= 6; i++) {
        const count = distribution[i];
        const percentage = total > 0 ? (count / total) * 100 : 0;
        const widthPercentage = maxCount > 0 ? (count / maxCount) * 100 : 0;
        
        const barDiv = document.createElement('div');
        barDiv.className = 'dist-bar';
        barDiv.innerHTML = `
            <div class="dist-label">${i} guess${i !== 1 ? 'es' : ''}</div>
            <div class="dist-bar-fill" style="width: ${widthPercentage}%">
                ${count} (${percentage.toFixed(1)}%)
            </div>
        `;
        distDiv.appendChild(barDiv);
    }
    
    document.getElementById('benchmarkProgress').style.display = 'none';
    document.getElementById('benchmarkResults').style.display = 'block';
}

function exportBenchmarkResults() {
    const results = benchmarkState.results;
    
    // Create CSV
    let csv = 'Date,Answer,Guesses,Success,Guess1,Guess2,Guess3,Guess4,Guess5,Guess6\n';
    
    results.forEach(r => {
        const guessWords = r.guessWords || [];
        csv += `${r.date},${r.answer},${r.guesses},${r.success},`;
        csv += guessWords.concat(Array(6 - guessWords.length).fill('')).join(',');
        csv += '\n';
    });
    
    // Download CSV
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wordle-benchmark-${benchmarkState.results[0].date}-to-${benchmarkState.results[benchmarkState.results.length-1].date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

// Initialize benchmark dates on load
document.addEventListener('DOMContentLoaded', () => {
    // Existing initialization...
    setTimeout(initializeBenchmarkDates, 100);
});
