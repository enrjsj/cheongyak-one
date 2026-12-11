import type { ReactNode } from "react";
import { Icon } from "./Icon";
import FilterSelectFields, { type FilterSelectProps } from "./FilterSelectFields";

type Props = FilterSelectProps & {
  children?: ReactNode; activeCount: number; minPrice: string; maxPrice: string;
  onMaxPrice: (value: string) => void; onReset: () => void; onMore: () => void;
};

export default function ExploreFilters({ children, activeCount, minPrice, maxPrice, onMaxPrice, onReset, onMore, ...fields }: Props) {
  const customPrice = Boolean(minPrice) || !["", "30000", "50000", "100000"].includes(maxPrice);
  return <section className="explore-filters" aria-labelledby="explore-filters-title">
    <div className="explore-filter-head"><h2 id="explore-filters-title"><Icon name="filter" /> 어떤 청약을 찾으세요?</h2><button type="button" aria-label="목록 필터 초기화" onClick={onReset}>초기화</button></div>
    <p className="filter-panel-intro">원하는 조건을 고르면 바로 반영돼요.</p>
    <div className="top-filter-fields">
    <FilterSelectFields {...fields} labelPrefix="목록 " includeCategory={false} />
    <label className="filter-budget-select">공고 금액 상한<select aria-label="목록 금액 상한 필터" data-active={Boolean(minPrice || maxPrice)} value={customPrice ? "custom" : maxPrice} onChange={event => { if (event.target.value !== "custom") onMaxPrice(event.target.value); }}>
      <option value="">금액 제한 없음</option><option value="30000">3억원 이하</option><option value="50000">5억원 이하</option><option value="100000">10억원 이하</option>
      {customPrice && <option value="custom">직접 설정한 금액 범위</option>}
    </select></label>
    </div>
    <p className="filter-budget-help">분양가·임대보증금 등 공고 금액 기준입니다. 월 임대료는 원문에서 확인하세요.</p>
    <div className="explore-filter-more"><button type="button" aria-label={`청약 필터 열기${activeCount > 0 ? ` ${activeCount}개 적용됨` : ""}`} onClick={event => { event.currentTarget.focus({ preventScroll: true }); onMore(); }}>주택 유형·금액·면적 상세 설정 <Icon name="arrow" /></button><p>금액 범위를 직접 입력하고 조건을 저장할 수 있어요.</p></div>
    {children}
  </section>;
}
