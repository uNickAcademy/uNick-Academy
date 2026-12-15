/** Transport only. Gameplay and room rendering do not depend on a vendor SDK. */
export class GameError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}
export async function request(path, { method = "GET", body, token } = {}) {
  const config = window.MEMORY_CONFIG;
  let url, options;
  if (config.transport === "supabase") {
    const parts = path.split("/").filter(Boolean);
    const action = parts.length === 1 ? "create" : parts[2] || "get";
    const input = { ...body, code: parts[1] };
    url = config.rpcUrl;
    options = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: config.publishableKey,
      },
      body: JSON.stringify({
        command: action,
        input,
        credential: token || body?.token || "",
      }),
    };
  } else {
    url = new URL(config.apiBase.replace(/\/$/, "") + path, document.baseURI);
    options = {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    };
  }
  let response;
  try {
    response = await fetch(url, {
      ...options,
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });
  } catch {
    throw new GameError(
      "We couldn’t reach your game. You can play together on this device.",
      0,
    );
  }
  let result;
  try {
    result = await response.json();
  } catch {
    throw new GameError(
      "Our game table is taking a moment. You can play on this device.",
      0,
    );
  }
  if (!response.ok || result.error)
    throw new GameError(
      result.message || "Please try that again.",
      result.status || response.status,
    );
  return result;
}
