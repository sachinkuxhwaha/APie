import crypto from "crypto";

/**
 * Strips query parameters and replaces dynamic IDs (numbers, UUIDs, Mongo ObjectIds)
 * with ":id" so metrics group cleanly per endpoint pattern.
 * Example: "/api/orders/672a9f1b2c3d4e5f6a7b8c9d/items/42?sort=asc" -> "/api/orders/:id/items/:id"
 */
export function normalizeRoute(rawUrl) {
  if (!rawUrl) return "/";

  // 1. Remove query string (everything after '?')
  const pathOnly = rawUrl.split("?")[0];

  // 2. Replace dynamic path segments
  const normalized = pathOnly
    .split("/")
    .map((segment) => {
      if (!segment) return segment;

      // Match pure integers (e.g., 123, 98765)
      if (/^\d+$/.test(segment)) {
        return ":id";
      }

      // Match MongoDB 24-char hex ObjectIds
      if (/^[a-fA-F0-9]{24}$/.test(segment)) {
        return ":id";
      }

      // Match standard UUIDs (v1-v5)
      if (
        /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
          segment,
        )
      ) {
        return ":id";
      }

      return segment;
    })
    .join("/");

  return normalized || "/";
}

/**
 * Creates a deterministic 12-char hash from an error's message and top stack frame
 * so identical crashes group together cleanly.
 */
export function createErrorFingerprint(message, stack) {
  const cleanMsg = (message || "Unknown Error").trim();
  // Grab the first line of the stack trace that mentions a file/line number
  const topFrame =
    (stack || "")
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line.startsWith("at ")) || "";

  const signature = `${cleanMsg}::${topFrame}`;
  return crypto
    .createHash("sha256")
    .update(signature)
    .digest("hex")
    .slice(0, 12);
}
