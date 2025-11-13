// Wordle Solver Logic
class WordleSolver {
    constructor() {
        this.allWords = [];
        this.validWords = [];
        this.answersToDate = [];
        this.answersByDate = new Map(); // Map of date -> {answer, id} for historical tracking
        this.activeWords = [];
        this.allWordsFiltered = []; // Filtered version of allWords (for better guesses)
        this.guesses = [];
        this.hardMode = true;
        this.removeUsedAnswers = false;
        this.useFullWordList = false;  // Default to answer list only
        this.useFullGuessPool = false;  // Default to answer list for recommendations
        this.todayAnswer = null;
        this.currentDate = null; // Track which date we're solving for
        this.currentPuzzleId = null; // Puzzle ID for the current date
        this.advancedMode = true;  // Default to advanced algorithm
        
        // Pre-computed optimal starting words from C++ algorithm
        this.optimalStarters = [
            'SALET', 'REAST', 'CRATE', 'TRACE', 'SLATE',
            'RAISE', 'ARISE', 'IRATE', 'STARE', 'AROSE'
        ];
    }

    initialize(allWords, validWords, answersToDate) {
        this.allWords = [...allWords];
        this.validWords = [...validWords];
        this.answersToDate = [...answersToDate];
        this.reset();
    }

    reset() {
        this.guesses = [];
        
        // Choose base word list
        let baseList = this.useFullWordList ? this.allWords : this.validWords;
        
        // Apply used answers filter if enabled
        if (this.removeUsedAnswers) {
            // Get answers used before the current date
            const wordsToExclude = this.getAnswersBeforeDate(this.currentDate);
            
            this.activeWords = baseList.filter(w => !wordsToExclude.includes(w));
        } else {
            this.activeWords = [...baseList];
        }
        
        // Initialize allWordsFiltered to full list (will be filtered along with activeWords)
        this.allWordsFiltered = [...this.allWords];
        if (this.removeUsedAnswers) {
            const wordsToExclude = this.getAnswersBeforeDate(this.currentDate);
            this.allWordsFiltered = this.allWordsFiltered.filter(w => !wordsToExclude.includes(w));
        }
    }
    
    getAnswersBeforeDate(targetDate) {
        // If no target date set, exclude all historical answers except today's
        if (!targetDate || !this.currentPuzzleId) {
            return this.todayAnswer 
                ? this.answersToDate.filter(w => w !== this.todayAnswer)
                : this.answersToDate;
        }
        
        // Get answers with puzzle IDs less than current puzzle ID
        const wordsToExclude = [];
        for (const [date, info] of this.answersByDate.entries()) {
            if (info.id < this.currentPuzzleId) {
                wordsToExclude.push(info.answer);
            }
        }
        
        // Also include any answers in answersToDate that aren't the current answer
        // (for backwards compatibility with the static list)
        const staticAnswers = this.todayAnswer 
            ? this.answersToDate.filter(w => w !== this.todayAnswer)
            : this.answersToDate;
        
        // Combine and deduplicate
        return [...new Set([...wordsToExclude, ...staticAnswers])];
    }

    async fetchTodayAnswer() {
        try {
            // NYT Wordle uses Eastern Time (ET)
            // Use Intl API to get correct date in America/New_York timezone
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
            
            return await this.fetchAnswerForDate(dateStr);
        } catch (error) {
            console.error('Error fetching today\'s answer:', error);
            throw error;
        }
    }
    
    async fetchAnswerForDate(dateStr) {
        try {
            console.log('Fetching Wordle for date:', dateStr);
            
            // Set the current date we're solving for
            this.currentDate = dateStr;
            
            const directUrl = `https://www.nytimes.com/svc/wordle/v2/${dateStr}.json`;
            
            // Try multiple CORS proxies in order - using query parameter format
            const proxies = [
                { name: 'cors.eu.org', url: `https://cors.eu.org/${directUrl}` },
                { name: 'cors-proxy.htmldriven.com', url: `https://cors-proxy.htmldriven.com/?url=${directUrl}` },
                { name: 'corsproxy.io', url: `https://corsproxy.io/?url=${encodeURIComponent(directUrl)}` }
            ];
            
            for (const proxy of proxies) {
                try {
                    console.log(`Trying ${proxy.name}...`);
                    const response = await fetch(proxy.url);
                    
                    if (!response.ok) {
                        console.log(`${proxy.name} returned status:`, response.status);
                        continue;
                    }
                    
                    const text = await response.text();
                    const data = JSON.parse(text);
                    
                    if (!data.solution || !data.id) {
                        console.log(`${proxy.name} returned invalid data:`, text.substring(0, 100));
                        continue;
                    }
                    
                    this.todayAnswer = data.solution.toUpperCase();
                    this.currentPuzzleId = data.id;
                    
                    // Store this answer with its date and ID
                    this.answersByDate.set(dateStr, {
                        answer: this.todayAnswer,
                        id: data.id,
                        date: dateStr
                    });
                    
                    // Update historical answers through yesterday (only if fetching today)
                    const today = new Date();
                    const formatter = new Intl.DateTimeFormat('en-US', {
                        timeZone: 'America/New_York',
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit'
                    });
                    const parts = formatter.formatToParts(today);
                    const todayStr = `${parts.find(p => p.type === 'year').value}-${parts.find(p => p.type === 'month').value}-${parts.find(p => p.type === 'day').value}`;
                    
                    if (dateStr === todayStr) {
                        this.updateHistoricalAnswers(dateStr).catch(err => 
                            console.warn('Could not update historical answers:', err)
                        );
                    }
                    
                    console.log(`✓ Success via ${proxy.name}:`, this.todayAnswer, 'puzzle ID:', data.id);
                    return this.todayAnswer;
                } catch (proxyError) {
                    console.log(`${proxy.name} failed:`, proxyError.message);
                    continue;
                }
            }
            
            throw new Error('All CORS proxies failed - could not retrieve answer');
        } catch (error) {
            console.error('Error fetching answer for date:', error);
            throw error;
        }
    }

    async updateHistoricalAnswers(todayDateStr) {
        try {
            // Calculate yesterday's date
            const today = new Date();
            const yesterday = new Date(today);
            yesterday.setDate(yesterday.getDate() - 1);
            
            const formatter = new Intl.DateTimeFormat('en-US', {
                timeZone: 'America/New_York',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            });
            
            const parts = formatter.formatToParts(yesterday);
            const year = parts.find(p => p.type === 'year').value;
            const month = parts.find(p => p.type === 'month').value;
            const day = parts.find(p => p.type === 'day').value;
            const yesterdayStr = `${year}-${month}-${day}`;
            
            console.log('Updating historical answers through:', yesterdayStr);
            
            // Fetch yesterday's puzzle to get the answer
            let url = `https://www.nytimes.com/svc/wordle/v2/${yesterdayStr}.json`;
            let response;
            
            try {
                response = await fetch(url, {
                    mode: 'cors',
                    headers: { 'Accept': 'application/json' }
                });
            } catch (corsError) {
                // Try with proxy
                url = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
                response = await fetch(url);
            }
            
            if (!response.ok) {
                console.warn('Could not fetch historical answers');
                return;
            }
            
            const text = await response.text();
            const data = JSON.parse(text);
            const yesterdayAnswer = data.solution.toUpperCase();
            
            // Add yesterday's answer if not already in the list
            if (!this.answersToDate.includes(yesterdayAnswer)) {
                this.answersToDate.push(yesterdayAnswer);
                console.log('Added to historical list:', yesterdayAnswer);
                
                // If there's a gap, try to fill in missing days
                // We'll check a few days back to catch up if the app wasn't used for a while
                await this.fillMissingDays(yesterdayStr);
            } else {
                console.log('Historical list is already up to date through yesterday');
            }
            
        } catch (error) {
            console.warn('Could not update historical answers:', error);
        }
    }

    async fillMissingDays(yesterdayStr) {
        try {
            // Keep checking backwards until we find a day that's already in our list
            // This catches up no matter how long the gap is
            const today = new Date();
            let consecutiveFound = 0;
            const maxDaysToCheck = 30; // Safety limit to avoid infinite loops
            
            for (let i = 2; i <= maxDaysToCheck; i++) {
                const checkDate = new Date(today);
                checkDate.setDate(checkDate.getDate() - i);
                
                const formatter = new Intl.DateTimeFormat('en-US', {
                    timeZone: 'America/New_York',
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit'
                });
                
                const parts = formatter.formatToParts(checkDate);
                const year = parts.find(p => p.type === 'year').value;
                const month = parts.find(p => p.type === 'month').value;
                const day = parts.find(p => p.type === 'day').value;
                const dateStr = `${year}-${month}-${day}`;
                
                let url = `https://www.nytimes.com/svc/wordle/v2/${dateStr}.json`;
                let response;
                
                try {
                    response = await fetch(url, {
                        mode: 'cors',
                        headers: { 'Accept': 'application/json' }
                    });
                } catch (corsError) {
                    url = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
                    response = await fetch(url);
                }
                
                if (response.ok) {
                    const text = await response.text();
                    const data = JSON.parse(text);
                    const answer = data.solution.toUpperCase();
                    
                    if (!this.answersToDate.includes(answer)) {
                        this.answersToDate.push(answer);
                        console.log(`Filled gap: ${dateStr} - ${answer}`);
                        consecutiveFound = 0; // Reset counter when we find a missing day
                    } else {
                        consecutiveFound++;
                        console.log(`${dateStr} already in list, stopping backfill`);
                        // If we've found 2 consecutive days already in the list, we're caught up
                        if (consecutiveFound >= 2) {
                            console.log('Historical list is fully up to date');
                            break;
                        }
                    }
                }
                
                // Small delay to avoid hammering the API
                await new Promise(resolve => setTimeout(resolve, 100));
            }
        } catch (error) {
            console.warn('Error filling missing days:', error);
        }
    }

    scoreGuessAgainstAnswer(guess, answer) {
        console.log('scoreGuessAgainstAnswer called with:', { guess, answer });
        
        if (!answer || answer.length !== 5 || guess.length !== 5) {
            console.error('Invalid input to scoreGuessAgainstAnswer:', { 
                answerValid: !!answer, 
                answerLength: answer?.length, 
                guessLength: guess?.length 
            });
            return null;
        }
        
        guess = guess.toUpperCase();
        answer = answer.toUpperCase();
        
        console.log('Scoring (uppercased):', { guess, answer });
        
        const score = new Array(5).fill('gray');
        const answerLetters = answer.split('');
        const guessLetters = guess.split('');
        
        console.log('Initial arrays:', { answerLetters, guessLetters });
        
        // First pass: mark greens
        for (let i = 0; i < 5; i++) {
            if (guessLetters[i] === answerLetters[i]) {
                score[i] = 'green';
                answerLetters[i] = null; // Mark as used
                guessLetters[i] = null;  // Mark as used
            }
        }
        
        console.log('After greens:', { score, answerLetters, guessLetters });
        
        // Second pass: mark yellows
        for (let i = 0; i < 5; i++) {
            if (guessLetters[i] !== null) {
                const foundIndex = answerLetters.indexOf(guessLetters[i]);
                if (foundIndex !== -1) {
                    score[i] = 'yellow';
                    answerLetters[foundIndex] = null; // Mark as used
                }
            }
        }
        
        console.log('Final score:', score);
        
        return score;
    }

    addGuess(word, score) {
        word = word.toUpperCase();
        this.guesses.push({ word, score });
        this.filterWordList(word, score);
    }

    filterWordList(guess, score) {
        const wordSize = 5;
        
        console.log(`\n=== Filtering for guess: ${guess}, score: ${JSON.stringify(score)} ===`);
        console.log(`Before filtering: ${this.activeWords.length} words`);
        console.log(`TINGE in list before: ${this.activeWords.includes('TINGE')}`);
        
        // Remove the guess itself from both lists
        this.activeWords = this.activeWords.filter(w => w !== guess);
        this.allWordsFiltered = this.allWordsFiltered.filter(w => w !== guess);
        
        console.log(`After removing guess: ${this.activeWords.length} words, TINGE: ${this.activeWords.includes('TINGE')}`);

        // Filter based on green letters (exact matches)
        for (let i = 0; i < wordSize; i++) {
            if (score[i] === 'green') {
                const beforeCount = this.activeWords.length;
                this.activeWords = this.activeWords.filter(w => w[i] === guess[i]);
                this.allWordsFiltered = this.allWordsFiltered.filter(w => w[i] === guess[i]);
                console.log(`Green at pos ${i} (${guess[i]}): ${beforeCount} → ${this.activeWords.length} words, TINGE: ${this.activeWords.includes('TINGE')}`);
            }
        }

        // Filter based on gray letters
        for (let i = 0; i < wordSize; i++) {
            if (score[i] !== 'gray') continue;

            // Count valid instances (yellow/green) of this letter
            let validCount = 0;
            for (let j = 0; j < wordSize; j++) {
                if (i !== j && guess[j] === guess[i] && score[j] !== 'gray') {
                    validCount++;
                }
            }

            const beforeCount = this.activeWords.length;
            const tingeCount = this.activeWords.includes('TINGE') ? this.countLetter('TINGE', guess[i]) : -1;
            
            // Remove words with more instances than allowed
            this.activeWords = this.activeWords.filter(w => {
                return this.countLetter(w, guess[i]) <= validCount;
            });
            this.allWordsFiltered = this.allWordsFiltered.filter(w => {
                return this.countLetter(w, guess[i]) <= validCount;
            });
            
            console.log(`Gray at pos ${i} (${guess[i]}), validCount=${validCount}: ${beforeCount} → ${this.activeWords.length} words`);
            if (tingeCount >= 0) {
                console.log(`  TINGE has ${tingeCount} ${guess[i]}'s, needs <=${validCount}, still in list: ${this.activeWords.includes('TINGE')}`);
            }
        }

        // Filter based on yellow letters (wrong position)
        for (let i = 0; i < wordSize; i++) {
            if (score[i] !== 'yellow') continue;

            const beforeCount1 = this.activeWords.length;
            // Remove words that have the letter in the same position
            this.activeWords = this.activeWords.filter(w => w[i] !== guess[i]);
            this.allWordsFiltered = this.allWordsFiltered.filter(w => w[i] !== guess[i]);
            console.log(`Yellow at pos ${i} (${guess[i]}), wrong position filter: ${beforeCount1} → ${this.activeWords.length} words, TINGE: ${this.activeWords.includes('TINGE')}`);

            // Count required instances
            let requiredCount = 1;
            for (let j = 0; j < wordSize; j++) {
                if (i !== j && guess[j] === guess[i] && score[j] !== 'gray') {
                    requiredCount++;
                }
            }

            const beforeCount2 = this.activeWords.length;
            const tingeCount = this.activeWords.includes('TINGE') ? this.countLetter('TINGE', guess[i]) : -1;
            
            // Remove words that don't have enough instances
            this.activeWords = this.activeWords.filter(w => {
                return this.countLetter(w, guess[i]) >= requiredCount;
            });
            this.allWordsFiltered = this.allWordsFiltered.filter(w => {
                return this.countLetter(w, guess[i]) >= requiredCount;
            });
            
            console.log(`Yellow at pos ${i} (${guess[i]}), requiredCount=${requiredCount}: ${beforeCount2} → ${this.activeWords.length} words`);
            if (tingeCount >= 0) {
                console.log(`  TINGE has ${tingeCount} ${guess[i]}'s, needs >=${requiredCount}, still in list: ${this.activeWords.includes('TINGE')}`);
            }
        }
        
        console.log(`=== End filtering. Final: ${this.activeWords.length} words, TINGE: ${this.activeWords.includes('TINGE')} ===\n`);
    }

    countLetter(word, letter) {
        let count = 0;
        for (let char of word) {
            if (char === letter) count++;
        }
        return count;
    }

    getRemainingWords() {
        return [...this.activeWords];
    }

    getRecommendation() {
        if (this.activeWords.length === 0) return null;
        if (this.activeWords.length === 1) return this.activeWords[0];
        
        // Simple recommendation: return the first word
        // Use calculateBestGuess() for a more sophisticated recommendation
        return this.activeWords[0];
    }

    async calculateBestGuess(progressCallback) {
        if (this.activeWords.length === 0) return null;
        if (this.activeWords.length === 1) return { topGuess: this.activeWords[0], topGuesses: [this.activeWords[0]] };
        
        // For the first guess with no constraints, use pre-computed optimal starters
        if (this.guesses.length === 0 && this.activeWords.length > 2000) {
            const availableStarters = this.optimalStarters.filter(w => this.activeWords.includes(w));
            if (availableStarters.length > 0) {
                return {
                    topGuess: availableStarters[0],
                    topGuesses: availableStarters,
                    stats: { precomputed: true }
                };
            }
        }
        
        // Use advanced recursive algorithm if enabled
        if (this.advancedMode) {
            // Choose guess pool based on setting
            const guessPool = this.useFullGuessPool ? this.allWordsFiltered : this.activeWords;
            
            console.log(`Guess pool: ${this.useFullGuessPool ? 'Full word list' : 'Answer list only'} (${guessPool.length} words)`);
            console.log(`Possible answers: ${this.activeWords.length} words`);
            
            return await AdvancedSolver.calculateBestGuessRecursive(
                this.activeWords,
                this.validWords,
                guessPool,  // Use selected guess pool
                progressCallback
            );
        }
        
        // Otherwise use fast frequency-based algorithm
        // Calculate letter frequency across remaining words
        const letterFreq = new Map();
        const positionFreq = Array.from({length: 5}, () => new Map());
        
        for (const word of this.activeWords) {
            for (let i = 0; i < 5; i++) {
                const letter = word[i];
                letterFreq.set(letter, (letterFreq.get(letter) || 0) + 1);
                positionFreq[i].set(letter, (positionFreq[i].get(letter) || 0) + 1);
            }
        }
        
        // Score each word based on letter frequency and uniqueness
        const scoredWords = [];
        
        for (const word of this.activeWords) {
            let score = 0;
            const seenLetters = new Set();
            
            for (let i = 0; i < 5; i++) {
                const letter = word[i];
                
                // Bonus for common letters (but only count unique letters)
                if (!seenLetters.has(letter)) {
                    score += letterFreq.get(letter) || 0;
                    seenLetters.add(letter);
                }
                
                // Bonus for letters in common positions
                score += (positionFreq[i].get(letter) || 0) * 2;
            }
            
            // Bonus for having 5 unique letters
            if (seenLetters.size === 5) {
                score *= 1.2;
            }
            
            scoredWords.push({ word, score });
        }
        
        // Sort by score descending
        scoredWords.sort((a, b) => b.score - a.score);
        
        // Get the top score
        const topScore = scoredWords[0].score;
        
        // Get all words with the top score (or very close to it - within 1% tolerance)
        const tolerance = topScore * 0.01;
        const topGuesses = scoredWords
            .filter(sw => sw.score >= topScore - tolerance)
            .map(sw => sw.word)
            .slice(0, 10); // Limit to top 10 to avoid clutter
        
        return {
            topGuess: topGuesses[0],
            topGuesses: topGuesses
        };
    }

    isValidGuess(word) {
        return this.allWords.includes(word.toUpperCase());
    }

    validateGuess(word, prevGuess, prevScore) {
        word = word.toUpperCase();
        
        if (word.length !== 5) return { valid: false, error: "Word must be 5 letters" };
        if (!this.isValidGuess(word)) return { valid: false, error: "Word not in dictionary" };
        if (this.guesses.some(g => g.word === word)) return { valid: false, error: "Already guessed" };

        if (!this.hardMode || !prevGuess) return { valid: true };

        // Hard mode validation
        for (let i = 0; i < 5; i++) {
            if (prevScore[i] === 'green' && word[i] !== prevGuess[i]) {
                return { 
                    valid: false, 
                    error: `Must use ${prevGuess[i]} in position ${i + 1}` 
                };
            }
        }

        for (let i = 0; i < 5; i++) {
            if (prevScore[i] !== 'yellow') continue;
            
            let count = 1;
            for (let j = 0; j < 5; j++) {
                if (i !== j && prevGuess[j] === prevGuess[i] && prevScore[j] !== 'gray') {
                    count++;
                }
            }
            
            if (this.countLetter(word, prevGuess[i]) < count) {
                return { 
                    valid: false, 
                    error: `Must include ${count} instance(s) of ${prevGuess[i]}` 
                };
            }
        }

        return { valid: true };
    }
}
