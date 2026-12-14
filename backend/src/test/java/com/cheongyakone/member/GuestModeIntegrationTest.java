package com.cheongyakone.member;

import com.cheongyakone.application.member.SessionTokenCodec;
import com.cheongyakone.domain.member.Member;
import com.cheongyakone.domain.member.MemberLoginSession;
import com.cheongyakone.domain.member.MemberLoginSessionRepository;
import com.cheongyakone.domain.member.MemberRepository;
import com.cheongyakone.domain.member.MemberRole;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "app.members-public=false",
        "spring.datasource.url=jdbc:h2:mem:guest-mode;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=true;DEFAULT_NULL_ORDERING=HIGH"
})
@AutoConfigureMockMvc
class GuestModeIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired MemberRepository members;
    @Autowired MemberLoginSessionRepository sessions;
    @Autowired SessionTokenCodec tokens;
    @Autowired PasswordEncoder passwords;

    @Test
    void noticesRemainPublicWhileSignupAndRecoveryAreClosedBeforeBodyValidation() throws Exception {
        mvc.perform(get("/api/v1/notices")).andExpect(status().isOk());
        mvc.perform(get("/api/v1/members/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-store"));
        for (String path : List.of("signup", "email-verification/request", "email-verification/confirm",
                "password-reset/request", "password-reset/confirm")) {
            mvc.perform(post("/api/v1/auth/" + path).contentType(MediaType.APPLICATION_JSON).content("{}"))
                    .andExpect(status().isForbidden())
                    .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-store"))
                    .andExpect(jsonPath("$.code").value("MEMBERSHIP_DISABLED"));
        }
    }

    @Test
    void regularMemberCannotLogInOrUseAnExistingSessionButCanSignOut() throws Exception {
        var user = verifiedMember("user@example.com", MemberRole.USER);
        var now = Instant.now();
        String raw = tokens.createRawToken();
        sessions.saveAndFlush(new MemberLoginSession(user, tokens.hash(raw), now.plusSeconds(600), now, "Browser"));
        var cookie = new Cookie("CHEONGYAK_SESSION", raw);
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody(user)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andExpect(header().doesNotExist(HttpHeaders.SET_COOKIE));
        assertThat(sessions.findAllByMemberIdAndExpiresAtAfterOrderByCreatedAtDescIdDesc(user.getId(), now))
                .hasSize(1);
        mvc.perform(get("/api/v1/members/me/favorites").cookie(cookie)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/admin/sync-executions").cookie(cookie)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/auth/logout").cookie(cookie).header("X-CSRF-Token", tokens.csrfToken(raw)))
                .andExpect(status().isNoContent());
        assertThat(sessions.findByTokenHashAndExpiresAtAfter(tokens.hash(raw), now)).isEmpty();
        assertThat(members.findById(user.getId())).isPresent();
    }

    @Test
    void adminStillUsesTheNormalLoginAndCsrfProtectedLogout() throws Exception {
        var admin = verifiedMember("operator@example.com", MemberRole.ADMIN);
        var response = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andReturn().getResponse();
        String raw = response.getHeaders(HttpHeaders.SET_COOKIE).stream()
                .filter(value -> value.startsWith("CHEONGYAK_SESSION="))
                .map(value -> value.split(";", 2)[0].substring("CHEONGYAK_SESSION=".length()))
                .findFirst().orElseThrow();
        var cookie = new Cookie("CHEONGYAK_SESSION", raw);
        mvc.perform(get("/api/v1/members/me").cookie(cookie)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/admin/sync-executions").cookie(cookie)).andExpect(status().isOk());
        mvc.perform(post("/api/v1/auth/logout").cookie(cookie)).andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/auth/logout").cookie(cookie)
                        .header("X-CSRF-Token", response.getHeader("X-CSRF-Token")))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/members/me").cookie(cookie)).andExpect(status().isUnauthorized());
    }

    private Member verifiedMember(String email, MemberRole role) {
        var now = Instant.now();
        var member = new Member(email, passwords.encode("Strong-password-1!"), "테스트", now);
        member.verifyEmail(now);
        member.changeRole(role, now);
        return members.saveAndFlush(member);
    }

    private String loginBody(Member member) {
        return """
                {"email":"%s","password":"Strong-password-1!"}
                """.formatted(member.getEmail());
    }
}
