import test from "node:test";
import assert from "node:assert/strict";
import { GET as getMetadata } from "../app/api/metadata/route.js";
import {
  extractPageMetadata,
  resolvePublicAddress,
} from "../lib/metadata-fetch.js";

test("metadata extraction prefers Open Graph values and resolves relative URLs", () => {
  const metadata = extractPageMetadata(
    `<title>Fallback title</title>
      <meta content="Shared &amp; searched" property="og:title">
      <meta name="description" content="A page description">
      <meta content="../social.png" property="og:image">
      <meta property="og:site_name" content="Example Site">
      <link href="/canonical" rel="canonical">`,
    "https://example.com/posts/article",
  );

  assert.equal(metadata.title, "Shared & searched");
  assert.equal(metadata.description, "A page description");
  assert.equal(metadata.imageUrl, "https://example.com/social.png");
  assert.equal(metadata.siteName, "Example Site");
  assert.equal(metadata.canonicalUrl, "https://example.com/canonical");
});

test("metadata URL resolver rejects DNS results containing private addresses", async () => {
  const url = new URL("https://example.com");
  await assert.rejects(
    resolvePublicAddress(url, async () => [
      { address: "104.18.42.163", family: 4 },
      { address: "127.0.0.1", family: 4 },
    ]),
    /Only public websites can be checked/,
  );
});

test("metadata API rejects loopback URLs without fetching them", async () => {
  const response = await getMetadata(
    new Request("http://localhost/api/metadata?url=http%3A%2F%2F127.0.0.1"),
  );
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /Only public websites/);
});
