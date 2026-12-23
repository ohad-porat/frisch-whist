import { expect, it, jest } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react-native";
import { Linking } from "react-native";

import type { ScreenProps } from "../navigation/types";
import { renderInApp } from "../test/render";

import { AboutScreen } from "./AboutScreen";

it("opens the privacy policy in the app's language", async () => {
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  const props = { navigation: {}, route: { key: "about", name: "About" } };
  await renderInApp(<AboutScreen {...(props as unknown as ScreenProps<"About">)} />, {
    language: "he",
  });
  await fireEvent.press(screen.getByTestId("about-privacy"));
  expect(openURL).toHaveBeenCalledWith("https://ohad-porat.github.io/frisch-whist/privacy/#he");
});
