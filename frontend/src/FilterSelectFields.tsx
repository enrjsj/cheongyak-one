import type { SupplyType } from "./api";
import type { StatusKey } from "./noticePresentation";

export type FilterSelectProps = {
  region: string; category: string; supplyType?: SupplyType; status: StatusKey;
  regions: string[]; categories: string[];
  onRegion: (value: string) => void; onCategory: (value: string) => void;
  onSupply: (value?: SupplyType) => void; onStatus: (value: StatusKey) => void;
};

// Both entry points share App's controlled search state.
export default function FilterSelectFields({ region, category, supplyType, status, regions, categories,
  onRegion, onCategory, onSupply, onStatus, labelPrefix = "", includeCategory = true }: FilterSelectProps & { labelPrefix?: string; includeCategory?: boolean }) {
  return <div className="filter-select-fields">
    <label>지역<select aria-label={`${labelPrefix}지역 필터`} data-active={region !== "전체"} value={region} onChange={event => onRegion(event.target.value)}><option value="전체">전국</option>{regions.map(value => <option key={value}>{value}</option>)}</select></label>
    <label>공급 방식<select aria-label={`${labelPrefix}공급 방식 필터`} data-active={Boolean(supplyType)} value={supplyType ?? ""} onChange={event => onSupply(event.target.value as SupplyType || undefined)}><option value="">모든 공급 방식</option><option value="SALE">분양</option><option value="PUBLIC_RENTAL">임대</option><option value="HAPPY_HOUSING">행복주택</option></select></label>
    {includeCategory && <label>주택 유형<select aria-label={`${labelPrefix}주택 유형 필터`} data-active={category !== "전체"} value={category} onChange={event => onCategory(event.target.value)}><option value="전체">모든 주택 유형</option>{categories.map(value => <option key={value}>{value}</option>)}</select></label>}
    <label>접수 상태<select aria-label={`${labelPrefix}접수 상태 필터`} data-active={status !== "all"} value={status} onChange={event => onStatus(event.target.value as StatusKey)}><option value="all">전체 상태</option><option value="open">접수중</option><option value="upcoming">오픈 예정</option><option value="today">오늘 마감</option></select></label>
  </div>;
}
