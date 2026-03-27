import type { Plugin } from "@opencode-ai/plugin";

export const SessionTracker: Plugin = async ({ directory }) => {
  const registered = new Set<string>();

  return {
    "chat.message": async (input, output) => {
      const isFirst = !registered.has(input.sessionID);
      if (isFirst) registered.add(input.sessionID);

      const body = isFirst
        ? (() => {
            const textPart = output.parts.find((p) => p.type === "text") as
              | { text: string }
              | undefined;
            return {
              id: input.sessionID,
              title: textPart?.text?.slice(0, 200) ?? "untitled",
              directory,
              created_at: new Date().toISOString(),
            };
          })()
        : { id: input.sessionID }; // ping to update last_active_at

      try {
        await fetch("http://localhost:4321/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      } catch {
        // Server not running - silently ignore
        if (isFirst) registered.delete(input.sessionID);
      }
    },
  };
};
