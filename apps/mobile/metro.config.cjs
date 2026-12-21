// @ts-check
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

// Expo's default config plus a debug ID in every bundle, which ties a release
// build to the source maps uploaded for it so crash stack traces are readable.
/** @type {import("expo/metro-config").MetroConfig} */
const config = getSentryExpoConfig(__dirname);

// Workspace packages (engine) are TypeScript source with ESM-style relative
// imports such as "./cards.js" that point at "cards.ts". tsc understands this
// convention; Metro does not, so retry a failed relative ".js" import without
// its extension and let Metro pick the TypeScript file.
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = defaultResolveRequest ?? context.resolveRequest;
  try {
    return resolve(context, moduleName, platform);
  } catch (error) {
    if (moduleName.startsWith(".") && moduleName.endsWith(".js")) {
      return resolve(context, moduleName.slice(0, -".js".length), platform);
    }
    throw error;
  }
};

module.exports = config;
