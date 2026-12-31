# FileSure — Company Intelligence Storyteller

A story about a fictional company, told through its filings. React, TypeScript and Vite.

## Run

    npm install
    npm run dev        # development server
    npm test           # data and calculation tests
    npm run lint
    npm run build
    npm run preview    # serve the production build

## Layout

- `public/filings.json` – the source records. Do not edit to change the story.
- `src/data/filings.ts` – parsing, unit conversion, primary-filing selection.
- `src/data/story.ts` – calculations used by the interface (series, margins, sharpest fall, timeline).
- `src/components/` – one component per story section, plus the shared chart.
- `test/` – run with Node's test runner.

## Check by hand

1. At 375px wide, scroll to the chart and the clues. Both should be visible.
2. FY 2023–24 reads ₹8.91 lakh; FY 2020–21 reads "No filing".
3. Timeline → "2 records · S1081" opens both originals; "Back to where you were" returns.
4. Work through all four clues using the arrow keys and the Back and Next buttons.

`ContextIllustration` and `SpriteAnimation` are no longer used by the page and can be deleted.
