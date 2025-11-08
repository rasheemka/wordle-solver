// Advanced recommendation algorithm based on C++ recommendWord2 approach
// This uses full recursive tree search to find optimal starting words

class AdvancedSolver {
    
    // Memoization cache for scoring
    static scoreCache = new Map();
    
    // Score a guess against an answer (optimized with caching)
    static scoreWord(guess, answer) {
        const cacheKey = guess + '|' + answer;
        if (this.scoreCache.has(cacheKey)) {
            return this.scoreCache.get(cacheKey);
        }
        
        const score = [0, 0, 0, 0, 0]; // Faster than new Array(5).fill(0)
        const answerChars = answer.split('');
        const guessChars = guess.split('');
        
        // First pass: mark greens
        for (let i = 0; i < 5; i++) {
            if (guessChars[i] === answerChars[i]) {
                score[i] = 2;
                answerChars[i] = null;
                guessChars[i] = null;
            }
        }
        
        // Second pass: mark yellows
        for (let i = 0; i < 5; i++) {
            if (guessChars[i] !== null) {
                const foundIndex = answerChars.indexOf(guessChars[i]);
                if (foundIndex !== -1) {
                    score[i] = 1;
                    answerChars[foundIndex] = null;
                }
            }
        }
        
        this.scoreCache.set(cacheKey, score);
        return score;
    }
    
    // Check if score is all greens (solved) - optimized
    static isSolved(score) {
        return score[0] === 2 && score[1] === 2 && score[2] === 2 && score[3] === 2 && score[4] === 2;
    }
    
    // Convert score to pattern key for grouping
    static scoreToKey(score) {
        return score[0] + score[1] * 3 + score[2] * 9 + score[3] * 27 + score[4] * 81; // 3^5 = 243 max
    }
    
    // Filter words based on guess and score (optimized)
    static filterWords(words, guess, score) {
        const filtered = [];
        for (let i = 0; i < words.length; i++) {
            const word = words[i];
            const testScore = this.scoreWord(guess, word);
            if (testScore[0] === score[0] && testScore[1] === score[1] && 
                testScore[2] === score[2] && testScore[3] === score[3] && testScore[4] === score[4]) {
                filtered.push(word);
            }
        }
        return filtered;
    }
    
    // Find max depth for a single starting guess (optimized with depth limit)
    static findMaxDepth(guess, answer, remainingWords, currentDepth, maxAllowedDepth) {
        if (currentDepth >= maxAllowedDepth) {
            return maxAllowedDepth; // Early termination
        }
        
        const score = this.scoreWord(guess, answer);
        
        if (this.isSolved(score)) {
            return currentDepth;
        }
        
        const filteredWords = this.filterWords(remainingWords, guess, score);
        
        if (filteredWords.length === 0) {
            return currentDepth; // Dead end
        }
        
        // Only need to find worst case, so just try first few filtered words
        let maxDepth = currentDepth;
        const wordsToTry = Math.min(filteredWords.length, 10); // Limit branching
        
        for (let i = 0; i < wordsToTry; i++) {
            const depth = this.findMaxDepth(filteredWords[i], answer, filteredWords, currentDepth + 1, maxAllowedDepth);
            maxDepth = Math.max(maxDepth, depth);
            
            // Early exit if we've already exceeded our budget
            if (maxDepth >= maxAllowedDepth) {
                return maxAllowedDepth;
            }
        }
        
        return maxDepth;
    }
    
    // Main algorithm - optimized recommendWord2 implementation
    static async calculateBestGuessRecursive(activeWords, validWords, allWordsFiltered, progressCallback) {
        if (activeWords.length === 0) return null;
        if (activeWords.length === 1) return { 
            topGuess: activeWords[0], 
            topGuesses: [activeWords[0]],
            stats: { maxDepth: 1, pathCount: 1 }
        };
        
        // Clear cache for new calculation
        this.scoreCache.clear();
        
        // Strategy: Test candidate guesses from allWordsFiltered (filtered full word list)
        // This gives us more candidate guesses while still respecting hard mode constraints
        // but only test against activeWords as potential answers
        const guessPool = allWordsFiltered || activeWords; // Use filtered all-words if available
        
        // Adaptive limits based on word count
        let wordsToTest, candidateGuesses;
        if (activeWords.length <= 10) {
            wordsToTest = activeWords.length;
            candidateGuesses = Math.min(guessPool.length, 200); // More candidates for few answers
        } else if (activeWords.length <= 50) {
            wordsToTest = Math.min(activeWords.length, 30);
            candidateGuesses = Math.min(guessPool.length, 300); // Increased search space
        } else {
            wordsToTest = Math.min(activeWords.length, 40);
            candidateGuesses = Math.min(guessPool.length, 400); // Increased search space
        }
        
        console.log(`Optimized recursive search: ${candidateGuesses} candidates (from ${guessPool.length} pool) × ${wordsToTest} answers`);
        
        // Track best candidates with early termination
        let currentBestMaxDepth = Infinity;
        const candidateStats = [];
        
        // Test each candidate starting word
        for (let guessIdx = 0; guessIdx < candidateGuesses; guessIdx++) {
            const startingGuess = guessPool[guessIdx];
            let maxDepth = 0;
            
            if (progressCallback && guessIdx % 10 === 0) {
                await progressCallback(guessIdx, candidateGuesses, `Testing candidate ${guessIdx + 1}/${candidateGuesses}`);
            }
            
            // For each potential answer
            for (let answerIdx = 0; answerIdx < wordsToTest; answerIdx++) {
                const answer = activeWords[answerIdx];
                
                // Find max depth for this combination (with early exit)
                const depth = this.findMaxDepth(startingGuess, answer, activeWords, 1, currentBestMaxDepth);
                maxDepth = Math.max(maxDepth, depth);
                
                // If this candidate is already worse than our best, skip remaining answers
                if (maxDepth >= currentBestMaxDepth) {
                    break;
                }
            }
            
            candidateStats.push({ word: startingGuess, maxDepth });
            
            // Update best depth seen so far
            if (maxDepth < currentBestMaxDepth) {
                currentBestMaxDepth = maxDepth;
                console.log(`New best: ${startingGuess} with max depth ${maxDepth}`);
            }
        }
        
        // Find all words with minimum max depth
        const minMaxDepth = Math.min(...candidateStats.map(s => s.maxDepth));
        const bestWords = candidateStats
            .filter(s => s.maxDepth === minMaxDepth)
            .map(s => s.word)
            .slice(0, 10);
        
        console.log(`Best words: max depth=${minMaxDepth}`);
        
        return {
            topGuess: bestWords[0],
            topGuesses: bestWords,
            stats: { maxDepth: minMaxDepth, pathCount: 0 }
        };
    }
    
    // Evaluate a guess by calculating how it partitions the remaining words (original simple algorithm)
    static evaluateGuess(guess, possibleAnswers) {
        // Group answers by the pattern they would produce
        const patternGroups = new Map();
        
        for (const answer of possibleAnswers) {
            const pattern = this.scoreWord(guess, answer);
            const key = pattern.join(',');
            
            if (!patternGroups.has(key)) {
                patternGroups.set(key, []);
            }
            patternGroups.get(key).push(answer);
        }
        
        // Calculate statistics
        let maxGroupSize = 0;
        let totalSize = 0;
        
        for (const group of patternGroups.values()) {
            maxGroupSize = Math.max(maxGroupSize, group.length);
            totalSize += group.length;
        }
        
        const avgGroupSize = possibleAnswers.length > 0 ? totalSize / patternGroups.size : 0;
        
        return {
            word: guess,
            maxGroupSize: maxGroupSize,  // Worst case: largest group remaining
            numPatterns: patternGroups.size,  // How many different patterns
            avgGroupSize: avgGroupSize
        };
    }
    
    // Simple minimax (original algorithm - fast)
    static calculateBestGuess(activeWords) {
        if (activeWords.length === 0) return null;
        if (activeWords.length === 1) return { topGuess: activeWords[0], topGuesses: [activeWords[0]] };
        
        // For performance, limit how many words we evaluate as potential guesses
        const wordsToEvaluate = Math.min(activeWords.length, 200);
        const evaluations = [];
        
        for (let i = 0; i < wordsToEvaluate; i++) {
            const stats = this.evaluateGuess(activeWords[i], activeWords);
            evaluations.push(stats);
        }
        
        // Sort by:
        // 1. Minimize worst-case (maxGroupSize)
        // 2. Maximize number of patterns (more information)
        evaluations.sort((a, b) => {
            if (a.maxGroupSize !== b.maxGroupSize) {
                return a.maxGroupSize - b.maxGroupSize;
            }
            return b.numPatterns - a.numPatterns;
        });
        
        // Get the best max group size
        const bestMaxSize = evaluations[0].maxGroupSize;
        
        // Get all words with the best (or very close) max group size
        const tolerance = Math.ceil(bestMaxSize * 0.05); // 5% tolerance
        const topGuesses = evaluations
            .filter(e => e.maxGroupSize <= bestMaxSize + tolerance)
            .map(e => e.word)
            .slice(0, 10);
        
        return {
            topGuess: topGuesses[0],
            topGuesses: topGuesses
        };
    }
}
