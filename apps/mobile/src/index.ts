import { registerRootComponent } from "expo";

import App from "./App";
import { initCrashReporting, wrapRoot } from "./crashReporting";

// Before anything renders, so errors during start-up are reported too.
initCrashReporting();

// Registers the root component for Expo Go, native builds and web alike.
registerRootComponent(wrapRoot(App));
