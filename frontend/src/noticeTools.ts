// URL과 브라우저 저장소에만 존재하는 공고 탐색 상태를 정규화하는 순수 함수 모음이다.
import type { NoticeSummary, NoticeDetail } from "./api";
import { areaSearchValue } from "./rangeFilterTools.ts";

export type NoticeSortKey = "LATEST" | "DEADLINE" | "APPLY_START" | "WINNER_ANNOUNCEMENT" | "PRICE_ASC" | "SUPPLY_DESC";
export type NoticeFilterStatus = "all" | "today" | "open" | "upcoming" | "closed";

function normalizeStatus(value: unknown): NoticeFilterStatus {
  return value === "open" || value === "upcoming" || value === "today" || value === "closed" ? value : "all";
}
export type NoticeFilterCategory = "APARTMENT" | "PUBLIC_RENTAL" | "OFFICETEL";
export type NoticeFilterSupplyType = "SALE" | "PUBLIC_RENTAL" | "HAPPY_HOUSING";

export interface NoticeSearchState {
  query: string;
  status: NoticeFilterStatus;
  region?: string;
  category?: NoticeFilterCategory;
  supplyType?: NoticeFilterSupplyType;
  minPriceManwon?: number;
  maxPriceManwon?: number;
  minArea?: number;
  maxArea?: number;
  includeClosed: boolean;
  sort: NoticeSortKey;
}

export interface RecentNoticeSearch {
  state: NoticeSearchState;
  usedAt: number;
}

type SortableNotice = Pick<
  NoticeSummary,
  "id" | "noticeDate" | "applyStartDate" | "applyEndDate" | "winnerAnnounceDate" | "status"
>;

export interface ComparisonUpdate {
  ids: number[];
  added: boolean;
  limitReached: boolean;
}

/** URL의 notice 값이 양의 정수일 때만 상세 공고 ID로 사용한다. */
export function noticeIdFromSearch(search: string): number | undefined {
  const value = new URLSearchParams(search).get("notice");
  if (!value || !/^\d+$/.test(value)) return undefined;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

/** 기존 필터·비교 조건과 해시를 보존한 채 상세 공고 주소를 만든다. */
export function noticeUrl(currentUrl: string, noticeId?: number): string {
  const url = new URL(currentUrl);
  if (noticeId === undefined) url.searchParams.delete("notice");
  else url.searchParams.set("notice", String(noticeId));
  return url.toString();
}

/** 공유 URL의 검색 조건을 허용 목록과 길이 제한에 맞춰 복원한다. */
export function noticeSearchStateFromSearch(search: string): NoticeSearchState {
  const params = new URLSearchParams(search);
  const status = normalizeStatus(params.get("status"));
  const categoryValue = params.get("category");
  const supplyTypeValue = params.get("supplyType");
  const minPriceManwon = positiveInteger(params.get("minPriceManwon"));
  const maxPriceManwon = positiveInteger(params.get("maxPriceManwon"));
  const minArea = areaSearchValue(params.get("minArea") ?? "");
  const maxArea = areaSearchValue(params.get("maxArea") ?? "");
  return {
    query: (params.get("q") ?? "").trim().slice(0, 100),
    status,
    region: (params.get("region") ?? "").trim().slice(0, 30) || undefined,
    category: (["APARTMENT", "PUBLIC_RENTAL", "OFFICETEL"] as const).includes(categoryValue as NoticeFilterCategory)
      ? categoryValue as NoticeFilterCategory
      : undefined,
    supplyType: (["SALE", "PUBLIC_RENTAL", "HAPPY_HOUSING"] as const).includes(supplyTypeValue as NoticeFilterSupplyType)
      ? supplyTypeValue as NoticeFilterSupplyType
      : undefined,
    ...(minPriceManwon ? { minPriceManwon } : {}),
    ...(maxPriceManwon ? { maxPriceManwon } : {}),
    ...(minArea ? { minArea } : {}),
    ...(maxArea ? { maxArea } : {}),
    includeClosed: status === "all" && params.get("includeClosed") === "true",
    sort: isNoticeSortKey(params.get("sort")) ? params.get("sort") as NoticeSortKey : "LATEST",
  };
}

/** 다른 URL 상태는 보존하고 기본값이 아닌 검색 조건만 주소에 기록한다. */
export function noticeSearchUrl(currentUrl: string, state: NoticeSearchState): string {
  const url = new URL(currentUrl);
  const values: Array<[string, string | undefined]> = [
    ["q", state.query.trim().slice(0, 100) || undefined],
    ["status", state.status === "all" ? undefined : state.status],
    ["region", state.region?.trim().slice(0, 30) || undefined],
    ["category", state.category],
    ["supplyType", state.supplyType],
    ["minPriceManwon", state.minPriceManwon ? String(state.minPriceManwon) : undefined],
    ["maxPriceManwon", state.maxPriceManwon ? String(state.maxPriceManwon) : undefined],
    ["minArea", state.minArea ? String(state.minArea) : undefined],
    ["maxArea", state.maxArea ? String(state.maxArea) : undefined],
    ["includeClosed", state.status === "all" && state.includeClosed ? "true" : undefined],
    ["sort", state.sort === "LATEST" ? undefined : state.sort],
  ];
  for (const [name, value] of values) {
    if (value) url.searchParams.set(name, value);
    else url.searchParams.delete(name);
  }
  return url.toString();
}

function isNoticeSortKey(value: string | null): value is NoticeSortKey {
  return ["LATEST", "DEADLINE", "APPLY_START", "WINNER_ANNOUNCEMENT", "PRICE_ASC", "SUPPLY_DESC"].includes(value ?? "");
}

function normalizeNoticeSearchState(value: unknown): NoticeSearchState | undefined {
  if (!value || typeof value !== "object") return undefined;
  const state = value as Partial<NoticeSearchState>;
  if (state.sort !== undefined && !isNoticeSortKey(state.sort)) return undefined;
  const status = normalizeStatus(state.status);
  const category = ["APARTMENT", "PUBLIC_RENTAL", "OFFICETEL"].includes(state.category ?? "") ? state.category as NoticeFilterCategory : undefined;
  const supplyType = ["SALE", "PUBLIC_RENTAL", "HAPPY_HOUSING"].includes(state.supplyType ?? "") ? state.supplyType as NoticeFilterSupplyType : undefined;
  const minPriceManwon = typeof state.minPriceManwon === "number" && Number.isSafeInteger(state.minPriceManwon) && state.minPriceManwon > 0 ? state.minPriceManwon : undefined;
  const maxPriceManwon = typeof state.maxPriceManwon === "number" && Number.isSafeInteger(state.maxPriceManwon) && state.maxPriceManwon > 0 ? state.maxPriceManwon : undefined;
  const minArea = typeof state.minArea === "number" ? areaSearchValue(String(state.minArea)) : undefined;
  const maxArea = typeof state.maxArea === "number" ? areaSearchValue(String(state.maxArea)) : undefined;
  return {
    query: typeof state.query === "string" ? state.query.trim().slice(0, 100) : "",
    status,
    region: typeof state.region === "string" ? state.region.trim().slice(0, 30) || undefined : undefined,
    category,
    supplyType,
    ...(minPriceManwon ? { minPriceManwon } : {}),
    ...(maxPriceManwon ? { maxPriceManwon } : {}),
    ...(minArea ? { minArea } : {}),
    ...(maxArea ? { maxArea } : {}),
    includeClosed: status === "all" && state.includeClosed === true,
    sort: state.sort ?? "LATEST",
  };
}

/** 최근 실행한 탐색 조건을 손상된 값 없이 최대 다섯 개까지 복원한다. */
export function normalizeRecentNoticeSearches(value: unknown, maxSize = 5): RecentNoticeSearch[] {
  if (!Array.isArray(value)) return [];
  const result: RecentNoticeSearch[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const entry = item as Partial<RecentNoticeSearch>;
    const state = normalizeNoticeSearchState(entry.state);
    if (!state || typeof entry.usedAt !== "number" || !Number.isSafeInteger(entry.usedAt)) continue;
    const key = JSON.stringify(state);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ state, usedAt: entry.usedAt });
    if (result.length >= Math.max(0, maxSize)) break;
  }
  return result;
}

/** 검색어 또는 조건이 있는 탐색만 최근 목록에 기록한다. */
export function updateRecentNoticeSearches(current: RecentNoticeSearch[], state: NoticeSearchState, usedAt = Date.now(), maxSize = 5): RecentNoticeSearch[] {
  const normalized = normalizeNoticeSearchState(state);
  if (!normalized) return normalizeRecentNoticeSearches(current, maxSize);
  const meaningful = Boolean(normalized.query || normalized.region || normalized.category || normalized.supplyType || normalized.minPriceManwon || normalized.maxPriceManwon || normalized.minArea || normalized.maxArea || normalized.includeClosed || normalized.status !== "all" || normalized.sort !== "LATEST");
  if (!meaningful) return normalizeRecentNoticeSearches(current, maxSize);
  const key = JSON.stringify(normalized);
  return [{ state: normalized, usedAt }, ...normalizeRecentNoticeSearches(current, maxSize).filter((entry) => JSON.stringify(entry.state) !== key)].slice(0, Math.max(0, maxSize));
}

function positiveInteger(value: string | null): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= 1_000_000 ? parsed : undefined;
}

/** 손상된 브라우저 저장값을 제거하고 최근 공고 ID 개수를 제한한다. */
export function normalizeRecentNoticeIds(value: unknown, maxSize = 5): number[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value
    .filter((id): id is number => Number.isSafeInteger(id) && id > 0))]
    .slice(0, Math.max(0, maxSize));
}

/** 방금 본 공고를 맨 앞으로 이동한다. */
export function updateRecentNoticeIds(currentIds: number[], noticeId: number, maxSize = 5): number[] {
  if (!Number.isSafeInteger(noticeId) || noticeId <= 0) return normalizeRecentNoticeIds(currentIds, maxSize);
  return normalizeRecentNoticeIds([noticeId, ...currentIds.filter((id) => id !== noticeId)], maxSize);
}

/** 비교 목록의 중복과 최대 개수를 한곳에서 관리한다. */
export function updateComparison(currentIds: number[], noticeId: number, maxSize = 3): ComparisonUpdate {
  if (currentIds.includes(noticeId)) {
    return {
      ids: currentIds.filter((id) => id !== noticeId),
      added: false,
      limitReached: false,
    };
  }

  if (currentIds.length >= maxSize) {
    return { ids: currentIds, added: false, limitReached: true };
  }

  return { ids: [...currentIds, noticeId], added: true, limitReached: false };
}

function deadlineValue(notice: SortableNotice): string {
  if (notice.status === "UPCOMING") return notice.applyStartDate ?? notice.applyEndDate ?? "9999-12-31";
  if (notice.status === "OPEN") return notice.applyEndDate ?? notice.applyStartDate ?? "9999-12-31";
  return notice.winnerAnnounceDate ?? notice.applyEndDate ?? "9999-12-31";
}

function deadlineStatusRank(notice: SortableNotice): number {
  if (notice.status === "OPEN" || notice.status === "UPCOMING") return 0;
  if (notice.status === "ANNOUNCED") return 1;
  return 2;
}

/** 원본 배열을 변경하지 않고 사용자 선택 기준으로 공고를 정렬한다. */
export function sortNotices<T extends SortableNotice>(notices: T[], sortKey: NoticeSortKey): T[] {
  return [...notices].sort((left, right) => {
    if (sortKey === "DEADLINE") {
      return deadlineStatusRank(left) - deadlineStatusRank(right)
        || deadlineValue(left).localeCompare(deadlineValue(right))
        || right.id - left.id;
    }

    return (right.noticeDate ?? "").localeCompare(left.noticeDate ?? "") || right.id - left.id;
  });
}

function escapeCalendarText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function compactDate(isoDate: string): string {
  return isoDate.replaceAll("-", "");
}

function nextDate(isoDate: string): string {
  const value = new Date(`${isoDate}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
}

function utcTimestamp(value: Date): string {
  return value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function foldCalendarLine(line: string): string[] {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let currentBytes = 0;

  // RFC 5545 호환성을 위해 UTF-8 기준 75바이트에서 줄을 접는다.
  for (const character of line) {
    const characterBytes = encoder.encode(character).length;
    const byteLimit = parts.length === 0 ? 75 : 74;
    if (current && currentBytes + characterBytes > byteLimit) {
      parts.push(current);
      current = character;
      currentBytes = characterBytes;
    } else {
      current += character;
      currentBytes += characterBytes;
    }
  }

  if (current || parts.length === 0) parts.push(current);
  return parts.map((part, index) => index === 0 ? part : ` ${part}`);
}

type CalendarEventType = "apply-start" | "apply-end" | "winner";

interface CalendarEvent {
  type: CalendarEventType;
  date: string;
  label: string;
}

function calendarEvents(notice: NoticeSummary): CalendarEvent[] {
  const reversed = validScheduleDate(notice.applyStartDate) && validScheduleDate(notice.applyEndDate)
    && notice.applyStartDate > notice.applyEndDate;
  return [
    !reversed && notice.applyStartDate && { type: "apply-start" as const, date: notice.applyStartDate, label: "청약 접수 시작" },
    !reversed && notice.applyEndDate && { type: "apply-end" as const, date: notice.applyEndDate, label: "청약 접수 마감" },
    notice.winnerAnnounceDate && { type: "winner" as const, date: notice.winnerAnnounceDate, label: "당첨자 발표" },
  ].filter((event): event is CalendarEvent => Boolean(event) && validScheduleDate(event ? event.date : undefined));
}

export function hasNoticeCalendarEvents(notices: NoticeSummary[]): boolean {
  return notices.some((notice) => calendarEvents(notice).length > 0);
}

/** 선택한 공고의 접수 시작·마감·발표 일정을 표준 iCalendar 파일로 만든다. */
export function buildNoticeCalendar(notices: NoticeSummary[], generatedAt = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Cheongyak One//Notice Calendar//KO",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:청약한눈 일정",
  ];

  for (const notice of notices) {
    for (const event of calendarEvents(notice)) {
      const description = [notice.address, notice.officialUrl].filter(Boolean).join("\n");
      lines.push(
        "BEGIN:VEVENT",
        `UID:notice-${notice.id}-${event.type}@cheongyak-one`,
        `DTSTAMP:${utcTimestamp(generatedAt)}`,
        `DTSTART;VALUE=DATE:${compactDate(event.date)}`,
        `DTEND;VALUE=DATE:${compactDate(nextDate(event.date))}`,
        `SUMMARY:${escapeCalendarText(`[${event.label}] ${notice.title}`)}`,
        `DESCRIPTION:${escapeCalendarText(description)}`,
        "TRANSP:TRANSPARENT",
        "END:VEVENT",
      );
    }
  }

  lines.push("END:VCALENDAR");
  return lines.flatMap(foldCalendarLine).join("\r\n") + "\r\n";
}


export type NoticeScheduleKind = "SPECIAL" | "APPLY" | "WINNER" | "CONTRACT";
export interface NoticeScheduleItem {
  kind: NoticeScheduleKind;
  label: string;
  start?: string;
  end?: string;
  issue?: string;
}

function validScheduleDate(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "0001-01-01" || value >= "9999-12-31") return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Keep every stage visible; never infer a missing endpoint or repair invalid dates. */
export function noticeSchedule(notice: NoticeDetail): NoticeScheduleItem[] {
  const fields: [NoticeScheduleKind, string, string | undefined, string | undefined][] = [
    ["SPECIAL", "특별공급 접수", notice.specialSupplyStartDate, notice.specialSupplyEndDate],
    ["APPLY", "청약 접수", notice.applyStartDate, notice.applyEndDate],
    ["WINNER", "당첨자 발표", notice.winnerAnnounceDate, notice.winnerAnnounceDate],
    ["CONTRACT", "계약 기간", notice.contractStartDate, notice.contractEndDate],
  ];
  return fields.map(([kind, label, rawStart, rawEnd]) => {
    const start = validScheduleDate(rawStart) ? rawStart : undefined;
    const end = validScheduleDate(rawEnd) ? rawEnd : undefined;
    const issue = (rawStart && !start) || (rawEnd && !end) ? "날짜 확인 필요"
      : !start && !end ? "일정 미확인"
      : !start ? "시작일 미확인" : !end ? "종료일 미확인"
      : start > end ? "기간 확인 필요" : undefined;
    return { kind, label, start, end, issue };
  });
}

export function noticeScheduleStatus(item: NoticeScheduleItem, today: string): string {
  if (item.issue || !item.start || !item.end || !validScheduleDate(today)) return "확인 필요";
  if (item.end < today) return "종료";
  if (item.start > today) {
    const days = Math.round((Date.parse(item.start + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86400000);
    return `시작 D-${days}`;
  }
  if (item.start === item.end) return "오늘";
  return item.end === today ? "오늘 종료" : "진행 중";
}

/** Export only fully confirmed selected stages as inclusive all-day periods. */
export function buildDetailCalendar(notice: NoticeDetail, selected: NoticeScheduleKind[], generatedAt = new Date()): string {
  const events = noticeSchedule(notice).filter(item => selected.includes(item.kind) && !item.issue);
  if (!events.length) throw new Error("저장할 확인된 일정을 선택해주세요.");
  const safeText = (value: string) => value.replace(/[\p{Cc}\p{Cf}]/gu, " ").slice(0, 1000);
  let officialUrl = "";
  try { const url = new URL(notice.officialUrl ?? ""); if (["https:", "http:"].includes(url.protocol)) officialUrl = url.href; } catch { /* Unknown source URL is omitted. */ }
  const description = ["한국 날짜 기준 종일 일정입니다. 실제 접수·계약 시간과 대상은 공식 공고를 확인하세요.",
    "이 파일은 자동 갱신되지 않습니다. 변경 시 기존 일정을 확인하고 다시 가져오세요.",
    `공고 수집 시각: ${safeText(notice.syncedAt)}`, safeText(notice.address ?? ""), officialUrl].filter(Boolean).join("\n");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Cheongyak One//Detail Schedule//KO", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:청약한눈 공고 일정"];
  for (const event of events) lines.push(
    "BEGIN:VEVENT", `UID:notice-${notice.id}-detail-${event.kind.toLowerCase()}@cheongyak-one`,
    `DTSTAMP:${utcTimestamp(generatedAt)}`, `DTSTART;VALUE=DATE:${compactDate(event.start!)}`,
    `DTEND;VALUE=DATE:${compactDate(nextDate(event.end!))}`,
    `SUMMARY:${escapeCalendarText(`[${event.label}] ${safeText(notice.title)}`)}`,
    `DESCRIPTION:${escapeCalendarText(description)}`, "TRANSP:TRANSPARENT", "END:VEVENT",
  );
  return [...lines, "END:VCALENDAR"].flatMap(foldCalendarLine).join("\r\n") + "\r\n";
}
