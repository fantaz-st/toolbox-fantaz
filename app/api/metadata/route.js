import { randomUUID } from "node:crypto";
import net from "node:net";
import { checkRateLimit } from "../../../lib/rate-limit.js";
import { fetchPageMetadata, MetadataFetchError } from "../../../lib/metadata-fetch.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function responseError(message, status, requestId, headers = {}) {
  return Response.json(
    { error: message },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
        ...headers,
      },
    },
  );
}

export async function GET(request) {
  const requestId = randomUUID();
  const trustedProxy =
    process.env.TRUST_PROXY_IP_HEADERS === "true" || process.env.VERCEL === "1";
  const suppliedIp = trustedProxy
    ? request.headers.get("cf-connecting-ip") ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    : null;
  const ip = suppliedIp && net.isIP(suppliedIp) ? suppliedIp : "unknown";

  try {
    const rateLimit = await checkRateLimit(`metadata:${ip}`);
    if (rateLimit.limited) {
      return responseError("Too many metadata requests. Please wait and try again.", 429, requestId, {
        "Retry-After": String(rateLimit.retryAfter),
      });
    }
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        event: "metadata.rate_limit_unavailable",
        requestId,
        message: error instanceof Error ? error.message : "Rate limiter unavailable.",
      }),
    );
    return responseError(
      "Request protection is temporarily unavailable. Please try again.",
      503,
      requestId,
      { "Retry-After": "5" },
    );
  }

  const input = new URL(request.url).searchParams.get("url");
  if (!input) {
    return responseError("Enter a website URL to preview.", 400, requestId);
  }

  const timeoutSignal = AbortSignal.timeout(12_000);
  const signal = AbortSignal.any([request.signal, timeoutSignal]);
  try {
    const metadata = await fetchPageMetadata(input, { signal });
    return Response.json(metadata, {
      headers: {
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
      },
    });
  } catch (error) {
    const timedOut = timeoutSignal.aborted;
    const status = timedOut ? 504 : error instanceof MetadataFetchError ? error.status : 502;
    const message = timedOut
      ? "The website took too long to respond."
      : error instanceof MetadataFetchError
        ? error.message
        : "Could not read metadata from that website.";

    console.warn(
      JSON.stringify({
        level: "warn",
        event: "metadata.fetch_failed",
        requestId,
        status,
        message,
      }),
    );
    return responseError(message, status, requestId);
  }
}
