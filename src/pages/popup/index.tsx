import "./index.css";

import { render } from "solid-js/web";

import App from "./App";
import { startMode } from "./util/settings";
import { setInput } from "./util/signals";

const appContainer = document.querySelector("#app-container");
if (!appContainer) {
  throw new Error("Can not find AppContainer");
}

// open in the mode picked in the settings ("t" -> "t>", "=" stays "=")
const mode = startMode();
if (mode) setInput(mode === "=" ? mode : mode + ">");

render(App, appContainer);
