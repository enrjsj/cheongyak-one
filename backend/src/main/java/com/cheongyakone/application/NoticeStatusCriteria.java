package com.cheongyakone.application;

import com.cheongyakone.domain.notice.NoticeStatus;
import com.cheongyakone.domain.notice.SubscriptionNotice;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;

/** SQL equivalent of SubscriptionNotice.statusOn, evaluated before counts and pagination. */
public record NoticeStatusCriteria(LocalDate today) {
    private static final Specification<SubscriptionNotice> STORED_ACTIVE =
            (root, query, cb) -> root.get("status").in(NoticeStatus.OPEN, NoticeStatus.UPCOMING);

    public Specification<SubscriptionNotice> matching(NoticeStatus status) {
        Specification<SubscriptionNotice> stored = (root, query, cb) -> cb.equal(root.get("status"), status);
        return switch (status) {
            case OPEN, UPCOMING -> stored.and(notExpired());
            case CLOSED -> stored.or(STORED_ACTIVE.and((root, query, cb) ->
                    cb.lessThan(root.<LocalDate>get("applyEndDate"), today)));
            case ANNOUNCED -> stored;
        };
    }

    public Specification<SubscriptionNotice> active() {
        return STORED_ACTIVE.and(notExpired());
    }

    public Specification<SubscriptionNotice> endingToday() {
        return STORED_ACTIVE.and((root, query, cb) -> cb.equal(root.get("applyEndDate"), today));
    }

    private Specification<SubscriptionNotice> notExpired() {
        return (root, query, cb) -> cb.or(cb.isNull(root.get("applyEndDate")),
                cb.greaterThanOrEqualTo(root.<LocalDate>get("applyEndDate"), today));
    }
}
