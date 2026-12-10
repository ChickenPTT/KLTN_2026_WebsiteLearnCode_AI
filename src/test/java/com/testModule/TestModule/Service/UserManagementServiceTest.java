package com.testModule.TestModule.Service;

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
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;

import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserManagementServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private HistorySubmitRepository historySubmitRepository;
    @Mock
    private RefreshTokenRepository refreshTokenRepository;
    @Mock
    private UserSelfAssessmentRepository selfAssessmentRepository;
    @Mock
    private UserTopicBandRepository topicBandRepository;
    @Mock
    private ContestAttemptRepository contestAttemptRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private PasswordResetTokenRepository passwordResetTokenRepository;
    @Mock
    private QuizWrongTermRepository quizWrongTermRepository;
    @Mock
    private QuizRoundResultRepository quizRoundResultRepository;
    @Mock
    private QuizSessionRepository quizSessionRepository;
    @Mock
    private SeasonRegistrationRepository seasonRegistrationRepository;
    @Mock
    private FlashcardStudyProgressRepository flashcardStudyProgressRepository;

    @InjectMocks
    private UserManagementService service;

    @Test
    void deleteUserRemovesDependentRecordsBeforeTheUser() {
        Long userId = 12L;
        when(userRepository.existsById(userId)).thenReturn(true);
        when(contestAttemptRepository.findByUserId(userId)).thenReturn(List.of());

        service.deleteUser(1L, userId);

        InOrder deletionOrder = inOrder(
                quizWrongTermRepository,
                quizRoundResultRepository,
                quizSessionRepository,
                seasonRegistrationRepository,
                userRepository
        );
        deletionOrder.verify(quizWrongTermRepository).deleteByUserId(userId);
        deletionOrder.verify(quizRoundResultRepository).deleteByUserId(userId);
        deletionOrder.verify(quizSessionRepository).deleteByUserId(userId);
        deletionOrder.verify(seasonRegistrationRepository).deleteByUserId(userId);
        deletionOrder.verify(userRepository).deleteById(userId);
        verify(flashcardStudyProgressRepository).deleteByUserId(userId);
    }
}