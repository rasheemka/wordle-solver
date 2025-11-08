# Wordle Solver Web App

A beautiful, mobile-friendly web application to help solve Wordle puzzles.

## Features

- 🎯 Smart word recommendations based on your guesses
- 📱 Fully responsive - works on desktop, tablet, and mobile
- 🎨 Clean, modern interface
- ⚡ Fast client-side processing - no server needed
- 🔒 Hard mode support
- 📊 Real-time filtering of remaining possible words
- ✅ Input validation and error checking

## How to Use

1. Open `index.html` in your web browser
2. Enter your first guess in the input field
3. Click the colored boxes to indicate the result:
   - **Gray** (⬛): Letter not in word
   - **Yellow** (🟨): Letter in word but wrong position
   - **Green** (🟩): Letter in correct position
4. Click the ✓ button to add the guess
5. See recommended next words and remaining possibilities
6. Repeat until solved!

## File Structure

```
webapp/
├── index.html      - Main HTML page
├── styles.css      - Styling and responsive design
├── wordlists.js    - Word lists (auto-generated)
├── solver.js       - Core solving algorithm
├── app.js          - UI logic and event handlers
└── README.md       - This file
```

## Sharing with Friends

### Option 1: Simple File Sharing
Just zip the `webapp` folder and send it. Recipients can open `index.html` in any browser.

### Option 2: Host on GitHub Pages (Free!)
1. Create a new GitHub repository
2. Upload the webapp folder contents
3. Enable GitHub Pages in repository settings
4. Share the URL: `https://yourusername.github.io/wordle-solver`

### Option 3: Host on Netlify (Free!)
1. Drag and drop the webapp folder to netlify.com/drop
2. Get instant live URL
3. Share with anyone!

## Settings

- **Hard Mode**: Enforces Wordle's hard mode rules (revealed clues must be used)
- **Remove Previously Used Answers**: Filters out words already used in NYT Wordle

## Word Lists

The app uses three word lists:
- **All Words** (12,972): All valid guesses accepted by Wordle
- **Valid Words** (2,315): Curated list of possible Wordle answers
- **Used Answers** (1,603): Words already used in NYT Wordle (updated through Nov 7, 2025)

## Browser Compatibility

Works in all modern browsers:
- Chrome/Edge (recommended)
- Firefox
- Safari
- Mobile browsers

## Credits

Based on the C++/Qt Wordle Solver
Word lists from NYT Wordle official API
