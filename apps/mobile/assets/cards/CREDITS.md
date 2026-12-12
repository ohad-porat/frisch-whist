# Card artwork

## Faces

The 52 card faces are the "English pattern" playing cards by
**Dmitry Fomin (Дмитрий Фомин)**, published on Wikimedia Commons under
[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/)
(public domain dedication). No attribution is required; we credit the author
anyway, here and on the app's About screen.

- Source: [Category:SVG English pattern playing cards](https://commons.wikimedia.org/wiki/Category:SVG_English_pattern_playing_cards),
  one file per card, such as
  [English pattern king of hearts.svg](https://commons.wikimedia.org/wiki/File:English_pattern_king_of_hearts.svg).
- Licence checked for each of the 52 files through the Commons API
  (`LicenseShortName` is `CC0` for all of them), and each download matched the
  SHA-1 Commons lists for it.
- Changes: files renamed to rank and suit letter (`KH.svg`), and optimised with
  SVGO (`apps/mobile/scripts/svgo.config.mjs`): editor metadata removed, styles
  turned into attributes, and the fixed size replaced by a viewBox. The
  artwork itself is unchanged.

After changing these files, run `pnpm --filter @frisch-whist/mobile cards:generate`
to rebuild `src/cards/cardFaces.generated.ts`.

## Back

The card back is our own design, drawn in code (`src/cards/CardBack.tsx`).
