package com.cheongyakone.application.member;

import com.cheongyakone.application.NoticeMatchCriteria;
import com.cheongyakone.application.NoticeStatusCriteria;
import com.cheongyakone.domain.member.MemberSearchPreference;
import com.cheongyakone.domain.member.MemberSavedSearchProfile;
import com.cheongyakone.domain.member.SearchPreferenceStatus;
import com.cheongyakone.domain.notice.NoticeStatus;
import com.cheongyakone.domain.notice.SubscriptionNotice;
import com.cheongyakone.domain.notice.SubscriptionNoticeUnitType;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.math.BigDecimal;
import java.util.List;

final class MemberNoticePreferenceMatcher {
    private MemberNoticePreferenceMatcher() { }

    static Specification<SubscriptionNotice> specification(MemberSearchPreference preference, LocalDate today) {
        Specification<SubscriptionNotice> specification = new NoticeMatchCriteria(
                preference.getHousingCategory(), preference.getSupplyType(), preference.getRegion(),
                won(preference.getMinPriceManwon()), won(preference.getMaxPriceManwon()),
                preference.getMinArea(), preference.getMaxArea()).specification();
        var availability = new NoticeStatusCriteria(today);
        Specification<SubscriptionNotice> status = switch (preference.getStatus()) {
            case TODAY -> availability.endingToday();
            case OPEN -> availability.matching(NoticeStatus.OPEN);
            case UPCOMING -> availability.matching(NoticeStatus.UPCOMING);
            case ALL -> availability.active();
        };
        return specification.and(status);
    }

    static boolean matches(SubscriptionNotice notice, MemberSavedSearchProfile profile, LocalDate today,
                           List<SubscriptionNoticeUnitType> unitTypes) {
        var criteria = new NoticeMatchCriteria(profile.getHousingCategory(), profile.getSupplyType(), profile.getRegion(),
                won(profile.getMinPriceManwon()), won(profile.getMaxPriceManwon()), profile.getMinArea(), profile.getMaxArea());
        return criteria.matches(notice, unitTypes) && matchesStatus(notice, profile.getStatus(), today);
    }

    private static boolean matchesStatus(SubscriptionNotice notice, SearchPreferenceStatus status, LocalDate today) {
        NoticeStatus effective = notice.statusOn(today);
        if (effective != NoticeStatus.OPEN && effective != NoticeStatus.UPCOMING) return false;
        return switch (status) {
            case TODAY -> today.equals(notice.getApplyEndDate());
            case OPEN -> effective == NoticeStatus.OPEN;
            case UPCOMING -> effective == NoticeStatus.UPCOMING;
            case ALL -> true;
        };
    }

    private static BigDecimal won(Integer manwon) { return manwon == null ? null : BigDecimal.valueOf(manwon).movePointRight(4); }
}
