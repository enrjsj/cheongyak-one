package com.cheongyakone.application.member;

import com.cheongyakone.domain.member.Member;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** Apply the same access rule to new logins and sessions established before a release. */
@ConfigurationProperties("app")
public record MemberAccessPolicy(@DefaultValue("true") boolean membersPublic) {

    boolean canSignIn(Member member) {
        return member.isActive() && (membersPublic || member.isAdmin());
    }
}
