import { beforeEach, describe, expect, it, jest } from "@jest/globals";

import { SOUND_NAMES } from "./gameEffects";
import { createSoundBoard } from "./soundBoard";

interface MockPlayer {
  volume: number;
  readonly heard: number[];
}
const mockPlayers: MockPlayer[] = [];
jest.mock("expo-audio", () => ({
  setAudioModeAsync: () => Promise.resolve(),
  createAudioPlayer: () => {
    const player = {
      volume: 1,
      heard: [] as number[],
      play() {
        this.heard.push(this.volume);
      },
      seekTo: () => Promise.resolve(),
      remove: () => undefined,
    };
    mockPlayers.push(player);
    return player;
  },
}));

beforeEach(() => {
  mockPlayers.length = 0;
});

describe("createSoundBoard", () => {
  it("runs every sound once muted, then plays at full volume", () => {
    const board = createSoundBoard();
    expect(mockPlayers.map((player) => player.heard)).toEqual(SOUND_NAMES.map(() => [0]));

    board.play("card");
    expect(mockPlayers[SOUND_NAMES.indexOf("card")]?.heard).toEqual([0, 1]);
    expect(mockPlayers[SOUND_NAMES.indexOf("deal")]?.heard).toEqual([0]);
  });
});
