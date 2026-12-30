# Card artwork

The SVG files in this folder are Clubhouse Classic, Fiveweave's own deck: 52
faces and two woven backs, drawn for the app in December 2026.

`scripts/generate-cards.mjs` draws every shape from path data written for this
deck. The cards contain no outside artwork, traced shapes, text or fonts. The
script writes the same files to `apps/web/public/cards/` and
`apps/mobile/src/assets/cards/`, so change the script and run it again instead
of editing a card by hand.

## Earlier artwork

Before Clubhouse Classic, this folder held Vectorized Playing Cards 1.3,
© 2011 Chris Aguilar, under the GNU Lesser General Public License, version 3 or
later. None of those files remain here. Copies in the Git history and in any
earlier build keep that license and their original notices.
