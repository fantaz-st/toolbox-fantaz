import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryRateLimiter } from "../lib/rate-limit.js";

test("memory rate limiter enforces limit and resets after the window", () => {
  let time = 1_000;
  const check = createMemoryRateLimiter({
    limit: 2,
    windowMs: 1_000,
    now: () => time,
  });

  assert.equal(check("client").limited, false);
  assert.equal(check("client").limited, false);
  assert.deepEqual(check("client"), { limited: true, retryAfter: 1 });
  time += 1_000;
  assert.deepEqual(check("client"), { limited: false, retryAfter: 1 });
});
