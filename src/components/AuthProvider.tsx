"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  deriveAuthSecret,
  exportPublicKeyJwk,
  generateRsaKeyPair,
  unwrapPrivateKeyEnvelope,
  wrapPrivateKeyEnvelope,
} from "@/lib/crypto-client";
import {
  clearLocalPrivateKey,
  loadLocalPrivateKey,
  storeLocalPrivateKey,
  wipeAllLocalCryptoState,
} from "@/lib/keystore-client";
import { E2EE_ROLES, type SessionUser } from "@/lib/types";

export type UnlockStatus =
  | "anonymous"
  | "unlocked"
  | "locked"
  | "not_applicable";

interface LoginResult {
  ok: boolean;
  error?: string;
  code?: string;
  redirectTo?: string;
  user?: SessionUser;
  requiresActivation?: boolean;
}

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  privateKey: CryptoKey | null;
  encryptedPrivateKey: string | null;
  unlockStatus: UnlockStatus;
  refreshSession: () => Promise<void>;
  loginWithCredentials: (
    alias: string,
    password: string,
    portal: "JAMAAH" | "PENGURUS"
  ) => Promise<LoginResult>;
  registerWithCredentials: (
    alias: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; user?: SessionUser }>;
  activateStaffAccount: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string; user?: SessionUser }>;
  unlockWithPassword: (
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  shredLocalState: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [privateKey, setPrivateKey] = useState<CryptoKey | null>(null);
  const [encryptedPrivateKey, setEncryptedPrivateKey] = useState<string | null>(
    null
  );

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        setPrivateKey(null);
        setEncryptedPrivateKey(null);
        return;
      }
      const data = (await res.json()) as {
        user: SessionUser | null;
        encryptedPrivateKey?: string | null;
      };
      if (!data.user) {
        setUser(null);
        setPrivateKey(null);
        setEncryptedPrivateKey(null);
        return;
      }

      setUser(data.user);
      setEncryptedPrivateKey(data.encryptedPrivateKey ?? null);

      if (data.user.hasE2EEKeys) {
        const localKey = await loadLocalPrivateKey(data.user.id);
        setPrivateKey(localKey);
      } else {
        setPrivateKey(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const loginWithCredentials = useCallback(
    async (
      alias: string,
      password: string,
      portal: "JAMAAH" | "PENGURUS"
    ): Promise<LoginResult> => {
      try {
        const cleanAlias = alias.trim();
        const authSecret = await deriveAuthSecret(cleanAlias, password);
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ alias: cleanAlias, authSecret, portal }),
        });
        const data = (await res.json()) as {
          error?: string;
          code?: string;
          redirectTo?: string;
          user?: SessionUser;
          encryptedPrivateKey?: string | null;
          requiresActivation?: boolean;
        };

        if (!res.ok || !data.user) {
          return {
            ok: false,
            error: data.error || "Login gagal. Periksa username dan password.",
            code: data.code,
            redirectTo: data.redirectTo,
          };
        }

        let unlockedKey: CryptoKey | null = null;
        if (
          !data.requiresActivation &&
          data.user.hasE2EEKeys &&
          data.encryptedPrivateKey
        ) {
          unlockedKey = await unwrapPrivateKeyEnvelope(
            data.encryptedPrivateKey,
            cleanAlias,
            password
          );
          await storeLocalPrivateKey(data.user.id, unlockedKey);
        }

        setUser(data.user);
        setEncryptedPrivateKey(data.encryptedPrivateKey ?? null);
        setPrivateKey(unlockedKey);

        return {
          ok: true,
          user: data.user,
          requiresActivation: Boolean(data.requiresActivation),
        };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : "Terjadi kesalahan saat memproses autentikasi di browser.",
        };
      }
    },
    []
  );

  const registerWithCredentials = useCallback(
    async (alias: string, password: string) => {
      try {
        const cleanAlias = alias.trim();
        const [authSecret, keyPair] = await Promise.all([
          deriveAuthSecret(cleanAlias, password),
          generateRsaKeyPair(),
        ]);
        const [publicKeyJwk, wrappedEnvelope] = await Promise.all([
          exportPublicKeyJwk(keyPair.publicKey),
          wrapPrivateKeyEnvelope(keyPair.privateKey, cleanAlias, password),
        ]);

        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            alias: cleanAlias,
            authSecret,
            role: "JAMAAH",
            publicKeyJwk,
            encryptedPrivateKey: wrappedEnvelope,
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          user?: SessionUser;
          encryptedPrivateKey?: string | null;
        };

        if (!res.ok || !data.user) {
          return {
            ok: false,
            error: data.error || "Registrasi gagal.",
          };
        }

        const nonExtractableKey = await unwrapPrivateKeyEnvelope(
          wrappedEnvelope,
          cleanAlias,
          password
        );
        await storeLocalPrivateKey(data.user.id, nonExtractableKey);

        setUser(data.user);
        setEncryptedPrivateKey(wrappedEnvelope);
        setPrivateKey(nonExtractableKey);

        return { ok: true, user: data.user };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : "Gagal membangkitkan kunci kriptografi di browser.",
        };
      }
    },
    []
  );

  const activateStaffAccount = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!user) {
        return { ok: false, error: "Sesi akun tidak ditemukan." };
      }
      try {
        const [currentAuthSecret, newAuthSecret] = await Promise.all([
          deriveAuthSecret(user.alias, currentPassword),
          deriveAuthSecret(user.alias, newPassword),
        ]);

        const needsE2EE = E2EE_ROLES.includes(user.role);
        let publicKeyJwk: string | undefined;
        let encryptedPrivateKeyStr: string | undefined;
        let localUnlockedKey: CryptoKey | null = null;

        if (needsE2EE) {
          const pair = await generateRsaKeyPair();
          publicKeyJwk = await exportPublicKeyJwk(pair.publicKey);
          encryptedPrivateKeyStr = await wrapPrivateKeyEnvelope(
            pair.privateKey,
            user.alias,
            newPassword
          );
          localUnlockedKey = await unwrapPrivateKeyEnvelope(
            encryptedPrivateKeyStr,
            user.alias,
            newPassword
          );
        }

        const res = await fetch("/api/auth/activate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentAuthSecret,
            newAuthSecret,
            publicKeyJwk,
            encryptedPrivateKey: encryptedPrivateKeyStr,
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          user?: SessionUser;
          encryptedPrivateKey?: string | null;
        };

        if (!res.ok || !data.user) {
          return {
            ok: false,
            error: data.error || "Aktivasi akun gagal.",
          };
        }

        if (localUnlockedKey) {
          await storeLocalPrivateKey(data.user.id, localUnlockedKey);
        }

        setUser(data.user);
        setEncryptedPrivateKey(data.encryptedPrivateKey ?? null);
        setPrivateKey(localUnlockedKey);

        return { ok: true, user: data.user };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : "Gagal mengaktivasi akun dan membangkitkan kunci privasi.",
        };
      }
    },
    [user]
  );

  const unlockWithPassword = useCallback(
    async (password: string) => {
      if (!user || !encryptedPrivateKey) {
        return { ok: false, error: "Amplop kunci terenkripsi tidak ditemukan." };
      }
      try {
        const unlocked = await unwrapPrivateKeyEnvelope(
          encryptedPrivateKey,
          user.alias,
          password
        );
        await storeLocalPrivateKey(user.id, unlocked);
        setPrivateKey(unlocked);
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: "Password tidak sesuai untuk membuka pesan pribadi.",
        };
      }
    },
    [user, encryptedPrivateKey]
  );

  const logout = useCallback(async () => {
    const activeId = user?.id;
    await fetch("/api/auth/logout", { method: "POST" });
    if (activeId) {
      await clearLocalPrivateKey(activeId);
    }
    setUser(null);
    setPrivateKey(null);
    setEncryptedPrivateKey(null);
  }, [user]);

  const shredLocalState = useCallback(async () => {
    await wipeAllLocalCryptoState();
    setUser(null);
    setPrivateKey(null);
    setEncryptedPrivateKey(null);
  }, []);

  const unlockStatus: UnlockStatus = !user
    ? "anonymous"
    : !user.hasE2EEKeys
    ? "not_applicable"
    : privateKey
    ? "unlocked"
    : "locked";

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        privateKey,
        encryptedPrivateKey,
        unlockStatus,
        refreshSession,
        loginWithCredentials,
        registerWithCredentials,
        activateStaffAccount,
        unlockWithPassword,
        logout,
        shredLocalState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider");
  }
  return ctx;
}
