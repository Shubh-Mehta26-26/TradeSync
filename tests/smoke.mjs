import assert from "node:assert/strict";
import test from "node:test";

const origin = process.env.TRADESYNC_ORIGIN ?? "http://127.0.0.1:3000";

test("frontend, same-origin API and migrated database are reachable", async () => {
  for (const [path, status] of [
    ["/healthz", "ok"],
    ["/api/v1/health", "ok"],
    ["/api/v1/ready", "ready"],
  ]) {
    const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(5000) });
    assert.equal(response.status, 200, path);
    assert.deepEqual(await response.json(), { status });
  }

  const response = await fetch(origin, { signal: AbortSignal.timeout(5000) });
  assert.equal(response.status, 200);
  assert.match(await response.text(), /TradeSync/);
});
