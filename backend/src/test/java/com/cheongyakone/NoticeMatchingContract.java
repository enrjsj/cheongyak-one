package com.cheongyakone;

import com.cheongyakone.api.NoticeSearchFacetsResponse;
import com.cheongyakone.api.NoticeSummaryResponse;
import com.cheongyakone.application.NoticeMatchCriteria;
import com.cheongyakone.application.NoticeQueryService;
import com.cheongyakone.domain.notice.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** The same SQL/in-memory contract runs on migrated H2 and PostgreSQL in CI. */
abstract class NoticeMatchingContract extends PersistenceSafetyContract {
    @Autowired SubscriptionNoticeRepository matchingNotices;
    @Autowired NoticeQueryService noticeQueries;
    @Autowired NoticeChangeHistoryRepository matchingChanges;
    @Autowired SubscriptionNoticeUnitTypeRepository matchingUnits;
    @Autowired Clock serviceClock;
    @Autowired com.cheongyakone.application.admin.NoticeSupplierQualityService supplierQuality;

    @Test @Transactional
    void koreanMidnightClosesStalePublicRentalsBeforePagingWithoutChangingSnapshots() {
        String region = "마감" + UUID.randomUUID().toString().substring(0, 8);
        LocalDate deadline = LocalDate.of(2026, 12, 16);
        var closing = rental(region, NoticeStatus.OPEN, deadline);
        var staleUpcoming = rental(region, NoticeStatus.UPCOMING, deadline.minusDays(1));
        var open = rental(region, NoticeStatus.OPEN, deadline.plusDays(1));
        var upcoming = rental(region, NoticeStatus.UPCOMING, deadline.plusDays(5));
        var unknown = rental(region, NoticeStatus.OPEN, null);
        var closed = rental(region, NoticeStatus.CLOSED, deadline.plusDays(1));
        var announced = rental(region, NoticeStatus.ANNOUNCED, deadline.minusDays(1));
        entities.flush();
        entities.clear();

        Instant midnight = Instant.parse("2026-12-16T15:00:00Z");
        var before = queriesAt(midnight.minusSeconds(1));
        assertThat(before.findById(closing.getId()).status()).isEqualTo(NoticeStatus.OPEN);
        assertThat(before.findFacets(null, SupplyType.HAPPY_HOUSING, null, region, null, null, null, null))
                .isEqualTo(new NoticeSearchFacetsResponse(7, 1, 3, 1));

        var after = queriesAt(midnight);
        assertThat(after.findById(closing.getId()).status()).isEqualTo(NoticeStatus.CLOSED);
        assertThat(after.findById(staleUpcoming.getId()).status()).isEqualTo(NoticeStatus.CLOSED);
        assertThat(after.findById(announced.getId()).status()).isEqualTo(NoticeStatus.ANNOUNCED);
        assertThat(after.findFacets(null, SupplyType.HAPPY_HOUSING, null, region, null, null, null, null))
                .isEqualTo(new NoticeSearchFacetsResponse(7, 1, 2, 1));

        var active = after.findNotices(null, SupplyType.HAPPY_HOUSING, null, null, region,
                null, null, null, null, null, false, true, "DEADLINE", 0, 1);
        assertThat(active.getTotalElements()).isEqualTo(3);
        assertThat(active.getContent()).extracting(NoticeSummaryResponse::id).containsExactly(open.getId());
        assertThat(after.findNotices(null, null, null, null, region,
                null, null, null, null, null, true, false, "DEADLINE", 0, 10).getContent())
                .extracting(NoticeSummaryResponse::id).containsExactly(open.getId());
        assertThat(statusRows(after, region, NoticeStatus.OPEN)).extracting(NoticeSummaryResponse::id)
                .containsExactlyInAnyOrder(open.getId(), unknown.getId());
        assertThat(statusRows(after, region, NoticeStatus.UPCOMING)).extracting(NoticeSummaryResponse::id)
                .containsExactly(upcoming.getId());
        assertThat(statusRows(after, region, NoticeStatus.CLOSED)).extracting(NoticeSummaryResponse::id)
                .containsExactlyInAnyOrder(closing.getId(), staleUpcoming.getId(), closed.getId());
        assertThat(statusRows(after, region, NoticeStatus.ANNOUNCED)).extracting(NoticeSummaryResponse::id)
                .containsExactly(announced.getId());
        var saved = after.findNotices(null, null, null, null, null,
                null, null, null, null, List.of(closing.getId()), false, false, "LATEST", 0, 10);
        assertThat(saved.getContent()).extracting(NoticeSummaryResponse::status).containsExactly(NoticeStatus.CLOSED);
        assertThat(matchingNotices.findById(closing.getId()).orElseThrow().getStatus()).isEqualTo(NoticeStatus.OPEN);
    }

    private NoticeQueryService queriesAt(Instant instant) {
        return new NoticeQueryService(matchingNotices, matchingChanges, matchingUnits,
                Clock.fixed(instant, serviceClock.getZone()));
    }

    private List<NoticeSummaryResponse> statusRows(NoticeQueryService queries, String region, NoticeStatus status) {
        return queries.findNotices(null, SupplyType.HAPPY_HOUSING, status, null, region,
                null, null, null, null, null, false, false, "LATEST", 0, 10).getContent();
    }

    private SubscriptionNotice rental(String region, NoticeStatus status, LocalDate end) {
        var notice = new SubscriptionNotice(SourceSystem.MYHOME_PUBLIC_RENTAL, UUID.randomUUID().toString(),
                HousingCategory.PUBLIC_RENTAL, status, "행복주택 모집");
        org.springframework.test.util.ReflectionTestUtils.setField(notice, "rentType", "행복주택");
        org.springframework.test.util.ReflectionTestUtils.setField(notice, "regionCode", region);
        org.springframework.test.util.ReflectionTestUtils.setField(notice, "applyEndDate", end);
        entities.persist(notice);
        return notice;
    }

    @Test @Transactional
    void supplierQualityCountsBlankNamesAndClosedNoticesOncePerSource() {
        var before = supplierQuality.summarize();
        String[] names = {null, "", " \t\r\n ", "\u00a0\u3000\ufeff", " 기관명 ", "청약홈"};
        for (var source : SourceSystem.values()) {
            for (int index = 0; index < names.length; index++) {
                var notice = new SubscriptionNotice(source, UUID.randomUUID().toString(),
                        HousingCategory.APARTMENT, NoticeStatus.CLOSED, "기관 집계 계약 테스트");
                entities.persist(notice);
                entities.flush();
                jdbc.update("UPDATE SUBSCRIPTION_NOTICE SET BUSINESS_ENTITY_NAME = ? WHERE ID = ?", names[index], notice.getId());
                // Multiple unit types must not multiply notice-level counts.
                for (int unitIndex = 0; unitIndex < 2; unitIndex++) entities.persist(new SubscriptionNoticeUnitType(
                        notice, "unit-" + unitIndex, "test", null, 1, 0, 1, null, Instant.now()));
            }
        }
        entities.flush();
        entities.clear();
        var after = supplierQuality.summarize();
        assertThat(after).extracting(item -> item.sourceSystem()).containsExactly(SourceSystem.values());
        for (int index = 0; index < after.size(); index++) {
            assertThat(after.get(index).totalCount() - before.get(index).totalCount()).isEqualTo(6);
            assertThat(after.get(index).missingSupplierCount() - before.get(index).missingSupplierCount()).isEqualTo(4);
        }
    }

    @Test @Transactional
    void searchFacetsAndInMemoryMatchingUseTheSameUnitAndMissingDataRules() {
        String region = "일치" + UUID.randomUUID().toString().substring(0, 8);
        Fixture mixed = fixture(region, "다른 주택형", HousingCategory.APARTMENT, "300000000", "700000000",
                new String[][]{{"59", "300000000"}, {"84.5", "700000000"}});
        Fixture fit = fixture(region, "일치 주택형 둘", HousingCategory.APARTMENT, "300000000", "400000000",
                new String[][]{{"84.5", "400000000"}, {"85", "400000000"}});
        Fixture legacy = fixture(region, "주택형 없음", HousingCategory.APARTMENT, "300000000", "700000000", new String[][]{});
        Fixture noPrice = fixture(region, "가격 미확인", HousingCategory.APARTMENT, "300000000", "400000000",
                new String[][]{{"84.5", null}});
        Fixture noArea = fixture(region, "면적 미확인", HousingCategory.APARTMENT, "300000000", "400000000",
                new String[][]{{null, "400000000"}});
        Fixture rental = fixture(region, "임대", HousingCategory.PUBLIC_RENTAL, "400000000", "400000000",
                new String[][]{{"84.5", "400000000"}});
        var all = List.of(mixed, fit, legacy, noPrice, noArea, rental);
        entities.flush();

        assertMatches(criteria(region, SupplyType.SALE, "300000000", "400000000", "80", "85"), all, fit);
        assertMatches(criteria(region, SupplyType.SALE, "500000000", "600000000", null, null), all, legacy);
        assertMatches(criteria(region, SupplyType.SALE, "700000000", null, null, null), all, mixed, legacy);
        assertMatches(criteria(region, SupplyType.SALE, null, "400000000", null, null), all, mixed, fit, legacy, noArea);
        assertMatches(criteria(region, SupplyType.SALE, null, null, "84.5", "84.5"), all, mixed, fit, noPrice);
        assertMatches(criteria(region, SupplyType.SALE, null, null, null, "59"), all, mixed);
        assertMatches(criteria(region, SupplyType.PUBLIC_RENTAL, null, "400000000", "80", null), all, rental);
        assertMatches(criteria(region, SupplyType.SALE, "500000000", "400000000", null, null), all);
        assertMatches(criteria(region, SupplyType.SALE, null, null, "85", "59"), all);
        assertMatches(criteria(region, null, null, null, null, null), all, mixed, fit, legacy, noPrice, noArea, rental);

        // Two matching unit rows must not duplicate a notice or inflate page totals/facets.
        var page = noticeQueries.findNotices(null, SupplyType.SALE, null, null, region,
                decimal("300000000"), decimal("400000000"), decimal("80"), decimal("85"),
                null, false, false, "LATEST", 0, 1);
        assertThat(page.getTotalElements()).isEqualTo(1);
        assertThat(page.getContent()).extracting(item -> item.id()).containsExactly(fit.notice().getId());
    }

    private void assertMatches(NoticeMatchCriteria criteria, List<Fixture> fixtures, Fixture... expected) {
        List<Long> expectedIds = java.util.Arrays.stream(expected).map(f -> f.notice().getId()).toList();
        assertThat(matchingNotices.findAll(criteria.specification())).extracting(SubscriptionNotice::getId)
                .as("SQL %s", criteria).containsExactlyInAnyOrderElementsOf(expectedIds);
        assertThat(fixtures.stream().filter(f -> criteria.matches(f.notice(), f.units())).map(f -> f.notice().getId()).toList())
                .as("In-memory %s", criteria).containsExactlyInAnyOrderElementsOf(expectedIds);
        var page = noticeQueries.findNotices(criteria.category(), criteria.supplyType(), null, null, criteria.region(),
                criteria.minPrice(), criteria.maxPrice(), criteria.minArea(), criteria.maxArea(), null, false, false, "LATEST", 0, 100);
        assertThat(page.getContent()).extracting(item -> item.id()).containsExactlyInAnyOrderElementsOf(expectedIds);
        var facets = noticeQueries.findFacets(criteria.category(), criteria.supplyType(), null, criteria.region(),
                criteria.minPrice(), criteria.maxPrice(), criteria.minArea(), criteria.maxArea());
        assertThat(facets.total()).isEqualTo(expected.length);
        assertThat(facets.open()).isEqualTo(expected.length);
    }

    @Test @Transactional
    void rentalMetadataOverridesSaleCategoryWithoutGuessingFromTheTitle() {
        String region = "임대" + UUID.randomUUID().toString().substring(0, 8);
        Fixture apartment = fixture(region, "임대라는 제목만 있는 분양", HousingCategory.APARTMENT, null, null, new String[][]{});
        Fixture officetel = fixture(region, "분양", HousingCategory.OFFICETEL, null, null, new String[][]{});
        Fixture rentalApartment = fixture(region, "아파트", HousingCategory.APARTMENT, null, null, new String[][]{});
        Fixture rentalOfficetel = fixture(region, "오피스텔", HousingCategory.OFFICETEL, null, null, new String[][]{});
        Fixture publicRental = fixture(region, "공공임대", HousingCategory.PUBLIC_RENTAL, null, null, new String[][]{});
        org.springframework.test.util.ReflectionTestUtils.setField(apartment.notice(), "housingDetailType", "임대주택");
        org.springframework.test.util.ReflectionTestUtils.setField(officetel.notice(), "rentType", "분양주택");
        org.springframework.test.util.ReflectionTestUtils.setField(rentalApartment.notice(), "rentType", " 공공지원 민간임대 ");
        org.springframework.test.util.ReflectionTestUtils.setField(rentalOfficetel.notice(), "rentType", "장기임대");
        entities.flush();
        var all = List.of(apartment, officetel, rentalApartment, rentalOfficetel, publicRental);

        assertMatches(criteria(region, SupplyType.SALE, null, null, null, null), all, apartment, officetel);
        assertMatches(criteria(region, SupplyType.PUBLIC_RENTAL, null, null, null, null), all,
                rentalApartment, rentalOfficetel, publicRental);
        assertMatches(new NoticeMatchCriteria(HousingCategory.APARTMENT, SupplyType.PUBLIC_RENTAL,
                region, null, null, null, null), all, rentalApartment);
        assertMatches(criteria(region, null, null, null, null, null), all,
                apartment, officetel, rentalApartment, rentalOfficetel, publicRental);

        var summary = NoticeSummaryResponse.from(rentalApartment.notice(), LocalDate.now(serviceClock));
        var mapper = tools.jackson.databind.json.JsonMapper.builder().build();
        var json = mapper.readTree(mapper.writeValueAsString(summary));
        assertThat(json.get("rentType").asText()).isEqualTo(" 공공지원 민간임대 ");
        assertThat(json.get("housingCategory").asText()).isEqualTo("APARTMENT");
    }

    @Test @Transactional
    void happyHousingIsAnExplicitRentalSubsetAcrossSearchFacetsAndMemory() {
        String region = "행복" + UUID.randomUUID().toString().substring(0, 8);
        Fixture happy = fixture(region, "모집공고", HousingCategory.PUBLIC_RENTAL, "25000000", null, new String[][]{});
        Fixture happyApartment = fixture(region, "아파트 모집", HousingCategory.APARTMENT, null, null, new String[][]{});
        Fixture nationalRental = fixture(region, "행복주택 인근 국민임대", HousingCategory.PUBLIC_RENTAL, null, null, new String[][]{});
        Fixture missingType = fixture(region, "행복주택", HousingCategory.PUBLIC_RENTAL, null, null, new String[][]{});
        Fixture titleOnly = fixture(region, "행복주택 같은 분양", HousingCategory.APARTMENT, null, null, new String[][]{});
        Fixture similarType = fixture(region, "혼합 모집", HousingCategory.PUBLIC_RENTAL, null, null, new String[][]{});
        org.springframework.test.util.ReflectionTestUtils.setField(happy.notice(), "rentType", "행복주택");
        org.springframework.test.util.ReflectionTestUtils.setField(happyApartment.notice(), "rentType", " 행복주택 ");
        org.springframework.test.util.ReflectionTestUtils.setField(nationalRental.notice(), "rentType", "국민임대");
        org.springframework.test.util.ReflectionTestUtils.setField(titleOnly.notice(), "housingDetailType", "행복주택");
        org.springframework.test.util.ReflectionTestUtils.setField(similarType.notice(), "rentType", "행복주택 외 기타");
        entities.flush();
        var all = List.of(happy, happyApartment, nationalRental, missingType, titleOnly, similarType);

        assertMatches(criteria(region, SupplyType.HAPPY_HOUSING, null, null, null, null), all, happy, happyApartment);
        assertMatches(criteria(region, SupplyType.PUBLIC_RENTAL, null, null, null, null), all,
                happy, happyApartment, nationalRental, missingType, similarType);
        assertMatches(criteria(region, SupplyType.SALE, null, null, null, null), all, titleOnly);
        assertMatches(new NoticeMatchCriteria(HousingCategory.PUBLIC_RENTAL, SupplyType.HAPPY_HOUSING,
                region, null, null, null, null), all, happy);
        // A published minimum deposit may match a ceiling; missing upper bound/area remains unknown.
        assertMatches(criteria(region, SupplyType.HAPPY_HOUSING, null, "25000000", null, null), all, happy);
        assertMatches(criteria(region, SupplyType.HAPPY_HOUSING, "25000000", null, null, null), all);
        assertMatches(criteria(region, SupplyType.HAPPY_HOUSING, null, null, "20", null), all);
    }

    @Test @Transactional
    void invalidUnitNumbersAreRejectedOnlyForTheFilteredField() {
        String region = "수치" + UUID.randomUUID().toString().substring(0, 8);
        Fixture zeroPrice = fixture(region, "정상 0원", HousingCategory.APARTMENT, "0", "0", new String[][]{{"59", "0"}});
        Fixture negativePrice = fixture(region, "음수 가격", HousingCategory.APARTMENT, "1", "1", new String[][]{{"59", "-1"}});
        Fixture safeMaximum = fixture(region, "안전 상한", HousingCategory.APARTMENT, "1", "1", new String[][]{{"59", "9007199254740991"}});
        Fixture unsafePrice = fixture(region, "상한 초과", HousingCategory.APARTMENT, "1", "1", new String[][]{{"59", "9007199254740992"}});
        Fixture zeroArea = fixture(region, "0 면적", HousingCategory.APARTMENT, "1", "1", new String[][]{{"0", "1"}});
        Fixture negativeArea = fixture(region, "음수 면적", HousingCategory.APARTMENT, "1", "1", new String[][]{{"-1", "1"}});
        Fixture missing = fixture(region, "미확인", HousingCategory.APARTMENT, "1", "1", new String[][]{{null, null}});
        var all = List.of(zeroPrice, negativePrice, safeMaximum, unsafePrice, zeroArea, negativeArea, missing);
        entities.flush();

        assertMatches(criteria(region, null, null, "9007199254740992", null, null), all,
                zeroPrice, safeMaximum, zeroArea, negativeArea);
        assertMatches(criteria(region, null, "9007199254740991", null, null, null), all, safeMaximum);
        assertMatches(criteria(region, null, null, "0", null, null), all, zeroPrice);
        assertMatches(criteria(region, null, null, null, null, "59"), all,
                zeroPrice, negativePrice, safeMaximum, unsafePrice);
        assertMatches(criteria(region, null, null, "9007199254740992", "0", null), all, zeroPrice, safeMaximum);
        assertMatches(criteria(region, null, null, null, null, null), all,
                zeroPrice, negativePrice, safeMaximum, unsafePrice, zeroArea, negativeArea, missing);
    }

    private static NoticeMatchCriteria criteria(String region, SupplyType supply, String min, String max, String minArea, String maxArea) {
        return new NoticeMatchCriteria(null, supply, region, decimal(min), decimal(max), decimal(minArea), decimal(maxArea));
    }
    private Fixture fixture(String region, String title, HousingCategory category, String min, String max, String[][] values) {
        String id = UUID.randomUUID().toString();
        var notice = new SubscriptionNotice(SourceSystem.REB_APT, id, category, NoticeStatus.OPEN, title);
        notice.updateFrom(new NoticeSnapshot(SourceSystem.REB_APT, id, category, NoticeStatus.OPEN, title,
                region, region + " 테스트", LocalDate.now(), LocalDate.now(), LocalDate.now().plusDays(2), null,
                10, decimal(min), decimal(max), null, id), Instant.now());
        entities.persist(notice);
        var units = new java.util.ArrayList<SubscriptionNoticeUnitType>();
        for (String[] value : values) {
            var unit = new SubscriptionNoticeUnitType(notice, "unit-" + units.size(), "test", decimal(value[0]),
                    1, 0, 1, decimal(value[1]), Instant.now());
            entities.persist(unit);
            units.add(unit);
        }
        return new Fixture(notice, units);
    }
    private static BigDecimal decimal(String value) { return value == null ? null : new BigDecimal(value); }
    private record Fixture(SubscriptionNotice notice, List<SubscriptionNoticeUnitType> units) {}
}
