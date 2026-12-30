# Printing Blank Daily Planner Pages

Half-letter pages with only the header, the grid and the month's color bar. Four days fit on one sheet of letter paper.

## Print Settings

1. Color, letter paper, landscape
2. Scale: 100% (not "Fit to Page")
3. 2-sided: **flip on long edge**

The back of each sheet looks upside down on screen. That is on purpose: it comes out right side up on paper.
Confirmed on a Sharp copier on 2026-12-30.

## Cut and Stack

1. Keep the printed sheets in order, first date on top, facing you.
2. Cut the whole stack down the middle, 5.5" from either side.
3. Put the left pile on top of the right pile. The days are now in order.

## How the Pages Are Arranged

- Each leaf has one day on the front and the next day on the back.
- The color bar is always on the outside edge: right on fronts, left on backs.
- The left halves hold the first half of the dates, the right halves the second half. For one sheet: front 1 | 3, with 2 behind 1 and 4 behind 3.
- A set always ends with a full sheet, so the end date may move up to 3 days later.
- Each month prints in its own color (January is the navy, `#0A3D62`).

## Making More Pages

    python3 print-pages.py 2027-01-17 2027-01-31

Give the first and last date. The PDF goes to Downloads. It needs Google Chrome and `pypdf`.
