import type { NoticeSummary } from "./api";

type Supply = Pick<NoticeSummary, "housingCategory" | "rentType">;

// SQL TRIM removes surrounding ASCII spaces; ingestion normalizes the source name.
export function isHappyHousingNotice(notice: Supply): boolean {
  return notice.rentType?.replace(/^ +| +$/g, "") === "행복주택";
}

// Match the API predicate; titles and housing detail descriptions are not authoritative.
export function isRentalNotice(notice: Supply): boolean {
  return notice.housingCategory === "PUBLIC_RENTAL" || isHappyHousingNotice(notice) || notice.rentType?.includes("임대") === true;
}

export function noticePriceLabel(notice: Supply): string {
  if (notice.housingCategory === "PUBLIC_RENTAL") return "임대보증금";
  // REB rental price data does not establish deposit/monthly rent/conversion semantics.
  return isRentalNotice(notice) ? "공고 금액" : "분양가";
}
