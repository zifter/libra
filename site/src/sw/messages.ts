// Messages from pages to the service worker. Requests that expect an answer
// carry a MessagePort.
import type { Progress, SavedBook } from "./library";

export type PageMessage =
  /** The page was loaded without the worker (first visit). */
  | { type: "opened"; url: string }
  /** An image could not be displayed. */
  | { type: "broken-image"; url: string }
  /** Store a reader page; answers with SaveAnswer until done. */
  | { type: "save"; url: string }
  /** Is a reader page stored completely? Answers with a boolean. */
  | { type: "status"; url: string }
  /** Stored readers; answers with SavedBook[]. */
  | { type: "list" };

export type SaveAnswer = { state: "saving"; progress: Progress } | { state: "saved" } | { state: "failed" };

export type { SavedBook };
