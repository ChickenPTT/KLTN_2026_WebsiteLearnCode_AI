package com.testModule.TestModule.Service;

import com.testModule.TestModule.Model.PasswordResetToken;
import com.testModule.TestModule.Model.User;
import com.testModule.TestModule.Repository.PasswordResetTokenRepository;
import com.testModule.TestModule.Repository.RefreshTokenRepository;
import com.testModule.TestModule.Repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.HtmlUtils;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;

/*
 * Quen mat khau (dat lai qua link gui email):
 * 1. Nguoi dung nhap email -> neu email co tai khoan thi gui link, han 30 phut.
 *    Luon tra ve cung 1 thong bao du email co ton tai hay khong -> khong do duoc email nao da dang ky.
 * 2. Bam link -> trang dat mat khau moi -> gui token + mat khau moi len.
 * 3. Doi xong: link bi huy, moi phien dang nhap cu (tren cac thiet bi khac) bi dang xuat.
 */
@Service
public class PasswordResetService {

    public static final int RESEND_SECONDS = 60;
    public static final int TTL_MINUTES = 30;
    private static final Duration TTL = Duration.ofMinutes(TTL_MINUTES);
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);

    private final PasswordResetTokenRepository tokenRepository;
    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;
    private final String frontendUrl;

    public PasswordResetService(PasswordResetTokenRepository tokenRepository,
                                UserRepository userRepository,
                                RefreshTokenRepository refreshTokenRepository,
                                PasswordEncoder passwordEncoder,
                                EmailService emailService,
                                @Value("${app.frontend-url:http://localhost:5173}") String frontendUrl) {
        this.tokenRepository = tokenRepository;
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
        this.frontendUrl = frontendUrl == null ? "" : frontendUrl.trim().replaceAll("/+$", "");
    }

    public record ForgotResult(int resendAfterSeconds, int expiresInMinutes) {
    }

    public record VerifyResult(String maskedEmail) {
    }

    @Transactional
    public ForgotResult requestReset(String rawEmail) {
        String email = AuthService.normalizeEmail(rawEmail);
        AuthService.validateEmail(email);
        if (!emailService.isConfigured()) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "Hệ thống chưa cấu hình gửi email, vui lòng liên hệ quản trị viên.");
        }
        ForgotResult result = new ForgotResult(RESEND_SECONDS, TTL_MINUTES);

        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null || !user.isActive()) {
            // Khong bao "email chua dang ky" -> nguoi ngoai khong do duoc danh sach email
            return result;
        }
        PasswordResetToken last = tokenRepository.findFirstByUserIdOrderByCreatedAtDesc(user.getId()).orElse(null);
        if (last != null && last.getCreatedAt().plusSeconds(RESEND_SECONDS).isAfter(Instant.now())) {
            // Vua gui xong -> khong gui them (chong spam hop thu), van tra ve nhu binh thuong
            return result;
        }

        // Moi user chi giu 1 link moi nhat -> link cu het tac dung
        tokenRepository.deleteByUserId(user.getId());
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        PasswordResetToken token = new PasswordResetToken();
        token.setUser(user);
        token.setTokenHash(hash(raw));
        token.setExpiresAt(Instant.now().plus(TTL));
        tokenRepository.save(token);

        String link = frontendUrl + "/#reset-password?token=" + raw;
        // Gui loi -> exception -> rollback, khong luu link
        emailService.send(user.getEmail(), "Đặt lại mật khẩu Mnemonic", buildEmail(user.getFullName(), link));
        log.info("Da gui link dat lai mat khau cho user id={}", user.getId());
        return result;
    }

    /** Kiem tra link con dung duoc khong (mo trang dat lai mat khau) */
    @Transactional(readOnly = true)
    public VerifyResult verify(String rawToken) {
        return new VerifyResult(maskEmail(findValid(rawToken).getUser().getEmail()));
    }

    @Transactional
    public void reset(String rawToken, String newPassword) {
        PasswordResetToken token = findValid(rawToken);
        AuthService.validatePassword(newPassword);
        User user = token.getUser();
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        // Link chi dung 1 lan + dang xuat moi thiet bi (phong truong hop bi lo mat khau cu)
        tokenRepository.deleteByUserId(user.getId());
        refreshTokenRepository.revokeAllByUserId(user.getId());
        log.info("User id={} da dat lai mat khau qua email", user.getId());
    }

    private PasswordResetToken findValid(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw invalidLink();
        }
        PasswordResetToken token = tokenRepository.findByTokenHash(hash(rawToken.trim())).orElseThrow(PasswordResetService::invalidLink);
        if (token.isExpired() || !token.getUser().isActive()) {
            throw invalidLink();
        }
        return token;
    }

    private static ResponseStatusException invalidLink() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Link đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu link mới.");
    }

    private static String maskEmail(String email) {
        int at = email.indexOf('@');
        if (at <= 0) {
            return email;
        }
        String name = email.substring(0, at);
        String visible = name.length() <= 2 ? name.substring(0, 1) : name.substring(0, 2);
        return visible + "***" + email.substring(at);
    }

    private static String hash(String raw) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private static String buildEmail(String fullName, String link) {
        String name = fullName == null || fullName.isBlank() ? "bạn" : HtmlUtils.htmlEscape(fullName);
        String safeLink = HtmlUtils.htmlEscape(link);
        return """
                <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px">
                  <h2 style="color:#6d28d9;margin-top:0">Đặt lại mật khẩu</h2>
                  <p>Xin chào %s,</p>
                  <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản Mnemonic của bạn. Bấm nút bên dưới để tạo mật khẩu mới:</p>
                  <p style="text-align:center;margin:28px 0">
                    <a href="%s" style="background:#6d28d9;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:bold;display:inline-block">Đặt lại mật khẩu</a>
                  </p>
                  <p>Link có hiệu lực trong <b>%d phút</b> và chỉ dùng được một lần.</p>
                  <p style="color:#6b7280;font-size:13px">Nếu nút không bấm được, hãy sao chép đường dẫn sau vào trình duyệt:<br><span style="word-break:break-all">%s</span></p>
                  <p style="color:#6b7280;font-size:13px">Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này. Mật khẩu hiện tại vẫn được giữ nguyên.</p>
                </div>
                """.formatted(name, safeLink, TTL_MINUTES, safeLink);
    }
}
