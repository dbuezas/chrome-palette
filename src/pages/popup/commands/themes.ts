import { BuiltinKeyword } from "~/util/modes";
import { matchCommand, setInput } from "~/util/signals";
import { THEMES, setThemeConfig, themeConfig } from "~/util/theme";

import { Command } from "./general";

const KEYWORD: BuiltinKeyword = "theme";

const commands = (): Command[] =>
  THEMES.map((aTheme) => ({
    title: aTheme,
    subtitle: themeConfig() == aTheme ? "\nSelected" : "",
    command: async function () {
      setThemeConfig(aTheme);
    },
  }));

const base: Command[] = [
  {
    title: "Chrome Palette Themes",
    command: async function () {
      setInput(KEYWORD + ">");
    },
    keyword: KEYWORD + ">",
  },
];

export default function themeSuggestions(): Command[] {
  const { isMatch, isCommand } = matchCommand(KEYWORD);
  if (isMatch) return commands();
  if (isCommand) return [];
  return base;
}
