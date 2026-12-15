// The public key is intended for browsers. Room credentials, rules and hidden cards
// are protected by the transactional memory_command function, never by this key.
window.MEMORY_CONFIG = ["localhost", "127.0.0.1", "[::1]"].includes(
  location.hostname,
)
  ? { transport: "http", apiBase: "./api" }
  : {
      transport: "supabase",
      rpcUrl:
        "https://xkydfgunafxfuzsggmca.supabase.co/rest/v1/rpc/memory_command",
      publishableKey: "sb_publishable_Hn6Qc_n6DvgL03TiIKco8g_GZx2YdNO",
    };
