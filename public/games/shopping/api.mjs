/** An SDK-free transport. Keys are projected separately for each authenticated player. */
const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
export class GameError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.status = status;
  }
}
export async function request(command, input = {}, credential = "") {
  let response, result;
  try {
    response = await fetch(
      local
        ? new URL("./api/command", document.baseURI)
        : "https://xkydfgunafxfuzsggmca.supabase.co/rest/v1/rpc/shopping_command",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(!local
            ? { apikey: "sb_publishable_Hn6Qc_n6DvgL03TiIKco8g_GZx2YdNO" }
            : {}),
        },
        body: JSON.stringify({ command, input, credential }),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );
    result = await response.json();
  } catch {
    throw new GameError(
      "Your connection needs a moment. Reconnect or play together on this device.",
    );
  }
  if (!response.ok)
    throw new GameError(
      "We couldn’t reach your room. Please try again in a moment.",
      response.status,
    );
  if (result.error)
    throw new GameError(
      result.message || "Please try that move again.",
      result.status || response.status,
    );
  return result;
}
