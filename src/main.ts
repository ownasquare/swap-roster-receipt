import "./styles.css";

import { createApp } from "./app";

const root = document.querySelector<HTMLElement>("#main");

if (!root) {
  throw new Error("Main app element is missing.");
}

createApp(root);
