/** The parts of `expo-audio` the app uses, silent: its players are native. */
export const setAudioModeAsync = (): Promise<void> => Promise.resolve();

export const createAudioPlayer = () => ({
  volume: 1,
  play: () => undefined,
  seekTo: () => Promise.resolve(),
  remove: () => undefined,
});
