import test from "node:test";
import assert from "node:assert/strict";
import {
  isPublicAddress,
  isPublicHttpUrl,
  parseHttpUrl,
} from "../lib/url-security.js";

test("classifies common private and reserved IPv4 ranges", () => {
  for (const address of [
    "10.0.0.1",
    "100.64.0.1",
    "127.0.0.1",
    "169.254.1.1",
    "172.20.0.1",
    "192.0.2.1",
    "192.168.1.1",
    "198.51.100.2",
    "203.0.113.1",
    "224.0.0.1",
  ]) {
    assert.equal(isPublicAddress(address), false, `${address} should not be public`);
  }
  assert.equal(isPublicAddress("104.18.42.163"), true);
  assert.equal(isPublicAddress("172.64.145.93"), true);
});

test("blocks private, mapped-private, and non-global IPv6 addresses", () => {
  for (const address of [
    "::",
    "::1",
    "fc00::1",
    "fd12::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "2001:db8::1",
    "2001:1::1",
  ]) {
    assert.equal(isPublicAddress(address), false, `${address} should not be public`);
  }
  assert.equal(isPublicAddress("2606:4700:4700::1111"), true);
});

test("only accepts credential-free HTTP(S) URLs", () => {
  assert.equal(parseHttpUrl("shopify.com")?.protocol, "https:");
  assert.equal(parseHttpUrl("https://user:pass@example.com"), null);
  assert.equal(parseHttpUrl("file:///etc/passwd"), null);
});

test("rejects DNS answers containing any non-public address", async () => {
  const mixedResolver = async () => [
    { address: "104.18.42.163" },
    { address: "127.0.0.1" },
  ];
  assert.equal(await isPublicHttpUrl("https://example.com", mixedResolver), false);

  const publicResolver = async () => [{ address: "104.18.42.163" }];
  assert.equal(await isPublicHttpUrl("https://example.com", publicResolver), true);
});

test("resolves hostnames on each check instead of trusting a stale DNS result", async () => {
  let resolutions = 0;
  const resolver = async () => {
    resolutions += 1;
    return [{ address: "104.18.42.163" }];
  };

  await isPublicHttpUrl("https://example.com", resolver);
  await isPublicHttpUrl("https://example.com", resolver);
  assert.equal(resolutions, 2);
});
