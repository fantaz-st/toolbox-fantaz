import puppeteer, { KnownDevices } from "puppeteer";
import { randomUUID } from "node:crypto";
import net from "node:net";
import { checkRateLimit } from "../../../lib/rate-limit.js";
import { isPublicHttpUrl, parseHttpUrl } from "../../../lib/url-security.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Reuse one browser across requests instead of launching Chrome every time.
let browserPromise = null;
let activeCaptures = 0;
const MAX_ACTIVE_CAPTURES = 2;
const MAX_PAGE_HEIGHT_PX = 60_000;
const MAX_CAPTURE_PIXELS = 60_000_000;
const MAX_SCREENSHOT_BYTES = 20 * 1024 * 1024;
const iphone18Pro = {
  ...KnownDevices["iPhone 17 Pro"],
  name: "iPhone 18 Pro",
  viewport: {
    ...KnownDevices["iPhone 17 Pro"].viewport,
    width: 402,
    height: 874,
    deviceScaleFactor: 3,
  },
};
const iphone18ProMax = {
  ...KnownDevices["iPhone 17 Pro Max"],
  name: "iPhone 18 Pro Max",
  viewport: {
    ...KnownDevices["iPhone 17 Pro Max"].viewport,
    width: 440,
    height: 956,
    deviceScaleFactor: 3,
  },
};
const samsungS26Ultra = {
  name: "Samsung Galaxy S26 Ultra",
  userAgent:
    "Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 (KHTML, like Gecko) " +
    "Chrome/{{CHROME_VERSION}} Mobile Safari/537.36",
  viewport: {
    width: 412,
    height: 892,
    deviceScaleFactor: 3.5,
    isMobile: true,
    hasTouch: true,
    isLandscape: false,
  },
};
const DEVICE_PRESETS = {
  "iphone-15-pro": KnownDevices["iPhone 15 Pro"],
  "pixel-5": KnownDevices["Pixel 5"],
  "ipad-pro-11": KnownDevices["iPad Pro 11"],
  "samsung-s26-ultra": samsungS26Ultra,
  "iphone-18-pro": iphone18Pro,
  "iphone-18-pro-max": iphone18ProMax,
};

function getBrowser() {
  if (!browserPromise) {
    browserPromise = puppeteer
      .launch({
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
        ],
      })
      .then((browser) => {
        browser.on("disconnected", () => (browserPromise = null));
        return browser;
      })
      .catch((err) => {
        browserPromise = null;
        throw err;
      });
  }
  return browserPromise;
}

async function closeBrowser() {
  if (!browserPromise) return;
  try {
    const browser = await browserPromise;
    await browser.close();
  } catch (error) {
    console.warn(
      JSON.stringify({
        level: "warn",
        event: "browser.close_failed",
        message: error instanceof Error ? error.message : "Unknown browser shutdown error.",
      }),
    );
  } finally {
    browserPromise = null;
  }
}

if (typeof process !== "undefined") {
  process.once("SIGTERM", closeBrowser);
  process.once("SIGINT", closeBrowser);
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

  let rateLimit;
  try {
    rateLimit = await checkRateLimit(ip);
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        event: "rate_limit.unavailable",
        requestId,
        message: error instanceof Error ? error.message : "Rate limiter unavailable.",
      }),
    );
    return Response.json(
      { error: "Request protection is temporarily unavailable. Please try again." },
      { status: 503, headers: { "Retry-After": "5", "X-Request-Id": requestId } },
    );
  }
  if (rateLimit.limited) {
    return Response.json(
      { error: "Too many screenshot requests. Please wait and try again." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfter),
          "X-Request-Id": requestId,
        },
      },
    );
  }

  if (activeCaptures >= MAX_ACTIVE_CAPTURES) {
    return Response.json(
      { error: "The screenshot service is busy. Try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": "5", "X-Request-Id": requestId },
      },
    );
  }

  const input = new URL(request.url).searchParams.get("url");
  const requestUrl = new URL(request.url);
  const device = requestUrl.searchParams.get("device") ?? "desktop";
  let width = Number(requestUrl.searchParams.get("width") ?? "1440");
  const requestedHeight = requestUrl.searchParams.get("height");
  let height =
    requestedHeight === null || requestedHeight.trim() === "" ? 900 : Number(requestedHeight);
  const devicePreset = DEVICE_PRESETS[device];
  if (device !== "desktop" && device !== "custom" && !devicePreset) {
    return Response.json({ error: "Select a supported device preset." }, { status: 400 });
  }
  if (devicePreset) {
    width = devicePreset.viewport.width;
    height = devicePreset.viewport.height;
  }
  const format = requestUrl.searchParams.get("format") === "jpeg" ? "jpeg" : "png";
  const fullPage = requestUrl.searchParams.get("fullPage") !== "false";
  if (!Number.isInteger(width) || width < 320 || width > 1920) {
    return Response.json({ error: "Viewport width must be between 320 and 1920 px." }, { status: 400 });
  }
  if (!Number.isInteger(height) || height < 320 || height > 2160) {
    return Response.json({ error: "Viewport height must be between 320 and 2160 px." }, { status: 400 });
  }
  const url = parseHttpUrl(input);
  if (!url) {
    return Response.json({ error: "Enter a valid http(s) URL." }, { status: 400 });
  }
  activeCaptures += 1;
  let page = null;
  const startedAt = Date.now();
  let pageHeight = 900;
  const closePageOnAbort = () => {
    page?.close().catch((error) => {
      console.warn(
        JSON.stringify({
          level: "warn",
          event: "screenshot.cancel_cleanup_failed",
          requestId,
          message: error instanceof Error ? error.message : "Unknown page cleanup error.",
        }),
      );
    });
  };
  request.signal.addEventListener("abort", closePageOnAbort, { once: true });

  try {
    if (!(await isPublicHttpUrl(input))) {
      return Response.json(
        {
          error: "This URL is not allowed. Public http(s) URLs only.",
          requestId,
        },
        { status: 400, headers: { "X-Request-Id": requestId } },
      );
    }

    const browser = await getBrowser();
    page = await browser.newPage();
    page.setDefaultTimeout(30_000);
    page.setDefaultNavigationTimeout(30_000);
    const deviceScaleFactor = devicePreset?.viewport.deviceScaleFactor ?? 1;
    if (devicePreset) {
      let profile = devicePreset;
      if (device === "samsung-s26-ultra") {
        const chromeVersion = (await browser.version()).match(/(?:Headless)?Chrome\/([\d.]+)/)?.[1];
        if (!chromeVersion) {
          throw new Error("Could not determine Chromium version for Android emulation.");
        }
        profile = {
          ...devicePreset,
          userAgent: devicePreset.userAgent.replace("{{CHROME_VERSION}}", chromeVersion),
        };
      }
      await page.emulate(profile);
    } else {
      await page.setViewport({
        width,
        height,
        deviceScaleFactor,
        isMobile: false,
        hasTouch: false,
      });
    }
    await page.setRequestInterception(true);
    page.on("request", async (navigationRequest) => {
      const requestedUrl = navigationRequest.url();
      if (/^https?:\/\//i.test(requestedUrl)) {
        const safe = await isPublicHttpUrl(requestedUrl);
        if (!safe) {
          await navigationRequest.abort("blockedbyclient").catch(() => {});
          return;
        }
      }
      await navigationRequest.continue().catch(() => {});
    });
    await page.goto(url.href, { waitUntil: "networkidle2", timeout: 30_000 });
    await page.evaluate(async () => {
      if (document.fonts) {
        await Promise.race([
          document.fonts.ready,
          new Promise((resolve) => setTimeout(resolve, 2_000)),
        ]);
      }
      await Promise.race([
        Promise.all(
          Array.from(document.images)
            .filter((image) => !image.complete)
            .map(
              (image) =>
                new Promise((resolve) => {
                  image.addEventListener("load", resolve, { once: true });
                  image.addEventListener("error", resolve, { once: true });
                }),
            ),
        ),
        new Promise((resolve) => setTimeout(resolve, 5_000)),
      ]);
    });

    await page.evaluate(async ({ shouldScanPage, maxPageHeight }) => {
      const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      if (shouldScanPage) {
        const step = Math.max(300, Math.floor(window.innerHeight * 0.75));
        let y = 0;
        while (y < document.documentElement.scrollHeight && y < maxPageHeight) {
          window.scrollTo(0, y);
          await delay(250);
          y += step;
        }
        window.scrollTo(0, document.documentElement.scrollHeight);
        await delay(500);
        window.scrollTo(0, 0);
      }

      const runningAnimations = document
        .getAnimations({ subtree: true })
        .filter(
          (animation) =>
            animation.playState === "running" &&
            animation.effect?.getTiming().iterations !== Infinity,
        );
      await Promise.race([
        Promise.all(runningAnimations.map((animation) => animation.finished.catch(() => {}))),
        delay(2_000),
      ]);
      await Promise.race([
        Promise.all(
          Array.from(document.images)
            .filter((image) => !image.complete)
            .map(
              (image) =>
                new Promise((resolve) => {
                  image.addEventListener("load", resolve, { once: true });
                  image.addEventListener("error", resolve, { once: true });
                }),
            ),
        ),
        delay(5_000),
      ]);
      await delay(250);
    }, { shouldScanPage: fullPage, maxPageHeight: MAX_PAGE_HEIGHT_PX });

    if (fullPage) {
      pageHeight = await page.evaluate(() =>
        Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0),
      );
      if (pageHeight > MAX_PAGE_HEIGHT_PX) {
        return Response.json(
          {
            error: `This page is too tall to capture in full (maximum ${MAX_PAGE_HEIGHT_PX.toLocaleString()} px).`,
            requestId,
          },
          { status: 413, headers: { "X-Request-Id": requestId } },
        );
      }
      if (width * pageHeight * deviceScaleFactor > MAX_CAPTURE_PIXELS) {
        return Response.json(
          {
            error: "This screenshot would exceed the capture size limit. Try a narrower viewport.",
            requestId,
          },
          { status: 413, headers: { "X-Request-Id": requestId } },
        );
      }
    } else if (width * height * deviceScaleFactor > MAX_CAPTURE_PIXELS) {
      return Response.json(
        { error: "This screenshot would exceed the capture size limit.", requestId },
        { status: 413, headers: { "X-Request-Id": requestId } },
      );
    }

    const image = await page.screenshot({
      fullPage,
      type: format,
      quality: format === "jpeg" ? 88 : undefined,
    });
    if (image.byteLength > MAX_SCREENSHOT_BYTES) {
      return Response.json(
        { error: "The generated screenshot is too large.", requestId },
        { status: 413, headers: { "X-Request-Id": requestId } },
      );
    }
    const filename = `${url.hostname}.${format === "jpeg" ? "jpg" : "png"}`;
    console.info(
      JSON.stringify({
        level: "info",
        event: "screenshot.completed",
        requestId,
        durationMs: Date.now() - startedAt,
        width,
        height,
        device,
        pageHeight,
        format,
        bytes: image.byteLength,
      }),
    );

    return new Response(Buffer.from(image), {
      headers: {
        "Content-Type": format === "jpeg" ? "image/jpeg" : "image/png",
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown capture failure.";
    console.error(
      JSON.stringify({
        level: "error",
        event: "screenshot.failed",
        requestId,
        durationMs: Date.now() - startedAt,
        errorName: err instanceof Error ? err.name : "UnknownError",
        message: message.replace(/https?:\/\/\S+/gi, "<url>"),
      }),
    );
    return Response.json(
      { error: "Screenshot failed. Please try again.", requestId },
      { status: 500, headers: { "X-Request-Id": requestId } },
    );
  } finally {
    request.signal.removeEventListener("abort", closePageOnAbort);
    await page?.close().catch((error) => {
      console.warn(
        JSON.stringify({
          level: "warn",
          event: "screenshot.page_close_failed",
          requestId,
          message: error instanceof Error ? error.message : "Unknown page cleanup error.",
        }),
      );
    });
    activeCaptures -= 1;
  }
}
