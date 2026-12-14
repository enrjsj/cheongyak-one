package com.cheongyakone.application.member;

import com.cheongyakone.domain.member.Member;
import com.cheongyakone.domain.member.MemberDeviceTokenRepository;
import com.cheongyakone.domain.member.MemberFavoriteRepository;
import com.cheongyakone.domain.member.MemberNotification;
import com.cheongyakone.domain.member.MemberNotificationPreferenceRepository;
import com.cheongyakone.domain.member.MemberNotificationRepository;
import com.cheongyakone.domain.member.MemberRepository;
import com.cheongyakone.domain.member.MemberSavedSearchProfileRepository;
import com.cheongyakone.domain.member.MemberSearchPreferenceRepository;
import com.cheongyakone.domain.member.NotificationType;
import com.cheongyakone.domain.notice.SubscriptionNotice;
import com.cheongyakone.domain.notice.SubscriptionNoticeRepository;
import com.cheongyakone.domain.notice.SubscriptionNoticeUnitTypeRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.Clock;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class GuestModeNotificationTest {
    private final MemberAccessPolicy access = new MemberAccessPolicy(false);
    private final Clock clock = Clock.systemUTC();
    private final MemberNotificationRepository notifications = mock(MemberNotificationRepository.class);
    private final SubscriptionNoticeRepository notices = mock(SubscriptionNoticeRepository.class);

    @Test
    void pauseAllMemberBatchesWithoutDisablingOwnerKakaoReminders() {
        var favorites = mock(MemberFavoriteRepository.class);
        var generator = new MemberNotificationGenerator(favorites, mock(MemberNotificationPreferenceRepository.class),
                mock(MemberSearchPreferenceRepository.class), mock(MemberSavedSearchProfileRepository.class), notices,
                mock(SubscriptionNoticeUnitTypeRepository.class), notifications, mock(MemberNotificationWriter.class),
                access, clock);
        generator.generateScheduledNotifications();
        new MemberNotificationEmailDispatcher(notifications, mock(MemberNotificationEmailDelivery.class), access, clock)
                .deliverScheduledEmails();
        new MemberNotificationPushDispatcher(notifications, mock(MemberNotificationPushDelivery.class), access, clock)
                .deliverScheduledPushes();
        verifyNoInteractions(favorites, notices, notifications);

        LocalDate today = LocalDate.now(clock);
        generator.generateKakaoForMember(today, 1L);
        verify(favorites).findNotificationCandidates(eq(today), anyCollection());
    }

    @Test
    void anOwnerReminderDoesNotQueueMailOrPushForLaterDelivery() {
        var members = mock(MemberRepository.class);
        var devices = mock(MemberDeviceTokenRepository.class);
        when(members.getReferenceById(1L)).thenReturn(mock(Member.class));
        when(notices.getReferenceById(2L)).thenReturn(mock(SubscriptionNotice.class));
        when(devices.existsByMember_Id(1L)).thenReturn(true);
        var writer = new MemberNotificationWriter(notifications, members, notices,
                mock(MemberNotificationPreferenceRepository.class), devices, access);
        var now = clock.instant();
        assertThat(writer.createIfMissing(1L, 2L, NotificationType.APPLY_START, LocalDate.now(clock), now, true)).isTrue();
        var captured = ArgumentCaptor.forClass(MemberNotification.class);
        verify(notifications).saveAndFlush(captured.capture());
        assertThat(captured.getValue().isEmailDeliveryDue(now, 5)).isFalse();
        assertThat(captured.getValue().isPushDeliveryDue(now, 5)).isFalse();
    }
}
