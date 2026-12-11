import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { isPublicAddress, parseHttpUrl } from "./url-security.js";

const MAX_HTML_BYTES = 1_000_000;
const MAX_REDIRECTS = 3;
const REQUEST_TIMEOUT_MS = 8_000;

export class MetadataFetchError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = "MetadataFetchError";
    this.status = status;
  }
}

export async function resolvePublicAddress(url, resolve = lookup) {
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const addressType = net.isIP(hostname);
  let addresses;

  if (addressType) {
    addresses = [{ address: hostname, family: addressType }];
  } else {
    try {
      addresses = await resolve(hostname, { all: true, verbatim: true });
    } catch {
      throw new MetadataFetchError("Could not resolve the website hostname.", 400);
    }
  }

  if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw new MetadataFetchError("Only public websites can be checked.", 400);
  }

  return addresses[0];
}

function requestHtml(url, address, signal) {
  return new Promise((resolve, reject) => {
    const hostname = url.hostname.replace(/^\[|\]$/g, "");
    const transport = url.protocol === "https:" ? https : http;
    const req = transport.request(
      {
        hostname,
        port: url.port || undefined,
        path: `${url.pathname}${url.search}`,
        method: "GET",
        headers: {
          Accept: "text/html,application/xhtml+xml",
          "Accept-Encoding": "identity",
          Host: url.host,
          "User-Agent": "FantazWebToolbox-MetadataPreview/1.0",
        },
        agent: false,
        servername: net.isIP(hostname) ? undefined : hostname,
        lookup: (_requestedHostname, options, callback) => {
          const pinned = { address: address.address, family: address.family || net.isIP(address.address) };
          if (options?.all) {
            callback(null, [pinned]);
          } else {
            callback(null, pinned.address, pinned.family);
          }
        },
      },
      (response) => {
        const status = response.statusCode ?? 0;
        const location = response.headers.location;
        if ([301, 302, 303, 307, 308].includes(status) && location) {
          response.resume();
          resolve({ redirect: location });
          return;
        }

        if (status < 200 || status >= 300) {
          response.resume();
          reject(new MetadataFetchError(`The website responded with status ${status}.`));
          return;
        }

        const contentType = response.headers["content-type"]?.toLowerCase() ?? "";
        if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) {
          response.resume();
          reject(new MetadataFetchError("The URL did not return an HTML page."));
          return;
        }

        const declaredLength = Number(response.headers["content-length"]);
        if (Number.isFinite(declaredLength) && declaredLength > MAX_HTML_BYTES) {
          response.destroy();
          reject(new MetadataFetchError("The HTML page is too large to inspect.", 413));
          return;
        }

        const chunks = [];
        let totalBytes = 0;
        response.on("data", (chunk) => {
          totalBytes += chunk.length;
          if (totalBytes > MAX_HTML_BYTES) {
            response.destroy(new MetadataFetchError("The HTML page is too large to inspect.", 413));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => {
          resolve({ html: Buffer.concat(chunks).toString("utf8") });
        });
        response.on("error", reject);
      },
    );

    const abortRequest = () => {
      req.destroy(signal.reason instanceof Error ? signal.reason : new Error("Request cancelled."));
    };
    const removeAbortListener = () => signal.removeEventListener("abort", abortRequest);

    signal.addEventListener("abort", abortRequest, { once: true });
    req.once("close", removeAbortListener);
    req.setTimeout(REQUEST_TIMEOUT_MS, () => {
      req.destroy(new MetadataFetchError("The website took too long to respond.", 504));
    });
    req.once("error", reject);
    if (signal.aborted) abortRequest();
    else req.end();
  });
}

function decodeEntities(value) {
  const named = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    quot: '"',
  };

  return value.replace(/&(#x[\da-f]+|#\d+|amp|apos|gt|lt|quot);/gi, (entity, value) => {
    const lower = value.toLowerCase();
    if (lower in named) return named[lower];

    const codePoint = lower.startsWith("#x")
      ? Number.parseInt(lower.slice(2), 16)
      : Number.parseInt(lower.slice(1), 10);
    return Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
      ? String.fromCodePoint(codePoint)
      : entity;
  });
}

function readAttribute(tag, attribute) {
  const expression = new RegExp(
    `\\b${attribute}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\\x60]+))`,
    "i",
  );
  const match = tag.match(expression);
  return decodeEntities(match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim();
}

function makeAbsoluteHttpUrl(value, baseUrl) {
  if (!value) return "";
  try {
    const url = new URL(value, baseUrl);
    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.username ||
      url.password
    ) {
      return "";
    }
    return url.href;
  } catch {
    return "";
  }
}

export function extractPageMetadata(html, pageUrl) {
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const getMeta = (key, attribute = "property") =>
    metaTags
      .map((tag) => ({
        key: readAttribute(tag, attribute).toLowerCase(),
        content: readAttribute(tag, "content"),
      }))
      .find((meta) => meta.key === key)?.content ?? "";

  const titleTag = html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1] ?? "";
  const titleFromHtml = decodeEntities(titleTag.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ")).trim();
  const title = getMeta("og:title") || getMeta("twitter:title", "name") || titleFromHtml;
  const description =
    getMeta("og:description") ||
    getMeta("twitter:description", "name") ||
    getMeta("description", "name");
  const image =
    getMeta("og:image") ||
    getMeta("twitter:image", "name") ||
    getMeta("twitter:image:src", "name");
  const linkCanonical =
    html.match(/<link\b[^>]*>/gi)
      ?.map((tag) => ({
        rel: readAttribute(tag, "rel").toLowerCase().split(/\s+/),
        href: readAttribute(tag, "href"),
      }))
      .find((link) => link.rel.includes("canonical"))?.href ?? "";

  const metaCanonical = getMeta("og:url") || linkCanonical;
  return {
    title,
    description,
    imageUrl: makeAbsoluteHttpUrl(image, pageUrl),
    siteName: getMeta("og:site_name") || new URL(pageUrl).hostname,
    canonicalUrl: makeAbsoluteHttpUrl(metaCanonical, pageUrl) || pageUrl,
  };
}

export async function fetchPageMetadata(input, { signal, resolve = lookup } = {}) {
  const parsedUrl = parseHttpUrl(input);
  if (!parsedUrl || input.length > 2_048) {
    throw new MetadataFetchError("Enter a valid HTTP(S) website URL.", 400);
  }

  let currentUrl = parsedUrl;
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
    if (signal?.aborted) {
      throw signal.reason instanceof Error ? signal.reason : new Error("Request cancelled.");
    }

    const address = await resolvePublicAddress(currentUrl, resolve);
    const response = await requestHtml(currentUrl, address, signal ?? new AbortController().signal);
    if (response.redirect) {
      if (redirects === MAX_REDIRECTS) {
        throw new MetadataFetchError("The website redirected too many times.");
      }

      let destination;
      try {
        destination = new URL(response.redirect, currentUrl);
      } catch {
        throw new MetadataFetchError("The website returned an invalid redirect.");
      }
      const validatedDestination = parseHttpUrl(destination.href);
      if (!validatedDestination) {
        throw new MetadataFetchError("The website redirected to an unsupported URL.", 400);
      }
      currentUrl = validatedDestination;
      continue;
    }

    return {
      pageUrl: currentUrl.href,
      ...extractPageMetadata(response.html, currentUrl.href),
    };
  }

  throw new MetadataFetchError("The website redirected too many times.");
}
