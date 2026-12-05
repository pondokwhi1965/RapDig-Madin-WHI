import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { SESSION_STORAGE_KEY } from '../constants';
import { dataRepository } from '../repositories';
import type { ClassRoom, User, UserRole } from '../types';
import { hashPassword } from '../utils/crypto';
import type { LoginSecurityCaptureResult } from '../utils/loginSecurityCapture';
import { canUserAccessClass } from '../utils/roleHelper';

interface AuthContextValue {
  user: User | null;
  role: UserRole | null;
  assigned_class_ids: string[];
  loading: boolean;
  login: (
    username: string,
    password: string,
    securityCapture?: LoginSecurityCaptureResult | null
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  canAccessClass: (classId: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [classesCache, setClassesCache] = useState<ClassRoom[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        await dataRepository.ensureSeeded();
        const savedUserId = sessionStorage.getItem(SESSION_STORAGE_KEY);
        if (savedUserId) {
          const found = await dataRepository.get('users', savedUserId);
          if (found && found.is_active && mounted) {
            dataRepository.setActor(found);
            setUser(found);
            const clsList = await dataRepository.list('classes');
            if (mounted) setClassesCache(clsList);
          } else {
            sessionStorage.removeItem(SESSION_STORAGE_KEY);
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    init();
    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(
    async (
      username: string,
      password: string,
      securityCapture?: LoginSecurityCaptureResult | null
    ) => {
      await dataRepository.ensureSeeded();
      const cleanUser = username.trim().toLowerCase();
      // Temporarily clear actor to query users table during login
      dataRepository.setActor(null);
      const users = await dataRepository.list('users');
      const matched = users.find((u) => u.username.toLowerCase() === cleanUser);

      const securityMeta = securityCapture
        ? {
            security_location: securityCapture.location,
            security_photo_data_url: securityCapture.photoDataUrl,
          }
        : undefined;
      const securitySuffix = securityCapture
        ? ` [Lokasi: ${securityCapture.locationNote} | Kamera: ${securityCapture.cameraNote}]`
        : '';

      if (!matched) {
        await dataRepository.logActivity(
          'LOGIN_FAILED',
          `Percobaan login gagal untuk username "${username}".${securitySuffix}`,
          {
            user_id: null,
            actor_name: username.toUpperCase() || 'ANONIM',
          },
          securityMeta
        );
        return { ok: false, error: 'Username atau password tidak sesuai.' };
      }

      if (!matched.is_active) {
        await dataRepository.logActivity(
          'LOGIN_BLOCKED',
          `Akun nonaktif "${matched.username}" mencoba login.${securitySuffix}`,
          {
            user_id: matched.id,
            actor_name: matched.full_name,
          },
          securityMeta
        );
        return { ok: false, error: 'Akun Anda sedang dinonaktifkan. Hubungi Super Admin.' };
      }

      const passHash = await hashPassword(password);
      if (matched.password_hash !== passHash) {
        await dataRepository.logActivity(
          'LOGIN_FAILED',
          `Password salah untuk akun "${matched.username}".${securitySuffix}`,
          {
            user_id: matched.id,
            actor_name: matched.full_name,
          },
          securityMeta
        );
        return { ok: false, error: 'Username atau password tidak sesuai.' };
      }

      dataRepository.setActor(matched);
      sessionStorage.setItem(SESSION_STORAGE_KEY, matched.id);
      setUser(matched);
      const clsList = await dataRepository.list('classes');
      setClassesCache(clsList);
      await dataRepository.logActivity(
        'LOGIN',
        `Berhasil login sebagai ${matched.role}.${securitySuffix}`,
        undefined,
        securityMeta
      );
      return { ok: true };
    },
    []
  );

  const logout = useCallback(async () => {
    if (user) {
      await dataRepository.logActivity('LOGOUT', `Logout dari sistem.`);
    }
    dataRepository.setActor(null);
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    setUser(null);
  }, [user]);

  const refreshUser = useCallback(async () => {
    const savedUserId = user?.id ?? sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!savedUserId) return;
    const found = await dataRepository.get('users', savedUserId);
    if (found && found.is_active) {
      dataRepository.setActor(found);
      setUser(found);
      const clsList = await dataRepository.list('classes');
      setClassesCache(clsList);
    }
  }, [user?.id]);

  const canAccessClass = useCallback(
    (classId: string) => {
      if (!user) return false;
      const cls = classesCache.find((c) => c.id === classId);
      return canUserAccessClass(user, cls, classId);
    },
    [user, classesCache]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role ?? null,
        assigned_class_ids: user?.assigned_class_ids ?? [],
        loading,
        login,
        logout,
        refreshUser,
        canAccessClass,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  return ctx;
}
