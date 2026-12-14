package com.cheongyakone.config;

// 세션 쿠키를 사용하는 회원 API의 상태 변경 요청에 CSRF 검증을 연결한다.

import com.cheongyakone.api.member.CsrfProtectionInterceptor;
import com.cheongyakone.application.member.MemberAccessPolicy;
import com.cheongyakone.application.member.MemberApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class ApiSecurityConfig implements WebMvcConfigurer {

    private final CsrfProtectionInterceptor csrfProtectionInterceptor;

    private final MemberAccessPolicy access;

    public ApiSecurityConfig(CsrfProtectionInterceptor csrfProtectionInterceptor, MemberAccessPolicy access) {
        this.access = access;
        this.csrfProtectionInterceptor = csrfProtectionInterceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        if (!access.membersPublic()) {
            registry.addInterceptor(new HandlerInterceptor() {
                @Override
                public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
                    response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
                    throw new MemberApiException(HttpStatus.FORBIDDEN, "MEMBERSHIP_DISABLED", "회원 서비스를 잠시 중단했습니다.");
                }
            }).addPathPatterns("/api/v1/auth/**")
                    .excludePathPatterns("/api/v1/auth/login", "/api/v1/auth/logout");
        }
        registry.addInterceptor(csrfProtectionInterceptor)
                .addPathPatterns("/api/v1/members/**", "/api/v1/admin/**", "/api/v1/auth/logout");
    }
}
