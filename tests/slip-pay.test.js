// The 振込先 field's words (#89). Every name and address here is made up.
import test from "node:test";
import assert from "node:assert/strict";
import { payWords, footLine, stampRate, sentCents, tripToHome, homeToTrip, rateText, convWords, paidTripText, rateWords } from "../js/views/slip.js";

test("payWords: an address gives the address and its sub-line", () => {
  assert.deepEqual(payWords("Mika", "mika@example.com"), { address: "mika@example.com", sub: "Mika’s e-Transfer address" });
  assert.deepEqual(payWords("Mika", "  mika@example.com "), { address: "mika@example.com", sub: "Mika’s e-Transfer address" });
});

test("payWords: no address (empty, spaces or missing) gives the sentence", () => {
  const none = { none: "Mika hasn’t added an e-Transfer address yet. Ask Mika how to pay." };
  assert.deepEqual(payWords("Mika", ""), none);
  assert.deepEqual(payWords("Mika", "   "), none);
  assert.deepEqual(payWords("Mika", undefined), none);
});

test("footLine: send first when you have something to pay, else as before", () => {
  assert.equal(footLine(true), "Send it from your bank, then stamp it paid here. What’s left is always what’s shown here.");
  assert.equal(footLine(false), "Stamp it the moment you send. What’s left is always what’s shown here.");
});

// ---------- #100: a payment handed over in US dollars ----------

test("stampRate: today's rate to four places, as the backend keeps it; none with no rate (never guessed)", () => {
  assert.equal(stampRate(0.72), 0.72);
  assert.equal(stampRate(0.723456), 0.7235);
  assert.equal(stampRate(0.71239), 0.7124);
  for (const none of [null, undefined, 0, -0.72, NaN, "", "abc"]) assert.equal(stampRate(none), null, String(none));
});

test("the US dollar box reads as the Canadian one does: dollars and cents, on the string", () => {
  assert.equal(sentCents("170"), 17000);
  assert.equal(sentCents("170.5"), 17050);
  assert.equal(sentCents("0.01"), 1);
  assert.equal(sentCents("170,25"), 17025, "a decimal comma");
  for (const bad of ["", "0", "abc", "1.234", "US$170"]) assert.equal(sentCents(bad), null, bad);
});

test("US cents to Canadian cents and back, rounded as a saved line is", () => {
  assert.equal(tripToHome(17000, 0.7234), 23500, "US$170.00 at 0.7234 = 23500.1 cents, $235.00");
  assert.equal(tripToHome(1, 0.72), 1, "US$0.01 at 0.72 = 1.4 cents, $0.01");
  assert.equal(tripToHome(17000, 0.723456), 23498);
  assert.equal(homeToTrip(23500, 0.7234), 17000, "$235.00 at 0.7234 = US$170.00");
  assert.equal(homeToTrip(24051, 0.7234), 17398, "$240.51 at 0.7234 = 17398.5 US cents");
  assert.equal(homeToTrip(1, 0.72), 1);
  // US dollars to Canadian and back gives the same US cents whenever a US cent
  // is worth more than a Canadian cent (a rate below 1, as it has been for
  // years). The other way a Canadian cent can be lost, and the slip's key
  // keeps the figure itself.
  for (const rate of [0.72, 0.7234, 0.65, 0.95]) {
    for (let u = 1; u <= 50000; u += 37) assert.equal(homeToTrip(tripToHome(u, rate), rate), u, u + " at " + rate);
  }
});

test("convWords: what it stamps, at which rate, and what stays to pay", () => {
  assert.deepEqual(convWords("170", 0.7234, 24051), { stamps: "$235.00", small: "US$170.00 at US$0.7234 to the Canadian dollar, today’s rate. $5.51 stays to pay." });
  // Exactly what is owed, or more: nothing stays to pay.
  assert.deepEqual(convWords("173.99", 0.7234, 24051), { stamps: "$240.52", small: "US$173.99 at US$0.7234 to the Canadian dollar, today’s rate." });
  assert.deepEqual(convWords("200", 0.7234, 24051), { stamps: "$276.47", small: "US$200.00 at US$0.7234 to the Canadian dollar, today’s rate." });
  assert.deepEqual(convWords("0.01", 0.7234, 24051), { stamps: "$0.01", small: "US$0.01 at US$0.7234 to the Canadian dollar, today’s rate. $240.50 stays to pay." });
  assert.equal(convWords("", 0.7234, 24051), null);
  assert.equal(convWords("0", 0.7234, 24051), null);
  assert.equal(convWords("170", null, 24051), null);
  assert.equal(rateText(0.7234), "US$0.7234");
});

test("paidTripText: a stamped payment's US dollars and rate, or nothing for Canadian dollars", () => {
  assert.equal(paidTripText({ cad: 235, usd: 170, rate: 0.7234 }), "US$170.00 at US$0.7234");
  assert.equal(paidTripText({ cad: 25 }), "");
  assert.equal(paidTripText({ cad: 25, usd: 0, rate: 0 }), "");
  assert.equal(paidTripText(null), "");
});

test("rateWords: the line never says today's rate when it is not (fix round 1)", () => {
  const noon11 = Date.parse("2037-12-11T12:00:00-06:00");
  const noon12 = Date.parse("2037-12-12T12:00:00-06:00");
  assert.equal(rateWords("live", noon12, noon12 + 3600000), "today’s rate");
  // Chicago's day, whatever the phone's: 23:30 on the 11th and 00:30 on the 12th are two days.
  assert.equal(rateWords("live", Date.parse("2037-12-11T23:30:00-06:00"), Date.parse("2037-12-12T00:30:00-06:00")), "the rate of Fri Dec 11");
  assert.equal(rateWords("live", noon11, noon12), "the rate of Fri Dec 11");
  assert.equal(rateWords("fallback", noon12, noon12), "the stand-in rate");
  assert.equal(rateWords("last", noon12, noon12), "the last rate fetched");
  assert.equal(rateWords("live", null, noon12), "the last rate fetched");
  assert.equal(rateWords(null, noon12, noon12), "the last rate fetched");
  assert.equal(convWords("170", 0.7234, 24051, "the stand-in rate").small, "US$170.00 at US$0.7234 to the Canadian dollar, the stand-in rate. $5.51 stays to pay.");
});

