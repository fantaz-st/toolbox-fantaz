import test from "node:test";
import assert from "node:assert/strict";
import { GET as getScreenshot } from "../app/api/screenshot/route.js";
import { GET as getHealth } from "../app/api/health/route.js";

test("health endpoint returns an uncached healthy response", async () => {
  const response = getHealth();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("screenshot API rejects a loopback destination", async () => {
  const response = await getScreenshot(
    new Request("http://localhost/api/screenshot?url=http%3A%2F%2F127.0.0.1"),
  );
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /Public http\(s\) URLs only/);
});

test("screenshot API validates device and custom viewport options", async () => {
  const invalidDevice = await getScreenshot(
    new Request("http://localhost/api/screenshot?url=https%3A%2F%2Fexample.com&device=unknown"),
  );
  assert.equal(invalidDevice.status, 400);

  const invalidHeight = await getScreenshot(
    new Request("http://localhost/api/screenshot?url=https%3A%2F%2Fexample.com&device=custom&width=800&height=250"),
  );
  assert.equal(invalidHeight.status, 400);

  const omittedHeight = await getScreenshot(
    new Request("http://localhost/api/screenshot?url=http%3A%2F%2F127.0.0.1&device=custom&width=800&height="),
  );
  assert.equal(omittedHeight.status, 400);
  assert.match((await omittedHeight.json()).error, /Public http\(s\) URLs only/);
});

test("screenshot API recognizes the requested device presets", async () => {
  for (const device of ["samsung-s26-ultra", "iphone-18-pro", "iphone-18-pro-max"]) {
    const response = await getScreenshot(
      new Request(
        `http://localhost/api/screenshot?url=http%3A%2F%2F127.0.0.1&device=${device}`,
      ),
    );
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /Public http\(s\) URLs only/);
  }
});
