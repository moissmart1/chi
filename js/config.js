/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The trip's backend address. Empty until this trip has its own Sheet and
// script: the app then says plainly that it is not connected yet.
export const API_URL = "https://script.google.com/macros/s/AKfycbybW4pghUgkPGM5mV4x3HnmWq9o3zJ2vIf62eRzDl5gjPT5XkHoCXyh52iqUHe4b5NwyQ/exec";
// The app's name wherever a person reads it (Izzah’s word, with a typographic
// apostrophe). Inside the code the app stays "chi" (keys, caches, the folder).
export const APP_NAME = "Wendy’s";
export const APP_VERSION = "24";
// Every key this app keeps in localStorage or sessionStorage starts with
// this. Another trip's app can be served from the same origin and so shares
// the same storage: a different prefix keeps their keys, caches and unsent
// lines apart.
export const STORAGE_PREFIX = "chi.";
// What sw.js says to the page when a new version has taken over; sw.js
// builds the same string from its own cache prefix ("chi-").
export const NEW_VERSION_MESSAGE = "chi-new-version";
// The offline worker's cache names start with this (sw.js PREFIX); Forget this
// phone removes only these, never the Japan app's on the same origin.
export const CACHE_PREFIX = "chi-";
// Money on the phone: the Money tab, Add expense (＋), "Who paid?", Spent on
// Days, the owed line after the trip, the e-Transfer and "How this works" rows
// in Settings and the trip check's e-Transfer line. Hidden from
// 2026-12-21 to 2026-12-31, then shown again; set false to hide all of it.
// Nothing in the data or the backend changes either way. The header's
// "$1 USD = C$…" line stays.
export const MONEY_ON = true;
// Whether the planner's Payments tab feeds Money (the quiet pull and the
// "Planner payments" row in Settings). Off for this trip (2026-12-31): Money
// holds only what the two of them ring up themselves.
export const PLANNER_MONEY_ON = false;
// Browser tests beside the fake backend only (never the real app) may turn
// both on or both off with globalThis.MAT_TEST_MONEY true or false, so either
// way stays guarded by its tests (tests/e2e/helpers.cjs open()); unset, the
// test sees the switches as shipped.
const testMoney = () => (typeof globalThis.MAT_FAKE_API === "function" && typeof globalThis.MAT_TEST_MONEY === "boolean" ? globalThis.MAT_TEST_MONEY : null);
export const moneyOn = () => testMoney() ?? MONEY_ON;
export const plannerMoneyOn = () => testMoney() ?? (MONEY_ON && PLANNER_MONEY_ON);
