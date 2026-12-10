package com.cheongyakone.domain.notice;

/** Classification from official supply metadata; never infer it from a notice title. */
public final class NoticeSupply {
    private NoticeSupply() { }

    public static boolean isHappyHousing(String rentType) {
        // Match SQL TRIM exactly. Source gateways strip incoming metadata before storage.
        return rentType != null && "행복주택".equals(rentType.replaceAll("^ +| +$", ""));
    }

    public static boolean hasRentalMetadata(String rentType) {
        return rentType != null && (rentType.contains("임대") || isHappyHousing(rentType));
    }
}
