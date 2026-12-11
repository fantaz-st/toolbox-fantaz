"use client";

import { useEffect, useRef, useState } from "react";

const DEVICE_PRESETS = {
  desktop: { width: 1440, height: 900 },
  "samsung-s26-ultra": { width: 412, height: 892 },
  "iphone-15-pro": { width: 393, height: 659 },
  "iphone-18-pro": { width: 402, height: 874 },
  "iphone-18-pro-max": { width: 440, height: 956 },
  "pixel-5": { width: 393, height: 851 },
  "ipad-pro-11": { width: 834, height: 1194 },
};

export default function ScreenshotPage() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState("");
  const [image, setImage] = useState(null);
  const [device, setDevice] = useState("desktop");
  const [width, setWidth] = useState("1440");
  const [height, setHeight] = useState("900");
  const [format, setFormat] = useState("png");
  const [fullPage, setFullPage] = useState(true);
  const requestRef = useRef(null);
  const imageRef = useRef(null);
  const widthValue = Number(width);
  const heightValue = Number(height);
  const hasHeight = height.trim() !== "";
  const validViewport =
    Number.isInteger(widthValue) &&
    widthValue >= 320 &&
    widthValue <= 1920 &&
    (!hasHeight || (Number.isInteger(heightValue) && heightValue >= 320 && heightValue <= 2160));

  useEffect(() => {
    imageRef.current = image;
  }, [image]);

  useEffect(() => {
    return () => {
      requestRef.current?.abort();
      if (imageRef.current) URL.revokeObjectURL(imageRef.current.src);
    };
  }, []);

  async function capture(e) {
    e.preventDefault();
    if (!url.trim() || loading || !validViewport) return;

    setLoading(true);
    setError(null);
    setStatus("Opening the website…");
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    let didTimeout = false;
    const timeoutId = setTimeout(() => {
      didTimeout = true;
      controller.abort();
    }, 75_000);

    try {
      const params = new URLSearchParams({
        url: url.trim(),
        device,
        width,
        height,
        format,
        fullPage: String(fullPage),
      });
      const res = await fetch(`/api/screenshot?${params}`, {
        signal: controller.signal,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Screenshot failed.");
      }
      const blob = await res.blob();
      setStatus("Preparing preview…");
      const name =
        res.headers.get("Content-Disposition")?.match(/filename="(.+)"/)?.[1] ?? "screenshot.png";

      if (image) URL.revokeObjectURL(image.src);
      setImage({
        src: URL.createObjectURL(blob),
        name,
        alt: `Screenshot of ${url.trim()}`,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        if (didTimeout) {
          setError("Screenshot timed out. Try again with a simpler page.");
        }
        return;
      }
      setError(err instanceof Error ? err.message : "Screenshot failed.");
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
      setStatus("");
    }
  }

  function cancelCapture() {
    requestRef.current?.abort();
  }

  return (
    <main>
      <h1>Website screenshot</h1>

      <form onSubmit={capture}>
        <label className="sr-only" htmlFor="website-url">
          Website URL
        </label>
        <input
          id="website-url"
          type="text"
          inputMode="url"
          placeholder="https://example.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          autoFocus
        />
        <button type="submit" disabled={loading || !url.trim() || !validViewport}>
          {loading ? "Capturing…" : "Capture"}
        </button>
        {loading && (
          <button className="cancel" type="button" onClick={cancelCapture}>
            Cancel
          </button>
        )}
      </form>

      <div className="options" aria-label="Screenshot options">
        <label>
          Device
          <select
            value={device}
            onChange={(event) => {
              const nextDevice = event.target.value;
              setDevice(nextDevice);
              const preset = DEVICE_PRESETS[nextDevice];
              if (preset) {
                setWidth(String(preset.width));
                setHeight(String(preset.height));
              } else if (nextDevice === "custom") {
                setHeight("");
              }
            }}
            disabled={loading}
          >
            <option value="desktop">Desktop</option>
            <option value="samsung-s26-ultra">Samsung Galaxy S26 Ultra</option>
            <option value="iphone-15-pro">iPhone 15 Pro</option>
            <option value="iphone-18-pro">iPhone 18 Pro</option>
            <option value="iphone-18-pro-max">iPhone 18 Pro Max</option>
            <option value="pixel-5">Pixel 5</option>
            <option value="ipad-pro-11">iPad Pro 11</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        <label>
          Width (px)
          <input
            type="number"
            min="320"
            max="1920"
            step="1"
            required
            value={width}
            onChange={(event) => {
              setDevice("custom");
              setWidth(event.target.value);
            }}
            disabled={loading || device !== "custom"}
          />
        </label>
        <label>
          Height (px, optional)
          <input
            type="number"
            min="320"
            max="2160"
            step="1"
            value={height}
            onChange={(event) => {
              setDevice("custom");
              setHeight(event.target.value);
            }}
            disabled={loading || device !== "custom"}
          />
        </label>
        {device === "custom" && !validViewport && (
          <p className="field-error" role="alert">
            Enter a width from 320–1920 px and, optionally, a height from 320–2160 px.
          </p>
        )}
        <label>
          Format
          <select value={format} onChange={(event) => setFormat(event.target.value)} disabled={loading}>
            <option value="png">PNG</option>
            <option value="jpeg">JPEG</option>
          </select>
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={fullPage}
            onChange={(event) => setFullPage(event.target.checked)}
            disabled={loading}
          />
          Full page
        </label>
      </div>

      <div aria-live="polite" aria-atomic="true">
        {status && <p className="status">{status}</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </div>

      {image && (
        <section>
          <a className="download" href={image.src} download={image.name}>
            Download {image.name}
          </a>
          <div className="preview">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.src} alt={image.alt} />
          </div>
        </section>
      )}
    </main>
  );
}
