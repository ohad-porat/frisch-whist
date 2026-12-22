// @ts-check
/**
 * Component tests (A-17): `*.test.tsx`, rendered with React Native Testing
 * Library on the jest-expo preset. Logic tests (`*.test.ts`) run in Vitest.
 *
 * @type {import("jest").Config}
 */
module.exports = {
  preset: "jest-expo",
  testMatch: ["<rootDir>/src/**/*.test.tsx"],
  setupFiles: ["react-native-gesture-handler/jestSetup.js"],
  moduleNameMapper: {
    // The engine is TypeScript source with ESM-style ".js" relative imports.
    "^(\\.{1,2}/.*)\\.js$": "$1",
    // Native storage has no implementation under Jest: use the package's mock.
    "^@react-native-async-storage/async-storage$":
      "@react-native-async-storage/async-storage/jest/async-storage-mock",
    // Audio players are native.
    "^expo-audio$": "<rootDir>/src/test/audioMock.ts",
    // Animations finish at once (see the mock); the worklet runtime is native.
    "^react-native-reanimated$": "<rootDir>/src/test/reanimatedMock.tsx",
    "^react-native-worklets$": "react-native-worklets/src/mock",
  },
  // pnpm keeps packages under node_modules/.pnpm; React Native packages and
  // the workspace engine ship untranspiled code, so Babel must see them.
  transformIgnorePatterns: [
    "node_modules/(?!(?:\\.pnpm/[^/]+/node_modules/)?(?:(?:jest-)?react-native|@react-native(?:-community)?|@react-native-async-storage|expo(?:nent)?|@expo(?:nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|react-native-svg|@frisch-whist/.*))",
  ],
};
