import { Easing } from "react-native-reanimated";

/**
 * The one easing of the table's motion (A-20): quick out of the start, soft
 * into place, so cards and panels seem to be thrown and land. Durations are
 * in `tableTimings`.
 */
export const TABLE_EASING = Easing.out(Easing.cubic);
