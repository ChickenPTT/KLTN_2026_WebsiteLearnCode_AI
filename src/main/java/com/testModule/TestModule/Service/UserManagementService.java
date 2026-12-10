package com.testModule.TestModule.Service;

import com.testModule.TestModule.Model.HistorySubmit;
import com.testModule.TestModule.Model.Role;
import com.testModule.TestModule.Model.User;
import com.testModule.TestModule.Repository.ContestAttemptRepository;
import com.testModule.TestModule.Repository.FlashcardStudyProgressRepository;
import com.testModule.TestModule.Repository.HistorySubmitRepository;
import com.testModule.TestModule.Repository.PasswordResetTokenRepository;
import com.testModule.TestModule.Repository.QuizRoundResultRepository;
import com.testModule.TestModule.Repository.QuizSessionRepository;
import com.testModule.TestModule.Repository.QuizWrongTermRepository;
import com.testModule.TestModule.Repository.RefreshTokenRepository;
import com.testModule.TestModule.Repository.SeasonRegistrationRepository;
import com.testModule.TestModule.Repository.UserRepository;
import com.testModule.TestModule.Repository.UserSelfAssessmentRepository;
import com.testModule.TestModule.Repository.UserTopicBandRepository;
import com.testModule.TestModule.dto.UserManagementDTO;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class UserManagementService {

    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    private final UserRepository userRepository;
    private final HistorySubmitRepository historySubmitRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final UserSelfAssessmentRepository selfAssessmentRepository;
    private final UserTopicBandRepository topicBandRepository;
    private final ContestAttemptRepository contestAttemptRepository;
    private final PasswordEncoder passwordEncoder;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final QuizWrongTermRepository quizWrongTermRepository;
    private final QuizRoundResultRepository quizRoundResultRepository;
    private final QuizSessionRepository quizSessionRepository;
    private final SeasonRegistrationRepository seasonRegistrationRepository;
    private final FlashcardStudyProgressRepository flashcardStudyProgressRepository;

    public UserManagementService(
            UserRepository userRepository,
            HistorySubmitRepository historySubmitRepository,
            RefreshTokenRepository refreshTokenRepository,
            UserSelfAssessmentRepository selfAssessmentRepository,
            UserTopicBandRepository topicBandRepository,
            ContestAttemptRepository contestAttemptRepository,
            PasswordEncoder passwordEncoder,
            PasswordResetTokenRepository passwordResetTokenRepository,
            QuizWrongTermRepository quizWrongTermRepository,
            QuizRoundResultRepository quizRoundResultRepository,
            QuizSessionRepository quizSessionRepository,
            SeasonRegistrationRepository seasonRegistrationRepository,
            FlashcardStudyProgressRepository flashcardStudyProgressRepository
    ) {
        this.passwordResetTokenRepository = passwordResetTokenRepository;
        this.contestAttemptRepository = contestAttemptRepository;
        this.userRepository = userRepository;
        this.historySubmitRepository = historySubmitRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.selfAssessmentRepository = selfAssessmentRepository;
        this.topicBandRepository = topicBandRepository;
        this.passwordEncoder = passwordEncoder;
        this.quizWrongTermRepository = quizWrongTermRepository;
        this.quizRoundResultRepository = quizRoundResultRepository;
        this.quizSessionRepository = quizSessionRepository;
        this.seasonRegistrationRepository = seasonRegistrationRepository;
        this.flashcardStudyProgressRepository = flashcardStudyProgressRepository;
    }

    @Transactional(readOnly = true)
    public List<UserManagementDTO> getAllUsers(Role roleFilter, String search) {
        String keyword = (search == null || search.isBlank()) ? null : search.trim();
        List<User> users = userRepository.searchUsers(roleFilter, keyword);
        return users.stream()
                .map(user -> UserManagementDTO.from(user, getSolvedCount(user.getId())))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public UserManagementDTO getUserById(Long id) {
        User user = findUser(id);
        return UserManagementDTO.from(user, getSolvedCount(id));
    }

    @Transactional
    public UserManagementDTO createUser(String fullName, String email, String password, Role role) {
        String normalizedEmail = normalizeEmail(email);
        String name = fullName == null ? "" : fullName.trim();
        validateFullName(name);
        validateEmail(normalizedEmail);
        validatePassword(password);
        if (role == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vai trò không hợp lệ.");
        }
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email đã được đăng ký.");
        }
        User user = new User();
        user.setFullName(name);
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setRole(role);
        user.setActive(true);
        user.setOnboardingCompleted(false);
        user = userRepository.save(user);
        return UserManagementDTO.from(user, 0);
    }

    @Transactional
    public UserManagementDTO updateUser(Long currentUserId, Long id, String fullName, String email, Role role) {
        User user = findUser(id);
        String normalizedEmail = normalizeEmail(email);
        String name = fullName == null ? "" : fullName.trim();
        validateFullName(name);
        validateEmail(normalizedEmail);
        if (role == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vai trò không hợp lệ.");
        }
        if (Objects.equals(currentUserId, id) && role != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể tự hạ quyền tài khoản quản trị của chính mình.");
        }
        if (!user.getEmail().equals(normalizedEmail) && userRepository.existsByEmail(normalizedEmail)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email đã được đăng ký.");
        }

        user.setFullName(name);
        user.setEmail(normalizedEmail);
        user.setRole(role);
        user = userRepository.save(user);
        return UserManagementDTO.from(user, getSolvedCount(id));
    }

    @Transactional
    public UserManagementDTO toggleUserStatus(Long currentUserId, Long id) {
        if (Objects.equals(currentUserId, id)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể tự khóa tài khoản của chính mình.");
        }
        User user = findUser(id);
        user.setActive(!user.isActive());
        user = userRepository.save(user);
        if (!user.isActive()) {
            // Khoa tai khoan -> thu hoi moi phien dang nhap dang mo
            refreshTokenRepository.revokeAllByUserId(id);
        }
        return UserManagementDTO.from(user, getSolvedCount(id));
    }

    @Transactional
    public void deleteUser(Long currentUserId, Long id) {
        if (Objects.equals(currentUserId, id)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể tự xóa tài khoản của chính mình.");
        }
        if (!userRepository.existsById(id)) {
            throw notFound();
        }
        historySubmitRepository.deleteByStudentId(id);
        refreshTokenRepository.deleteByUserId(id);
        passwordResetTokenRepository.deleteByUserId(id);
        selfAssessmentRepository.deleteByUserId(id);
        topicBandRepository.deleteByUserId(id);
        flashcardStudyProgressRepository.deleteByUserId(id);
        // Xóa dữ liệu quiz theo thứ tự khóa ngoại: thuật ngữ sai -> kết quả vòng -> phiên.
        quizWrongTermRepository.deleteByUserId(id);
        quizRoundResultRepository.deleteByUserId(id);
        quizSessionRepository.deleteByUserId(id);
        seasonRegistrationRepository.deleteByUserId(id);
        // Xóa lượt thi (cascade xóa các bài trong lượt).
        contestAttemptRepository.deleteAll(contestAttemptRepository.findByUserId(id));
        contestAttemptRepository.flush();
        userRepository.deleteById(id);
    }

    private User findUser(Long id) {
        return userRepository.findById(id).orElseThrow(UserManagementService::notFound);
    }

    private int getSolvedCount(Long userId) {
        return (int) historySubmitRepository.findByStudentId(userId).stream()
                .filter(HistorySubmit::isPassed)
                .map(h -> h.getProblem().getId())
                .distinct()
                .count();
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng.");
    }

    private static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private static void validateEmail(String email) {
        if (!EMAIL.matcher(email).matches() || email.length() > 255) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email không hợp lệ.");
        }
    }

    private static void validatePassword(String password) {
        if (password == null || password.length() < 8 || password.length() > 32) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu phải từ 8 đến 32 ký tự.");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu chứa quá nhiều ký tự đặc biệt.");
        }
    }

    private static void validateFullName(String fullName) {
        if (fullName.length() < 2 || fullName.length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Họ tên không hợp lệ.");
        }
    }

    @Transactional(readOnly = true)
    public List<com.testModule.TestModule.Controller.HistoryController.HistoryItem> getUserHistory(Long userId) {
        findUser(userId);
        return historySubmitRepository.findByStudentIdOrderBySubmittedAtDesc(userId).stream()
                .map(UserManagementService::toHistoryItem)
                .collect(Collectors.toList());
    }

    private static com.testModule.TestModule.Controller.HistoryController.HistoryItem toHistoryItem(HistorySubmit h) {
        com.testModule.TestModule.Model.Problem p = h.getProblem();
        String title = problemTitle(p);
        return new com.testModule.TestModule.Controller.HistoryController.HistoryItem(
                h.getId(),
                p.getId(),
                title,
                p.getTopic(),
                p.getLevel(),
                h.isPassed(),
                h.getSubmittedAt(),
                h.getLanguageId() != null ? h.getLanguageId() : p.getLanguageId(),
                h.getPassedCount(),
                h.getTotalCount(),
                h.getMaxTime(),
                h.getMaxMemory(),
                h.getAiSeverity()
        );
    }

    private static String problemTitle(com.testModule.TestModule.Model.Problem p) {
        if (p.getTemplate() != null && p.getTemplate().getName() != null && !p.getTemplate().getName().isBlank()) {
            return p.getTemplate().getName();
        }
        String statement = p.getStatement() == null ? "" : p.getStatement();
        String[] lines = statement.split("\n");
        for (String line : lines) {
            String trimmed = line.replaceAll("^[#*\\->\\s]+|[*`]+", "").trim();
            if (!trimmed.isEmpty()) {
                return trimmed.length() > 80 ? trimmed.substring(0, 77) + "..." : trimmed;
            }
        }
        return "Bài tập #" + p.getId();
    }
}
