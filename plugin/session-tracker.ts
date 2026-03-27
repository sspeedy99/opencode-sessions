import type { Plugin } from "@opencode-ai/plugin";

export const SessionTracker: Plugin = async ({ directory }) => {
  const recorded = new Set<string>();

  return {
    "chat.message": async (input, output) => {
      if (recorded.has(input.sessionID)) return;
      recorded.add(input.sessionID);

      const textPart = output.parts.find((p) => p.type === "text") as
        | { text: string }
        | undefined;
      const title = textPart?.text?.slice(0, 200) ?? "untitled";

      try {
        await fetch("http://localhost:4321/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: input.sessionID,
            title,
            directory,
            created_at: new Date().toISOString(),
          }),
        });
      } catch {
        // Server not running - silently ignore
        recorded.delete(input.sessionID);
      }
    },
  };
};
