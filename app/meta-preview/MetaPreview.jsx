"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import classes from "./MetaPreview.module.css";

function escapeAttribute(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function getSafeHttpUrl(value) {
  if (!value.trim()) return "";
  try {
    const url = new URL(value);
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

function getHostname(value) {
  const safeUrl = getSafeHttpUrl(value);
  if (!safeUrl) return "";
  try {
    return new URL(safeUrl).hostname;
  } catch {
    return "";
  }
}

export default function MetaPreview() {
  const [pageUrl, setPageUrl] = useState("");
  const [canonicalUrl, setCanonicalUrl] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [siteName, setSiteName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const requestRef = useRef(null);
  const safeImageUrl = getSafeHttpUrl(imageUrl);
  const displayHost = getHostname(canonicalUrl || pageUrl) || "example.com";

  const metaSnippet = useMemo(() => {
    const tags = [];
    if (title) {
      tags.push(
        `<title>${escapeAttribute(title)}</title>`,
        `<meta property="og:title" content="${escapeAttribute(title)}">`,
        `<meta name="twitter:title" content="${escapeAttribute(title)}">`,
      );
    }
    if (description) {
      tags.push(
        `<meta name="description" content="${escapeAttribute(description)}">`,
        `<meta property="og:description" content="${escapeAttribute(description)}">`,
        `<meta name="twitter:description" content="${escapeAttribute(description)}">`,
      );
    }
    if (siteName) {
      tags.push(`<meta property="og:site_name" content="${escapeAttribute(siteName)}">`);
    }
    if (canonicalUrl || pageUrl) {
      tags.push(
        `<link rel="canonical" href="${escapeAttribute(canonicalUrl || pageUrl)}">`,
        `<meta property="og:url" content="${escapeAttribute(canonicalUrl || pageUrl)}">`,
      );
    }
    if (imageUrl) {
      tags.push(
        `<meta property="og:image" content="${escapeAttribute(imageUrl)}">`,
        `<meta name="twitter:image" content="${escapeAttribute(imageUrl)}">`,
      );
    }
    tags.push(
      `<meta property="og:type" content="website">`,
      `<meta name="twitter:card" content="${imageUrl ? "summary_large_image" : "summary"}">`,
    );
    return tags.join("\n");
  }, [canonicalUrl, description, imageUrl, pageUrl, siteName, title]);

  useEffect(() => {
    return () => requestRef.current?.abort();
  }, []);

  async function fetchMetadata(event) {
    event.preventDefault();
    if (!pageUrl.trim() || loading) return;

    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setError("");

    try {
      const query = new URLSearchParams({ url: pageUrl.trim() });
      const response = await fetch(`/api/metadata?${query}`, { signal: controller.signal });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? "Could not read page metadata.");

      setPageUrl(data.pageUrl ?? pageUrl.trim());
      setCanonicalUrl(data.canonicalUrl ?? "");
      setTitle(data.title ?? "");
      setDescription(data.description ?? "");
      setImageUrl(data.imageUrl ?? "");
      setSiteName(data.siteName ?? "");
    } catch (requestError) {
      if (requestError instanceof DOMException && requestError.name === "AbortError") return;
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not read page metadata.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function copyTags() {
    try {
      await navigator.clipboard.writeText(metaSnippet);
      setCopyMessage("Meta tags copied to clipboard.");
    } catch {
      setCopyMessage("Clipboard access failed. Select and copy the tags above.");
    }
  }

  return (
    <div className={classes.root}>
      <form className={classes.fetchForm} onSubmit={fetchMetadata}>
        <label className={classes.urlField}>
          Website URL
          <input
            type="text"
            inputMode="url"
            placeholder="https://example.com"
            value={pageUrl}
            onChange={(event) => setPageUrl(event.target.value)}
            disabled={loading}
            required
          />
        </label>
        <button type="submit" disabled={loading || !pageUrl.trim()}>
          {loading ? "Fetching…" : "Fetch metadata"}
        </button>
      </form>

      <p className={classes.hint}>
        Fetch a public page, or enter values below to build a preview manually.
      </p>
      <div aria-live="polite">
        {loading && <p className={classes.status}>Reading page metadata…</p>}
        {error && <p className={classes.error} role="alert">{error}</p>}
      </div>

      <div className={classes.fields} aria-label="Page metadata">
        <label className={classes.field}>
          Page title
          <input
            type="text"
            value={title}
            maxLength={200}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="A clear, descriptive page title"
          />
        </label>
        <label className={classes.field}>
          Site name
          <input
            type="text"
            value={siteName}
            maxLength={100}
            onChange={(event) => setSiteName(event.target.value)}
            placeholder="Your website"
          />
        </label>
        <label className={`${classes.field} ${classes.fullField}`}>
          Description
          <textarea
            value={description}
            maxLength={500}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="A short summary of this page"
            rows={3}
          />
          <span className={classes.characterCount}>{description.length}/500</span>
        </label>
        <label className={classes.field}>
          Canonical URL
          <input
            type="text"
            inputMode="url"
            value={canonicalUrl}
            onChange={(event) => setCanonicalUrl(event.target.value)}
            placeholder="https://example.com/page"
          />
        </label>
        <label className={classes.field}>
          Social image URL
          <input
            type="text"
            inputMode="url"
            value={imageUrl}
            onChange={(event) => setImageUrl(event.target.value)}
            placeholder="https://example.com/social-image.jpg"
          />
        </label>
      </div>

      <div className={classes.previews}>
        <section className={classes.previewSection} aria-labelledby="search-preview-heading">
          <h2 id="search-preview-heading">Search result preview</h2>
          <div className={classes.searchCard}>
            <p className={classes.searchHost}>{displayHost}</p>
            <h3>{title || "Your page title"}</h3>
            <p>{description || "Your page description will appear here."}</p>
          </div>
        </section>

        <section className={classes.previewSection} aria-labelledby="social-preview-heading">
          <h2 id="social-preview-heading">Open Graph preview</h2>
          <div className={classes.socialCard}>
            <div className={classes.socialImage}>
              {safeImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={safeImageUrl} alt="Social card preview" referrerPolicy="no-referrer" />
              ) : (
                <span>Social image preview</span>
              )}
            </div>
            <div className={classes.socialDetails}>
              <p>{displayHost}</p>
              <h3>{title || "Your page title"}</h3>
              <span>{description || "Your page description will appear here."}</span>
            </div>
          </div>
        </section>
      </div>

      <section className={classes.output} aria-labelledby="meta-output-heading">
        <div className={classes.outputHeading}>
          <h2 id="meta-output-heading">Generated meta tags</h2>
          <button type="button" onClick={copyTags} disabled={!metaSnippet}>
            Copy tags
          </button>
        </div>
        <pre>{metaSnippet || "Enter page details to generate metadata tags."}</pre>
        <p className={classes.copyMessage} aria-live="polite">{copyMessage}</p>
      </section>
    </div>
  );
}
