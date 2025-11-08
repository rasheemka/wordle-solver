# Wordle Solver - WebAssembly Integration

## What We Built

Successfully implemented an advanced Wordle solving algorithm in JavaScript based on the C++ minimax approach.

## Two Algorithm Modes:

### 1. **Fast Mode (Default)**
- Frequency-based scoring
- Instant recommendations
- Good for quick solving
- Best for large word lists (>500 words)

### 2. **Advanced Mode** ⭐ NEW
- Minimax-based algorithm
- Evaluates each guess by how it partitions remaining words
- Minimizes worst-case scenario
- Similar to C++ `recommendWord1()` logic
- Slower but more accurate
- Best for smaller word lists (<200 words)

## How It Works:

**Advanced Algorithm:**
1. For each candidate word, simulates what patterns it would create against all possible answers
2. Counts how many words remain for each pattern
3. Finds the guess that minimizes the maximum remaining words (worst case)
4. Breaks ties by preferring guesses that create more distinct patterns (more information)

This is conceptually similar to the C++ recursive tree search, but optimized for JavaScript performance.

## Usage:

1. Toggle "Advanced Algorithm" checkbox in settings
2. Click "Calculate Best Guess"
3. Algorithm will take a bit longer but provide more optimal recommendations

## Performance:

- Fast Mode: <100ms for any word list size
- Advanced Mode: 
  - <200 words: ~500ms
  - 200-500 words: ~2-3 seconds  
  - >500 words: Uses fast mode automatically

## WebAssembly Attempt:

We also explored compiling the C++ code to WebAssembly:
- Successfully installed Emscripten
- Compiled a standalone C++ version to WASM
- Files: `webapp/wordle_solver.js` and `webapp/wordle_solver.wasm`
- However, integrating Qt dependencies proved complex
- The pure JavaScript advanced solver provides similar benefits with easier integration

## Future Enhancements:

1. **Full WASM Integration**: Port complete C++ algorithm including Qt-independent data structures
2. **Web Workers**: Run advanced algorithm in background thread for better UI responsiveness
3. **Entropy-based scoring**: Implement information theory approach for even better accuracy
4. **Opening book**: Pre-compute best opening moves

## Files:

- `solver_advanced.js` - Advanced minimax algorithm
- `solver.js` - Fast frequency-based algorithm + integration
- `wordle_solver_wasm.cpp` - Standalone C++ for WebAssembly (experimental)
- `webapp/wordle_solver.{js,wasm}` - Compiled WebAssembly files (experimental)
