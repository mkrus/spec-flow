// Whether the shown layout asks for Space Patrol's LCARS look.
import { layout } from "herdr";

const marked = (node) => Boolean(node) &&
  ((node.content?.mod === "space-patrol" && node.content.props?.look === "lcars") || (node.children ?? []).some(marked));

export const lcars = () => marked(layout());

// A text size. Antonio is narrow, so LCARS text is 2 px larger.
export const sized = (px) => (lcars() ? px + 2 : px);
