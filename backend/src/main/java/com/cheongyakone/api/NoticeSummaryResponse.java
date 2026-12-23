package com.cheongyakone.api;

import com.cheongyakone.domain.notice.HousingCategory;
import com.cheongyakone.domain.notice.NoticeStatus;
import com.cheongyakone.domain.notice.SourceSystem;
import com.cheongyakone.domain.notice.SubscriptionNotice;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record NoticeSummaryResponse(
        Long id,
        SourceSystem sourceSystem,
        HousingCategory housingCategory,
        String rentType,
        NoticeStatus status,
        String title,
        String businessEntityName,
        String regionCode,
        String address,
        LocalDate noticeDate,
        LocalDate applyStartDate,
        LocalDate applyEndDate,
        LocalDate winnerAnnounceDate,
        Integer totalUnits,
        BigDecimal minPrice,
        BigDecimal maxPrice,
        String officialUrl,
        Instant syncedAt
) {
    public static NoticeSummaryResponse from(SubscriptionNotice notice, LocalDate today) {
        return new NoticeSummaryResponse(
                notice.getId(),
                notice.getSourceSystem(),
                notice.getHousingCategory(),
                notice.getRentType(),
                notice.statusOn(today),
                notice.getTitle(),
                notice.getBusinessEntityName(),
                notice.getRegionCode(),
                notice.getAddress(),
                notice.getNoticeDate(),
                notice.getApplyStartDate(),
                notice.getApplyEndDate(),
                notice.getWinnerAnnounceDate(),
                notice.getTotalUnits(),
                notice.getMinPrice(),
                notice.getMaxPrice(),
                notice.getOfficialUrl(),
                notice.getSyncedAt()
        );
    }
}
