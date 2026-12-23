import assert from "node:assert/strict";
import test from "node:test";
import {
  buildNoticeCalendar,
  noticeIdFromSearch,
  noticeSearchStateFromSearch,
  noticeSearchUrl,
  noticeUrl,
  normalizeRecentNoticeIds,
  sortNotices,
  updateComparison,
  updateRecentNoticeIds,
  normalizeRecentNoticeSearches,
  updateRecentNoticeSearches,
} from "../src/noticeTools.ts";
import {
  cacheNoticePage,
  noticePageCacheKey,
  readCachedNoticePage,
} from "../src/noticePageCache.ts";

const baseNotice = {
  id: 10,
  sourceSystem: "REB_APT",
  housingCategory: "APARTMENT",
  status: "OPEN",
  title: "서울, 테스트; 단지",
  address: "서울시 강남구\\테스트",
  noticeDate: "2026-09-01",
  applyStartDate: "2026-09-03",
  applyEndDate: "2026-09-05",
  winnerAnnounceDate: "2026-09-10",
  officialUrl: "https://example.com/notices/10",
  syncedAt: "2026-09-03T00:00:00Z",
};

test("comparison toggles notices and enforces the three-item limit", () => {
  assert.deepEqual(updateComparison([1, 2], 3), {
    ids: [1, 2, 3],
    added: true,
    limitReached: false,
  });
  assert.deepEqual(updateComparison([1, 2, 3], 4), {
    ids: [1, 2, 3],
    added: false,
    limitReached: true,
  });
  assert.deepEqual(updateComparison([1, 2, 3], 2).ids, [1, 3]);
});

test("notice deep link validates ids and preserves existing URL state", () => {
  assert.equal(noticeIdFromSearch("?notice=42&sort=DEADLINE"), 42);
  assert.equal(noticeIdFromSearch("?notice=0"), undefined);
  assert.equal(noticeIdFromSearch("?notice=3.5"), undefined);
  assert.equal(noticeIdFromSearch("?notice=-1"), undefined);

  const detailUrl = noticeUrl("https://example.com/?compare=1%2C2#applications", 42);
  assert.equal(detailUrl, "https://example.com/?compare=1%2C2&notice=42#applications");
  assert.equal(noticeUrl(detailUrl), "https://example.com/?compare=1%2C2#applications");
});

test("notice search URL restores valid filters and drops invalid values", () => {
  const sharedUrl = noticeSearchUrl("https://example.com/?notice=7", {
    query: " 은평 청약 ",
    status: "open",
    region: "서울",
    category: "APARTMENT",
    supplyType: "SALE",
    minPriceManwon: 30000,
    maxPriceManwon: 60000,
    minArea: 59,
    maxArea: 84,
    includeClosed: true,
    sort: "DEADLINE",
  });
  const restored = noticeSearchStateFromSearch(new URL(sharedUrl).search);

  assert.deepEqual(restored, {
    query: "은평 청약",
    status: "open",
    region: "서울",
    category: "APARTMENT",
    supplyType: "SALE",
    minPriceManwon: 30000,
    maxPriceManwon: 60000,
    minArea: 59,
    maxArea: 84,
    includeClosed: false,
    sort: "DEADLINE",
  });
  assert.equal(new URL(sharedUrl).searchParams.get("notice"), "7");
  assert.deepEqual(noticeSearchStateFromSearch("?status=invalid&category=HOUSE&sort=NEW"), {
    query: "",
    status: "all",
    includeClosed: false,
    region: undefined,
    category: undefined,
    supplyType: undefined,
    sort: "LATEST",
  });
});

test("recent searches keep normalized distinct conditions and remove invalid values", () => {
  const state = { query: "서울", status: "all", region: "서울", category: undefined, supplyType: "PUBLIC_RENTAL", includeClosed: false, sort: "APPLY_START" };
  const updated = updateRecentNoticeSearches([], state, 100);
  assert.deepEqual(updated, [{ state, usedAt: 100 }]);
  assert.deepEqual(updateRecentNoticeSearches(updated, state, 200), [{ state, usedAt: 200 }]);
  assert.deepEqual(normalizeRecentNoticeSearches([{ state: { ...state, sort: "BAD" }, usedAt: 1 }, { state, usedAt: 2 }]), [{ state, usedAt: 2 }]);
});

test("recent notices are deduplicated, validated, and limited", () => {
  assert.deepEqual(normalizeRecentNoticeIds([3, 3, -1, "2", 2, 1], 3), [3, 2, 1]);
  assert.deepEqual(updateRecentNoticeIds([3, 2, 1], 2), [2, 3, 1]);
  assert.deepEqual(updateRecentNoticeIds([5, 4, 3, 2, 1], 6), [6, 5, 4, 3, 2]);
});

test("recent notice page cache restores only a fresh page for the same search", () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const key = noticePageCacheKey({ keyword: "은평", page: 0, size: 12 });
  const page = { content: [baseNotice], number: 0, size: 12, totalElements: 1, totalPages: 1 };

  cacheNoticePage(storage, key, page, 1_000);
  assert.deepEqual(readCachedNoticePage(storage, key, 1_500, 1_000), { cachedAt: 1_000, page });
  assert.equal(readCachedNoticePage(storage, key, 2_001, 1_000), undefined);
  assert.notEqual(key, noticePageCacheKey({ keyword: "서울", page: 0, size: 12 }));
});

test("deadline sorting keeps closed notices after actionable notices", () => {
  const notices = [
    { ...baseNotice, id: 1, status: "CLOSED", applyEndDate: "2026-09-01" },
    { ...baseNotice, id: 2, status: "OPEN", applyEndDate: "2026-09-08" },
    { ...baseNotice, id: 3, status: "UPCOMING", applyStartDate: "2026-09-04" },
    { ...baseNotice, id: 4, status: "ANNOUNCED", winnerAnnounceDate: "2026-09-02" },
  ];

  assert.deepEqual(sortNotices(notices, "DEADLINE").map(({ id }) => id), [3, 2, 4, 1]);
});

test("calendar export creates all-day events and escapes user-facing text", () => {
  const calendar = buildNoticeCalendar([baseNotice], new Date("2026-09-03T01:02:03Z"));

  assert.match(calendar, /DTSTAMP:20260903T010203Z/);
  assert.match(calendar, /DTSTART;VALUE=DATE:20260905\r\nDTEND;VALUE=DATE:20260906/);
  assert.match(calendar, /SUMMARY:\[청약 접수 마감\] 서울\\, 테스트\\; 단지/);
  assert.match(calendar, /UID:notice-10-winner@cheongyak-one/);
  assert.ok(calendar.replace(/\r\n /g, "").includes("DESCRIPTION:서울시 강남구\\\\테스트\\nhttps://example.com/notices/10"));
  assert.equal((calendar.match(/BEGIN:VEVENT/g) ?? []).length, 3);
  for (const line of calendar.trimEnd().split("\r\n")) {
    assert.ok(new TextEncoder().encode(line).length <= 75, `calendar line exceeds 75 bytes: ${line}`);
  }
});

test("calendar export rejects invalid dates without dropping independent valid events", () => {
  for (const date of ["bad", "2026-02-29", "2026-04-31", "2026-13-01", "0000-01-01", "9999-12-31", "2026-1-1", "2026-10-01T00:00:00Z"]) {
    const calendar = buildNoticeCalendar([{ ...baseNotice, applyStartDate: date }]);
    assert.equal((calendar.match(/BEGIN:VEVENT/g) ?? []).length, 2, date);
    assert.doesNotMatch(calendar, /notice-10-apply-start/);
  }
  const reversed = buildNoticeCalendar([{ ...baseNotice, applyStartDate: "2026-09-06" }]);
  assert.equal((reversed.match(/BEGIN:VEVENT/g) ?? []).length, 1);
  assert.match(reversed, /notice-10-winner/);
  assert.doesNotMatch(reversed, /notice-10-apply-/);
  const empty = buildNoticeCalendar([{ ...baseNotice, applyStartDate: "bad", applyEndDate: undefined, winnerAnnounceDate: undefined }]);
  assert.doesNotMatch(empty, /BEGIN:VEVENT/);
});

test("calendar export keeps leap and year boundaries for partial schedules", () => {
  const calendar = buildNoticeCalendar([{ ...baseNotice, applyStartDate: "2028-02-29", applyEndDate: undefined, winnerAnnounceDate: "2028-12-31" }]);
  assert.match(calendar, /DTSTART;VALUE=DATE:20280229\r\nDTEND;VALUE=DATE:20280301/);
  assert.match(calendar, /DTSTART;VALUE=DATE:20281231\r\nDTEND;VALUE=DATE:20290101/);
});

test("closed-only search survives sharing and recent searches without combining conflicting filters", () => {
  const state = noticeSearchStateFromSearch("?status=closed&includeClosed=true&supplyType=HAPPY_HOUSING");
  assert.equal(state.status, "closed");
  assert.equal(state.includeClosed, false);
  const url = new URL(noticeSearchUrl("https://example.com/?includeClosed=true", state));
  assert.equal(url.searchParams.has("includeClosed"), false);
  assert.deepEqual(noticeSearchStateFromSearch(url.search), state);
  assert.deepEqual(updateRecentNoticeSearches([], state, 500)[0].state, state);
  assert.equal(noticeSearchStateFromSearch("?includeClosed=true").includeClosed, true);
});
