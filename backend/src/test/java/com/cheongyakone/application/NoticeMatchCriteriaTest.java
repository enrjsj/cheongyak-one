package com.cheongyakone.application;

import com.cheongyakone.domain.notice.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class NoticeMatchCriteriaTest {
    @Test
    void onlyOfficialHappyHousingMetadataEnablesTheRentalSubset() {
        var notice = new SubscriptionNotice(SourceSystem.REB_APT, "happy-type", HousingCategory.APARTMENT,
                NoticeStatus.OPEN, "행복주택 제목만으로 판단하지 않음");
        var happy = new NoticeMatchCriteria(null, SupplyType.HAPPY_HOUSING, null, null, null, null, null);
        var rental = new NoticeMatchCriteria(null, SupplyType.PUBLIC_RENTAL, null, null, null, null, null);
        var sale = new NoticeMatchCriteria(null, SupplyType.SALE, null, null, null, null, null);
        assertThat(happy.matches(notice, List.of())).isFalse();
        assertThat(sale.matches(notice, List.of())).isTrue();
        for (String type : List.of("행복주택", "  행복주택  ")) {
            org.springframework.test.util.ReflectionTestUtils.setField(notice, "rentType", type);
            assertThat(happy.matches(notice, List.of())).isTrue();
            assertThat(rental.matches(notice, List.of())).isTrue();
            assertThat(sale.matches(notice, List.of())).isFalse();
        }
        for (String type : List.of("국민임대", "행복주택 외 기타", "", "행복 주택")) {
            org.springframework.test.util.ReflectionTestUtils.setField(notice, "rentType", type);
            assertThat(happy.matches(notice, List.of())).isFalse();
        }
    }

    @ParameterizedTest
    @CsvSource({"0,true", "1.00,true", "0.5,false", "-1,false", "9007199254740991,true", "9007199254740992,false"})
    void requiresSafeWholeWonOnlyWhenPriceIsFiltered(String price, boolean expected) {
        var notice = new SubscriptionNotice(SourceSystem.REB_APT, "unit-price", HousingCategory.APARTMENT,
                NoticeStatus.OPEN, "가격 검증");
        var unit = new SubscriptionNoticeUnitType(notice, "unit", "주택형", new BigDecimal("59"),
                1, 0, 1, new BigDecimal(price), Instant.now());
        var priceCriteria = new NoticeMatchCriteria(null, null, null, null,
                new BigDecimal("9999999999999999"), null, null);
        assertThat(priceCriteria.matchesUnit(unit)).isEqualTo(expected);
        assertThat(priceCriteria.matches(notice, List.of(unit))).isEqualTo(expected);
        var areaCriteria = new NoticeMatchCriteria(null, null, null, null, null, BigDecimal.ONE, null);
        assertThat(areaCriteria.matches(notice, List.of(unit))).isTrue();
    }
}
