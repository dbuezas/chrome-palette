import "./index.css";

import "~/util/theme"; // applies the palette's theme to this page

import { render } from "solid-js/web";

import Option from "./Options";

const appContainer = document.querySelector("#app-container");
if (!appContainer) {
  throw new Error("Can not find AppContainer");
}

render(Option, appContainer);
