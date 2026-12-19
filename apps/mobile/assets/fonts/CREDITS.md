# Fonts

Both fonts are under the [SIL Open Font License 1.1](https://openfontlicense.org/),
which allows bundling them in an app that is sold or given away, as long as
the licence travels with them. Each family's licence is next to its files
(`Inter-OFL.txt`, `Heebo-OFL.txt`), and both are credited on the app's About
screen.

## Inter

English text and numbers. By Rasmus Andersson and the Inter Project Authors:
[github.com/rsms/inter](https://github.com/rsms/inter),
[fonts.google.com/specimen/Inter](https://fonts.google.com/specimen/Inter).

## Heebo

Hebrew text. By Oded Ezer and the Heebo Project Authors:
[github.com/OdedEzer/heebo](https://github.com/OdedEzer/heebo),
[fonts.google.com/specimen/Heebo](https://fonts.google.com/specimen/Heebo).

## Files

The static instances Google Fonts publishes, taken from the
`@expo-google-fonts/inter` 0.4.3 and `@expo-google-fonts/heebo` 0.4.2 npm
packages (not installed as dependencies), renamed by weight: Regular (400),
SemiBold (600), Bold (700) and ExtraBold (800). Static files rather than one
variable font per family, because React Native on Android cannot pick a
weight from a variable font reliably. Only the weights the type scale uses
are included (`src/theme/tokens.ts`); a new weight needs its two files here
and an entry in `src/fonts/fonts.ts`.
