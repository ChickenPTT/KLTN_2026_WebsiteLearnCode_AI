package com.testModule.TestModule.Controller;

import com.testModule.TestModule.Security.AuthUserDetails;
import com.testModule.TestModule.Service.AuthService;
import com.testModule.TestModule.Service.PasswordResetService;
import com.testModule.TestModule.Service.RefreshTokenService;
import com.testModule.TestModule.Service.SelfAssessmentService;
import com.testModule.TestModule.Service.TopicBandService;
import com.testModule.TestModule.dto.TopicBandItem;
import com.testModule.TestModule.dto.AuthResponse;
import com.testModule.TestModule.dto.ChangePasswordRequest;
import com.testModule.TestModule.dto.LoginRequest;
import com.testModule.TestModule.dto.RegisterRequest;
import com.testModule.TestModule.dto.SelfAssessmentItem;
import com.testModule.TestModule.dto.UpdateProfileRequest;
import com.testModule.TestModule.dto.UserResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.List;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    // Cookie chi gui kem cac request /api/auth/** (refresh, logout) — khong di theo moi API khac
    private static final String REFRESH_COOKIE = "refresh_token";
    private static final String REFRESH_COOKIE_PATH = "/api/auth";

    private final AuthService authService;
    private final RefreshTokenService refreshTokenService;
    private final SelfAssessmentService selfAssessmentService;
    private final TopicBandService topicBandService;
    private final PasswordResetService passwordResetService;
    private final boolean secureCookie;

    public AuthController(
            AuthService authService,
            RefreshTokenService refreshTokenService,
            SelfAssessmentService selfAssessmentService,
            TopicBandService topicBandService,
            PasswordResetService passwordResetService,
            @Value("${jwt.refresh-cookie-secure}") boolean secureCookie) {
        this.authService = authService;
        this.refreshTokenService = refreshTokenService;
        this.selfAssessmentService = selfAssessmentService;
        this.topicBandService = topicBandService;
        this.passwordResetService = passwordResetService;
        this.secureCookie = secureCookie;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@RequestBody RegisterRequest request) {
        return withCookie(HttpStatus.CREATED, authService.register(request));
    }

    public record SendCodeRequest(String email) {
    }

    // Buoc 1 dang ky: gui ma xac nhan 6 so toi email
    @PostMapping("/register/send-code")
    public AuthService.SendCodeResult sendRegisterCode(@RequestBody SendCodeRequest request) {
        return authService.sendRegisterCode(request == null ? null : request.email());
    }

    // ---------- Quen mat khau ----------
    public record ResetTokenRequest(String token) {
    }

    public record ResetPasswordRequest(String token, String newPassword) {
    }

    // Buoc 1: gui link dat lai toi email (luon tra ve giong nhau du email co ton tai hay khong)
    @PostMapping("/password/forgot")
    public PasswordResetService.ForgotResult forgotPassword(@RequestBody SendCodeRequest request) {
        return passwordResetService.requestReset(request == null ? null : request.email());
    }

    // Mo link trong email: kiem tra link con hieu luc
    @PostMapping("/password/reset/verify")
    public PasswordResetService.VerifyResult verifyResetToken(@RequestBody ResetTokenRequest request) {
        return passwordResetService.verify(request == null ? null : request.token());
    }

    // Buoc 2: dat mat khau moi bang link
    @PostMapping("/password/reset")
    public ResponseEntity<Void> resetPassword(@RequestBody ResetPasswordRequest request) {
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dữ liệu gửi lên không hợp lệ.");
        }
        passwordResetService.reset(request.token(), request.newPassword());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@RequestBody LoginRequest request) {
        return withCookie(HttpStatus.OK, authService.login(request));
    }

    // Body: { "credential": "<ID token Google tra ve cho frontend>" }
    public record GoogleLoginRequest(String credential) {
    }

    @PostMapping("/google")
    public ResponseEntity<AuthResponse> loginWithGoogle(@RequestBody GoogleLoginRequest request) {
        return withCookie(HttpStatus.OK, authService.loginWithGoogle(request == null ? null : request.credential()));
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(
            @CookieValue(name = REFRESH_COOKIE, required = false) String refreshToken) {
        try {
            return withCookie(HttpStatus.OK, authService.refresh(refreshToken));
        } catch (ResponseStatusException ex) {
            // Token hong/het han -> xoa cookie luon de FE khong gui lai mai
            return ResponseEntity.status(ex.getStatusCode())
                    .header(HttpHeaders.SET_COOKIE, refreshCookie("", Duration.ZERO).toString())
                    .build();
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(name = REFRESH_COOKIE, required = false) String refreshToken) {
        authService.logout(refreshToken);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, refreshCookie("", Duration.ZERO).toString())
                .build();
    }

    @GetMapping("/me")
    public UserResponse me(Authentication authentication) {
        return UserResponse.from(currentUser(authentication).getUser());
    }

    @PostMapping("/me/onboarding")
    public UserResponse completeOnboarding(Authentication authentication) {
        return authService.completeOnboarding(currentUser(authentication).getUser().getId());
    }

    @GetMapping("/me/self-assessment")
    public List<SelfAssessmentItem> getSelfAssessment(Authentication authentication) {
        return selfAssessmentService.getForUser(currentUser(authentication).getUser().getId());
    }

    /** Chủ đề đã làm đủ 5 bài khác nhau -> năng lực tính từ bài thật, không cho tự đánh giá lại. */
    @GetMapping("/me/self-assessment/locked-topics")
    public List<String> getLockedSelfAssessmentTopics(Authentication authentication) {
        return selfAssessmentService.lockedTopics(currentUser(authentication).getUser().getId());
    }

    /** Luu tu danh gia + danh dau da hoan tat onboarding. Chủ đề đã khóa được giữ nguyên. */
    @PutMapping("/me/self-assessment")
    public UserResponse saveSelfAssessment(Authentication authentication, @RequestBody List<SelfAssessmentItem> items) {
        return selfAssessmentService.save(currentUser(authentication).getUser().getId(), items);
    }

    @GetMapping("/me/topic-bands")
    public List<TopicBandItem> getTopicBands(Authentication authentication) {
        return topicBandService.getForUser(currentUser(authentication).getUser().getId());
    }

    @PutMapping("/me/topic-bands")
    public List<TopicBandItem> saveTopicBands(Authentication authentication, @RequestBody List<TopicBandItem> items) {
        return topicBandService.save(currentUser(authentication).getUser().getId(), items);
    }

    @PutMapping("/me")
    public UserResponse updateProfile(Authentication authentication, @RequestBody UpdateProfileRequest request) {
        return authService.updateUser(currentUser(authentication).getUser().getId(), request.fullName(), request.email());
    }

    @PostMapping("/me/change-password")
    public ResponseEntity<Void> changePassword(Authentication authentication, @RequestBody ChangePasswordRequest request) {
        authService.changePassword(currentUser(authentication).getUser().getId(), request.currentPassword(), request.newPassword());
        return ResponseEntity.noContent().build();
    }

    private static AuthUserDetails currentUser(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof AuthUserDetails details)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Chưa đăng nhập.");
        }
        return details;
    }

    private ResponseEntity<AuthResponse> withCookie(HttpStatus status, AuthService.AuthSession session) {
        ResponseCookie cookie = refreshCookie(session.refreshToken(), refreshTokenService.getTtl());
        return ResponseEntity.status(status)
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .body(session.response());
    }

    private ResponseCookie refreshCookie(String value, Duration maxAge) {
        return ResponseCookie.from(REFRESH_COOKIE, value)
                .httpOnly(true)
                .secure(secureCookie)
                .sameSite("Strict")
                .path(REFRESH_COOKIE_PATH)
                .maxAge(maxAge)
                .build();
    }
}
