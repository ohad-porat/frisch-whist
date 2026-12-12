// SVGO settings used once to shrink the card face SVGs (A-09):
//   npx svgo@4 --config scripts/svgo.config.mjs -f <downloaded> -o assets/cards
// Not a dependency: the optimised files are committed. Styles become plain
// attributes and the fixed size becomes a viewBox, so react-native-svg
// draws the cards at any size.

export default {
  multipass: true,
  plugins: [
    {
      name: "preset-default",
      params: {
        overrides: {
          // Keep enough precision that court-card details stay smooth.
          convertPathData: { floatPrecision: 2 },
        },
      },
    },
    "convertStyleToAttrs",
    "removeDimensions",
  ],
};
