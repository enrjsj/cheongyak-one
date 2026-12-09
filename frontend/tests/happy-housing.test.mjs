import assert from "node:assert/strict";
import test from "node:test";
import { isHappyHousingNotice, isRentalNotice, noticePriceLabel } from "../src/noticeSupply.ts";
import { toApplication } from "../src/noticePresentation.ts";
import { noticeSearchStateFromSearch, noticeSearchUrl, normalizeRecentNoticeSearches } from "../src/noticeTools.ts";
import { checkedSavedProfiles } from "../src/savedSearchTools.ts";
import { recentSearchLabel } from "../src/recentSearchTools.ts";
import { recommendationCriteria, recommendationNoticePresentation } from "../src/recommendationPresentation.ts";

const happy = { id: 1, sourceSystem: "MYHOME_PUBLIC_RENTAL", housingCategory: "PUBLIC_RENTAL", rentType: "행복주택", title: "서울 입주자 모집", status: "OPEN", syncedAt: "2026-12-08T00:00:00Z" };

test("happy housing uses the authoritative exact supply name, never title or building description", () => {
  assert.equal(isHappyHousingNotice(happy), true);
  assert.equal(isHappyHousingNotice({ ...happy, rentType: "  행복주택  " }), true);
  for (const rentType of [undefined, null, "", "국민임대", "행복주택 주변", "행복주택(예정)", "\t행복주택\t"]) {
    assert.equal(isHappyHousingNotice({ ...happy, title: "행복주택 모집", housingDetailType: "행복주택", rentType }), false);
  }
});

test("happy housing remains rental for apartment-shaped records without fabricating deposit semantics", () => {
  const apartment = { ...happy, sourceSystem: "REB_APT", housingCategory: "APARTMENT" };
  assert.equal(isRentalNotice(apartment), true);
  assert.equal(noticePriceLabel(apartment), "공고 금액");
  assert.equal(isRentalNotice({ ...apartment, rentType: "분양", title: "행복주택 인근 아파트" }), false);
});

test("happy housing preserves zero, missing and minimum-only rental deposits", () => {
  assert.equal(toApplication(happy).category, "행복주택");
  assert.equal(toApplication(happy).type, "행복주택 · 마이홈포털");
  assert.equal(toApplication(happy).price, "임대보증금은 공고문 확인");
  assert.equal(toApplication({ ...happy, minPrice: 0 }).price, "최소 임대보증금 0만원부터");
  assert.equal(toApplication({ ...happy, minPrice: 25000000 }).price, "최소 임대보증금 2,500만원부터");
  assert.match(toApplication(happy).deposit, /월 임대료/);
  assert.equal(toApplication({ ...happy, rentType: "국민임대" }).category, "공공임대");
});

test("happy housing survives shared URL, recent searches, saved criteria and recommendation labels", () => {
  const state = noticeSearchStateFromSearch("?supplyType=HAPPY_HOUSING&region=서울");
  assert.equal(state.supplyType, "HAPPY_HOUSING");
  assert.deepEqual(noticeSearchStateFromSearch(new URL(noticeSearchUrl("https://example.invalid/", state)).search), state);
  assert.deepEqual(normalizeRecentNoticeSearches([{ state, usedAt: 1 }])[0].state, state);
  assert.match(recentSearchLabel(state), /행복주택/);
  const profile = { id: 1, name: "서울 행복주택", supplyType: "HAPPY_HOUSING", status: "ALL", sort: "LATEST", defaultProfile: false, newNoticeEnabled: true, updatedAt: happy.syncedAt };
  assert.deepEqual(checkedSavedProfiles([profile]), [profile]);
  assert.ok(recommendationCriteria(profile, happy.syncedAt).includes("행복주택"));
  assert.match(recommendationNoticePresentation(happy).regionAndCategory, /행복주택/);
  assert.throws(() => checkedSavedProfiles([{ ...profile, supplyType: "HAPPY" }]));
  assert.equal(noticeSearchStateFromSearch("?supplyType=HAPPY").supplyType, undefined);
});
