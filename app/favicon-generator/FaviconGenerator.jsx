"use client";

import { useEffect, useRef, useState } from "react";
import { createIco } from "../../lib/favicon.js";
import { createZip } from "../../lib/zip.js";
import classes from "./FaviconGenerator.module.css";

const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This image could not be opened."));
    image.src = source;
  });
}

async function renderPng(image, size, padding, transparent, backgroundColor) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not create an image canvas.");

  if (!transparent) {
    context.fillStyle = backgroundColor;
    context.fillRect(0, 0, size, size);
  }

  const inset = (size * padding) / 100;
  const available = size - inset * 2;
  const scale = Math.min(available / image.naturalWidth, available / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);

  const blob = await new Promise((resolve, reject) => {
    try {
      canvas.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error("Could not encode the icon image."));
      }, "image/png");
    } catch {
      reject(new Error("This image cannot be safely converted. Try a PNG or JPEG file."));
    }
  });
  return new Uint8Array(await blob.arrayBuffer());
}

function safeFilename(value) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "nextjs";
}

function makeManifest(name, shortName, themeColor, backgroundColor) {
  return JSON.stringify(
    {
      name: name.trim() || "My Next.js App",
      short_name: shortName.trim() || "My App",
      start_url: "/",
      display: "standalone",
      background_color: backgroundColor,
      theme_color: themeColor,
      icons: [
        {
          src: "/android-chrome-192x192.png",
          sizes: "192x192",
          type: "image/png",
        },
        {
          src: "/android-chrome-512x512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any maskable",
        },
      ],
    },
    null,
    2,
  );
}

function makeReadme() {
  return `Next.js App Router icons
=========================

Copy the contents of the app/ folder into your project's app/ folder.
Copy the contents of public/ into your project's public/ folder.

Next.js automatically detects app/favicon.ico, app/icon.png,
app/apple-icon.png, and app/manifest.webmanifest.

This bundle includes a multi-size favicon (16px and 32px), a 512px
Next.js app icon, a 180px Apple touch icon, and 192px/512px Android
icons for the web app manifest.
`;
}

export default function FaviconGenerator() {
  const [sourceFile, setSourceFile] = useState(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [appName, setAppName] = useState("My Next.js App");
  const [shortName, setShortName] = useState("My App");
  const [themeColor, setThemeColor] = useState("#3b82f6");
  const [backgroundColor, setBackgroundColor] = useState("#ffffff");
  const [transparent, setTransparent] = useState(true);
  const [padding, setPadding] = useState(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const requestRef = useRef(0);

  useEffect(() => {
    if (!sourceUrl) return undefined;
    return () => URL.revokeObjectURL(sourceUrl);
  }, [sourceUrl]);

  useEffect(() => {
    if (!previewUrl) return undefined;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function chooseFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setReady(false);
    if (!ACCEPTED_TYPES.has(file.type)) {
      setError("Choose a PNG, JPEG, WebP, or SVG image.");
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      setError("The source image must be 10 MB or smaller.");
      return;
    }

    setError("");
    setReady(false);
    setPreviewUrl("");
    setSourceFile(file);
    setSourceUrl(URL.createObjectURL(file));
  }

  async function generateBundle() {
    if (!sourceUrl || loading) return;
    const generationId = requestRef.current + 1;
    requestRef.current = generationId;
    setLoading(true);
    setError("");
    setReady(false);

    try {
      const image = await loadImage(sourceUrl);
      if (
        !image.naturalWidth ||
        !image.naturalHeight ||
        image.naturalWidth > 8_000 ||
        image.naturalHeight > 8_000 ||
        image.naturalWidth * image.naturalHeight > 40_000_000
      ) {
        throw new Error("The image dimensions are not supported.");
      }

      const png = async (size) =>
        renderPng(image, size, padding, transparent, backgroundColor);
      const [icon16, icon32, appIcon, appleIcon, android192, android512] = await Promise.all([
        png(16),
        png(32),
        png(512),
        png(180),
        png(192),
        png(512),
      ]);
      const ico = createIco([
        { size: 16, data: icon16 },
        { size: 32, data: icon32 },
      ]);
      const encoder = new TextEncoder();
      const manifest = makeManifest(appName, shortName, themeColor, transparent ? "#ffffff" : backgroundColor);
      const archive = createZip([
        { name: "app/favicon.ico", data: ico },
        { name: "app/icon.png", data: appIcon },
        { name: "app/apple-icon.png", data: appleIcon },
        { name: "app/manifest.webmanifest", data: encoder.encode(manifest) },
        { name: "public/android-chrome-192x192.png", data: android192 },
        { name: "public/android-chrome-512x512.png", data: android512 },
        { name: "README.txt", data: encoder.encode(makeReadme()) },
      ]);

      if (requestRef.current !== generationId) return;
      const archiveUrl = URL.createObjectURL(
        new Blob([archive], { type: "application/zip" }),
      );
      const link = document.createElement("a");
      link.href = archiveUrl;
      link.download = `${safeFilename(appName)}-nextjs-icons.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(archiveUrl), 1_000);

      const imagePreviewUrl = URL.createObjectURL(new Blob([appIcon], { type: "image/png" }));
      setPreviewUrl(imagePreviewUrl);
      setReady(true);
    } catch (generationError) {
      setError(
        generationError instanceof Error
          ? generationError.message
          : "Could not generate the icon files.",
      );
    } finally {
      if (requestRef.current === generationId) setLoading(false);
    }
  }

  return (
    <div className={classes.root}>
      <section className={classes.sourceSection} aria-labelledby="source-image-heading">
        <h2 id="source-image-heading">1. Choose a source image</h2>
        <label className={classes.upload}>
          <span>{sourceFile ? "Choose a different image" : "Choose image"}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={chooseFile}
            disabled={loading}
          />
        </label>
        <p className={classes.helpText}>
          PNG, JPEG, WebP, or SVG · 10 MB max. A square, high-resolution logo works best.
        </p>
        {sourceFile && <p className={classes.fileName}>{sourceFile.name}</p>}
      </section>

      <div className={classes.settingsGrid}>
        <section className={classes.settingsSection} aria-labelledby="appearance-heading">
          <h2 id="appearance-heading">2. Icon appearance</h2>
          <label className={classes.rangeField}>
            Image padding <span>{padding}%</span>
            <input
              type="range"
              min="0"
              max="30"
              value={padding}
              disabled={loading}
              onChange={(event) => {
                setPadding(Number(event.target.value));
                setReady(false);
              }}
            />
          </label>
          <label className={classes.checkbox}>
            <input
              type="checkbox"
              checked={transparent}
              disabled={loading}
              onChange={(event) => {
                setTransparent(event.target.checked);
                setReady(false);
              }}
            />
            Transparent background
          </label>
          <label className={classes.colorField}>
            Background color
            <input
              type="color"
              value={backgroundColor}
              disabled={transparent || loading}
              onChange={(event) => {
                setBackgroundColor(event.target.value);
                setReady(false);
              }}
            />
          </label>
        </section>

        <section className={classes.settingsSection} aria-labelledby="manifest-heading">
          <h2 id="manifest-heading">3. App manifest details</h2>
          <label className={classes.textField}>
            App name
            <input
              value={appName}
              maxLength={60}
              disabled={loading}
              onChange={(event) => {
                setAppName(event.target.value);
                setReady(false);
              }}
            />
          </label>
          <label className={classes.textField}>
            Short name
            <input
              value={shortName}
              maxLength={20}
              disabled={loading}
              onChange={(event) => {
                setShortName(event.target.value);
                setReady(false);
              }}
            />
          </label>
          <label className={classes.colorField}>
            Theme color
            <input
              type="color"
              value={themeColor}
              disabled={loading}
              onChange={(event) => {
                setThemeColor(event.target.value);
                setReady(false);
              }}
            />
          </label>
        </section>
      </div>

      <section className={classes.outputSection} aria-labelledby="generate-heading">
        <div className={classes.outputHeader}>
          <div>
            <h2 id="generate-heading">4. Generate Next.js assets</h2>
            <p className={classes.helpText}>
              Downloads a ZIP with App Router icons, a web manifest, and setup instructions.
            </p>
          </div>
          <button type="button" onClick={generateBundle} disabled={!sourceUrl || loading}>
            {loading ? "Generating…" : "Download icon bundle"}
          </button>
        </div>

        <div className={classes.assetList}>
          <code>app/favicon.ico</code>
          <code>app/icon.png</code>
          <code>app/apple-icon.png</code>
          <code>app/manifest.webmanifest</code>
          <code>public/android-chrome-192x192.png</code>
          <code>public/android-chrome-512x512.png</code>
        </div>

        <div className={classes.previewRow}>
          {previewUrl ? (
            <div className={classes.generatedPreview}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt="Generated Next.js app icon preview" />
              <span>{ready ? "Bundle downloaded" : "Preview from last generation"}</span>
            </div>
          ) : sourceUrl ? (
            <div className={classes.generatedPreview}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sourceUrl} alt="Selected source image" />
              <span>Source image</span>
            </div>
          ) : (
            <p className={classes.emptyPreview}>Choose an image to preview it here.</p>
          )}
        </div>
        <div aria-live="polite">
          {error && <p className={classes.error} role="alert">{error}</p>}
          {ready && <p className={classes.success}>Your Next.js icon bundle is ready.</p>}
        </div>
      </section>
    </div>
  );
}
