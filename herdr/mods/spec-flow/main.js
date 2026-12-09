import { View } from "gpui-kit";
import { checking } from "herdr";
import { followed } from "./agents.js";
import { message } from "./messages.js";

export default class SpecFlow extends View {
  init() {
    if (checking()) return;
  }

  render() {
    const now = followed();
    return message(now.kind === "claude" ? "loading" : now.kind);
  }
}
