import assert from "node:assert/strict";
import test from "node:test";

const origin = process.env.TRADESYNC_ORIGIN ?? "http://127.0.0.1:3002";

test("Two independent partner sessions complete onboarding, trading, approvals, and reconciliation", async () => {
  const nonce = Math.random().toString(36).substring(2, 8);
  const emailA = `partner_a_${nonce}@example.com`;
  const emailB = `partner_b_${nonce}@example.com`;

  // 1. Session A: Register Partner A
  const regA = await fetch(`${origin}/api/v1/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: emailA, password: "Password123!", display_name: "Partner A" }),
  });
  assert.equal(regA.status, 201);
  const dataA = await regA.json();
  const tokenA = dataA.session_token;
  const userAId = dataA.user.id;
  const headersA = { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` };

  // 2. Session B: Register Partner B
  const regB = await fetch(`${origin}/api/v1/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: emailB, password: "Password123!", display_name: "Partner B" }),
  });
  assert.equal(regB.status, 201);
  const dataB = await regB.json();
  const tokenB = dataB.session_token;
  const userBId = dataB.user.id;
  const headersB = { "Content-Type": "application/json", Authorization: `Bearer ${tokenB}` };

  // 3. Partner A creates partnership
  const partRes = await fetch(`${origin}/api/v1/partnerships`, {
    method: "POST",
    headers: headersA,
    body: JSON.stringify({
      name: `E2E Partnership ${nonce}`,
      currency: "INR",
      timezone: "Asia/Kolkata",
      start_date: "2026-04-01",
      capital_a: 5000,
      capital_b: 5000,
      ratio_a: 0.5,
      ratio_b: 0.5,
    }),
  });
  assert.equal(partRes.status, 201);
  const partData = await partRes.json();
  const partId = partData.id;

  // 4. Partner A invites Partner B
  const invRes = await fetch(`${origin}/api/v1/partnerships/${partId}/invitations`, {
    method: "POST",
    headers: headersA,
    body: JSON.stringify({ email: emailB }),
  });
  assert.equal(invRes.status, 200);
  const invData = await invRes.json();
  const invToken = invData.invitation_token;

  // 5. Partner B accepts invitation
  const acceptRes = await fetch(`${origin}/api/v1/partnerships/invitations/accept`, {
    method: "POST",
    headers: headersB,
    body: JSON.stringify({ token: invToken }),
  });
  assert.equal(acceptRes.status, 200);

  // 6. Partner B confirms opening agreement
  const confRes = await fetch(`${origin}/api/v1/partnerships/${partId}/agreement/confirm`, {
    method: "POST",
    headers: headersB,
  });
  assert.equal(confRes.status, 200);

  // 7. Check Dashboard: Opening
  const dash1Res = await fetch(`${origin}/api/v1/partnerships/${partId}/dashboard`, { headers: headersA });
  const dash1 = await dash1Res.json();
  assert.equal(dash1.recorded_equity, "10000.00");
  assert.equal(dash1.net_pnl, "0.00");
  const b1 = Object.fromEntries(dash1.partner_balances.map((p) => [p.user_id, p.balance]));
  assert.equal(b1[userAId], "5000.00");
  assert.equal(b1[userBId], "5000.00");

  // 8. Day 1: Profit 1000, charges 50 => Net 950
  const d1Res = await fetch(`${origin}/api/v1/partnerships/${partId}/daily-pnl/quick`, {
    method: "POST",
    headers: headersA,
    body: JSON.stringify({
      trading_date: "2026-04-02",
      gross_profit: 1000,
      gross_loss: 0,
      charges: 50,
    }),
  });
  assert.equal(d1Res.status, 201);

  // Self approval forbidden
  const appListRes = await fetch(`${origin}/api/v1/partnerships/${partId}/approvals`, { headers: headersA });
  const appList = await appListRes.json();
  const app1Id = appList[0].id;
  const selfApp = await fetch(`${origin}/api/v1/partnerships/${partId}/approvals/${app1Id}/approve`, {
    method: "POST",
    headers: headersA,
  });
  assert.equal(selfApp.status, 403);

  // Partner B approves Day 1
  const app1Res = await fetch(`${origin}/api/v1/partnerships/${partId}/approvals/${app1Id}/approve`, {
    method: "POST",
    headers: headersB,
  });
  assert.equal(app1Res.status, 200);

  // Check Day 1 Balances
  const dash2Res = await fetch(`${origin}/api/v1/partnerships/${partId}/dashboard`, { headers: headersA });
  const dash2 = await dash2Res.json();
  assert.equal(dash2.recorded_equity, "10950.00");
  assert.equal(dash2.net_pnl, "950.00");
  const b2 = Object.fromEntries(dash2.partner_balances.map((p) => [p.user_id, p.balance]));
  assert.equal(b2[userAId], "5475.00");
  assert.equal(b2[userBId], "5475.00");

  // 9. Day 2: Loss 400, charges 20 => Net -420
  await fetch(`${origin}/api/v1/partnerships/${partId}/daily-pnl/quick`, {
    method: "POST",
    headers: headersB,
    body: JSON.stringify({
      trading_date: "2026-04-03",
      gross_profit: 0,
      gross_loss: 400,
      charges: 20,
    }),
  });
  const appList2Res = await fetch(`${origin}/api/v1/partnerships/${partId}/approvals`, { headers: headersA });
  const appList2 = await appList2Res.json();
  const app2Id = appList2[0].id;
  // Partner A approves Day 2
  await fetch(`${origin}/api/v1/partnerships/${partId}/approvals/${app2Id}/approve`, {
    method: "POST",
    headers: headersA,
  });

  // Check Day 2 Balances
  const dash3Res = await fetch(`${origin}/api/v1/partnerships/${partId}/dashboard`, { headers: headersA });
  const dash3 = await dash3Res.json();
  assert.equal(dash3.recorded_equity, "10530.00");
  const b3 = Object.fromEntries(dash3.partner_balances.map((p) => [p.user_id, p.balance]));
  assert.equal(b3[userAId], "5265.00");
  assert.equal(b3[userBId], "5265.00");

  // 10. Partner A withdraws 500
  await fetch(`${origin}/api/v1/partnerships/${partId}/capital`, {
    method: "POST",
    headers: headersA,
    body: JSON.stringify({
      member_id: userAId,
      kind: "WITHDRAWAL",
      amount: 500,
      transaction_date: "2026-04-04",
    }),
  });
  const appList3Res = await fetch(`${origin}/api/v1/partnerships/${partId}/approvals`, { headers: headersB });
  const appList3 = await appList3Res.json();
  const app3Id = appList3[0].id;
  // Partner B approves withdrawal
  await fetch(`${origin}/api/v1/partnerships/${partId}/approvals/${app3Id}/approve`, {
    method: "POST",
    headers: headersB,
  });

  // 11. Final Balances Verification
  const dashFinalRes = await fetch(`${origin}/api/v1/partnerships/${partId}/dashboard`, { headers: headersA });
  const dashFinal = await dashFinalRes.json();
  assert.equal(dashFinal.recorded_equity, "10030.00");
  assert.equal(dashFinal.gross_profit, "1000.00");
  assert.equal(dashFinal.gross_loss, "400.00");
  assert.equal(dashFinal.charges, "70.00");
  assert.equal(dashFinal.net_pnl, "530.00");
  assert.equal(dashFinal.withdrawals, "500.00");

  const bFinal = Object.fromEntries(dashFinal.partner_balances.map((p) => [p.user_id, p]));
  assert.equal(bFinal[userAId].balance, "4765.00");
  assert.equal(bFinal[userBId].balance, "5265.00");
  assert.equal(bFinal[userAId].allocated_net_pnl, "265.00");
  assert.equal(bFinal[userBId].allocated_net_pnl, "265.00");

  // 12. Ledger Verification
  const ledgerRes = await fetch(`${origin}/api/v1/partnerships/${partId}/ledger`, { headers: headersA });
  const ledger = await ledgerRes.json();
  assert.equal(ledger.length, 4);
});
