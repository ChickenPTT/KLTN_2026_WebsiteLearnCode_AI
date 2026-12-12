import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  ApiError,
  BackendUnavailableError,
  authApi,
  selfAssessmentApi,
  topicBandsApi,
  refreshSession,
  setAccessToken,
  setSessionExpiredHandler,
  type AuthResponse,
  type BackendUser,
} from '@/lib/api';
import type { SkillLevel, TopicScore, UserRole } from '@/types';
import { clearLegacyBands, readLegacyBands, type TopicBands } from '@/lib/progress';

const SKILL_LEVELS: SkillLevel[] = ['beginner', 'basic', 'intermediate', 'advanced', 'expert'];

function toTopicScores(items: { topic: string; level: string }[]): TopicScore[] {
  return items
    .map((item) => ({ topic: item.topic, level: (item.level ?? '').toLowerCase() as SkillLevel }))
    .filter((score) => SKILL_LEVELS.includes(score.level));
}

function toTopicBands(items: { topic: string; bandIndex: number }[]): TopicBands {
  const result: TopicBands = {};
  items.forEach((item) => {
    if (item && typeof item.topic === 'string' && Number.isInteger(item.bandIndex)) {
      result[item.topic] = item.bandIndex;
    }
  });
  return result;
}

function toErrorMessage(error: unknown, defaultMessage: string): string {
  if (error instanceof ApiError || error instanceof BackendUnavailableError) {
    return error.message;
  }
  return defaultMessage;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isNewUser?: boolean;
}

export interface AuthResult {
  success: boolean;
  isNewUser?: boolean;
  role?: UserRole;
}

interface AuthContextValue {
  user: AuthUser | null;
  /** true khi dang khoi phuc phien luc mo trang (goi /refresh) — RequireAuth cho, chua redirect */
  initializing: boolean;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<AuthResult>;
  signup: (name: string, email: string, password: string, code?: string) => Promise<AuthResult>;
  /** Gui ma xac nhan dang ky. Tra ve null neu loi (loi nam trong `error`) */
  requestSignupCode: (email: string) => Promise<{ required: boolean; resendAfterSeconds: number } | null>;
  loginWithGoogle: (credential: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
  /** Doc trinh do tu danh gia cua user hien tai ([] neu chua co) */
  getSelfAssessment: () => Promise<TopicScore[]>;
  /** Chu de da lam du 5 bai khac nhau -> nang luc tinh tu bai that, khong cho tu danh gia lai */
  getLockedSelfAssessmentTopics: () => Promise<string[]>;
  /** Luu tu danh gia + danh dau da xong onboarding. Nem loi neu luu that bai. */
  saveSelfAssessment: (scores: TopicScore[]) => Promise<void>;
  /** Band nang luc hien tai theo chu de (deadband). Tu chuyen du lieu localStorage cu len backend. */
  getTopicBands: () => Promise<TopicBands>;
  /** Cap nhat band cho cac chu de thay doi */
  saveTopicBands: (updates: { topic: string; bandIndex: number }[]) => Promise<void>;
  updateUser: (updatedData: Partial<AuthUser>) => void;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toAuthUser(backendUser: BackendUser): AuthUser {
  const role = backendUser.role.toLowerCase() as UserRole;
  return {
    id: String(backendUser.id),
    name: backendUser.fullName,
    email: backendUser.email,
    role,
    isNewUser: role === 'student' && !backendUser.onboardingCompleted,
  };
}

function toResult(user: AuthUser): AuthResult {
  return { success: true, isNewUser: user.isNewUser ?? false, role: user.role };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  // Khoi phuc phien khi mo trang: doi refresh cookie lay access token
  useEffect(() => {
    let cancelled = false;
    setSessionExpiredHandler(() => setUser(null));

    (async () => {
      try {
        const session = await refreshSession();
        if (!cancelled) {
          if (session) {
            setUser(toAuthUser(session.user));
          } else {
            setUser(null);
          }
        }
      } catch {
        if (!cancelled) {
          setUser(null);
        }
      }
      if (!cancelled) {
        setInitializing(false);
      }
    })();

    return () => {
      cancelled = true;
      setSessionExpiredHandler(null);
    };
  }, []);

  const updateUser = (updatedData: Partial<AuthUser>) => {
    setUser((previousUser) => {
      if (!previousUser) {
        return null;
      }
      return { ...previousUser, ...updatedData };
    });
  };

  const applySession = (session: AuthResponse): AuthResult => {
    setAccessToken(session.accessToken);
    const authUser = toAuthUser(session.user);
    setUser(authUser);
    return toResult(authUser);
  };

  const runAuthRequest = async (apiCall: () => Promise<AuthResponse>): Promise<AuthResult> => {
    setLoading(true);
    setError(null);
    try {
      const session = await apiCall();
      return applySession(session);
    } catch (requestError) {
      setError(toErrorMessage(requestError, 'Đã có lỗi xảy ra.'));
      return { success: false };
    } finally {
      setLoading(false);
    }
  };

  const login = (email: string, password: string) => {
    return runAuthRequest(() => authApi.login(email, password));
  };

  const signup = (name: string, email: string, password: string, code?: string) => {
    return runAuthRequest(() => authApi.register(name, email, password, code));
  };

  const requestSignupCode = async (email: string) => {
    setLoading(true);
    setError(null);
    try {
      return await authApi.sendRegisterCode(email);
    } catch (requestError) {
      setError(toErrorMessage(requestError, 'Không gửi được mã xác nhận.'));
      return null;
    } finally {
      setLoading(false);
    }
  };

  const loginWithGoogle = (credential: string) => {
    return runAuthRequest(() => authApi.google(credential));
  };

  const logout = async () => {
    // Xoa state client truoc (dong bo) de man hinh dieu huong ngay khong bi "nhay" ve trang cua user cu
    setAccessToken(null);
    setUser(null);
    try {
      await authApi.logout(); // thu hoi refresh token + xoa cookie
    } catch {
      // backend loi van coi nhu da dang xuat phia client
    }
  };

  const completeOnboarding = async () => {
    if (!user?.isNewUser) {
      return;
    }
    try {
      await authApi.completeOnboarding();
    } catch {
      // khong chan UI; lan dang nhap sau se hien onboarding lai
    }
    updateUser({ isNewUser: false });
  };

  const userId = user?.id;

  const getSelfAssessment = useCallback(async (): Promise<TopicScore[]> => {
    if (!userId) {
      return [];
    }
    const items = await selfAssessmentApi.get();
    return toTopicScores(items);
  }, [userId]);

  const getLockedSelfAssessmentTopics = useCallback(async (): Promise<string[]> => {
    if (!userId) {
      return [];
    }
    return selfAssessmentApi.lockedTopics();
  }, [userId]);

  const saveSelfAssessment = async (scores: TopicScore[]) => {
    if (!user) {
      throw new Error('Bạn cần đăng nhập để lưu đánh giá.');
    }
    const items = scores.map((score) => ({ topic: score.topic, level: score.level }));
    await selfAssessmentApi.save(items);
    updateUser({ isNewUser: false });
  };

  const getTopicBands = useCallback(async (): Promise<TopicBands> => {
    if (!userId) {
      return {};
    }
    const remoteBands = toTopicBands(await topicBandsApi.get());

    const legacyBands = readLegacyBands(userId);
    const hasLegacyBands = Object.keys(legacyBands).length > 0;
    if (hasLegacyBands) {
      // Chuyen band cu trong localStorage len backend (chi chu de backend chua co)
      const remoteTopics = Object.keys(remoteBands).map((topic) => topic.toLowerCase());
      const missingEntries = Object.entries(legacyBands).filter(
        ([topic]) => !remoteTopics.includes(topic.toLowerCase()),
      );
      if (missingEntries.length > 0) {
        await topicBandsApi.save(missingEntries.map(([topic, bandIndex]) => ({ topic, bandIndex })));
        missingEntries.forEach(([topic, bandIndex]) => {
          remoteBands[topic] = bandIndex;
        });
      }
      clearLegacyBands(userId);
    }
    return remoteBands;
  }, [userId]);

  const saveTopicBands = useCallback(
    async (updates: { topic: string; bandIndex: number }[]) => {
      if (!userId || updates.length === 0) {
        return;
      }
      await topicBandsApi.save(updates);
    },
    [userId],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        initializing,
        loading,
        error,
        clearError,
        updateUser,
        login,
        signup,
        requestSignupCode,
        loginWithGoogle,
        logout,
        completeOnboarding,
        getSelfAssessment,
        getLockedSelfAssessmentTopics,
        saveSelfAssessment,
        getTopicBands,
        saveTopicBands,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/** Hook dùng trong bất kỳ component nào trong cây */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return context;
}

/** Trang mac dinh sau khi dang nhap theo vai tro */
export function homePathFor(user: AuthUser): string {
  if (user.role === 'admin' || user.role === 'teacher') {
    return '/admin';
  }
  if (user.isNewUser) {
    return '/onboarding';
  }
  return '/topics';
}
