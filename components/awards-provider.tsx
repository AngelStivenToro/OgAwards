"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  type AwardCategory,
  DEFAULT_ROOM_CODE,
  type GalaPhase,
  INITIAL_CATEGORIES,
  INITIAL_PARTICIPANTS,
  type Participant,
  type UserRole,
  type UserSession,
  VOTING_DURATION_SECONDS,
} from "@/lib/awards-data";

const STORAGE_STATE_KEY = "og-awards-gala-state-v1";
const STORAGE_SESSION_KEY = "og-awards-user-session-v1";
const CHANNEL_NAME = "og-awards-live-channel";

interface SharedGalaState {
  roomCode: string;
  phase: GalaPhase;
  currentCategoryIndex: number;
  timerSeconds: number;
  categories: AwardCategory[];
  participants: Participant[];
  updatedAt: number;
}

interface LocalUserState {
  session: UserSession | null;
  userVotes: Record<string, string>;
}

interface StoreSnapshot {
  gala: SharedGalaState;
  user: LocalUserState;
}

interface AwardsContextValue {
  roomCode: string;
  phase: GalaPhase;
  currentCategoryIndex: number;
  currentCategory: AwardCategory;
  timerSeconds: number;
  categories: AwardCategory[];
  participants: Participant[];
  session: UserSession | null;
  userVotes: Record<string, string>;
  hydrated: boolean;
  login: (payload: {
    name: string;
    avatar: string;
    roomCode: string;
    role: UserRole;
  }) => void;
  logout: () => void;
  setPhase: (phase: GalaPhase) => void;
  selectCategory: (index: number) => void;
  nextCategory: () => void;
  prevCategory: () => void;
  castVote: (categoryId: string, nomineeId: string) => void;
  simulateFriendVotes: () => void;
  resetGala: () => void;
}

const DEFAULT_GALA_STATE: SharedGalaState = {
  roomCode: DEFAULT_ROOM_CODE,
  phase: "lobby",
  currentCategoryIndex: 0,
  timerSeconds: VOTING_DURATION_SECONDS,
  categories: INITIAL_CATEGORIES,
  participants: INITIAL_PARTICIPANTS,
  updatedAt: 0,
};

const DEFAULT_USER_STATE: LocalUserState = {
  session: null,
  userVotes: {},
};

const SERVER_SNAPSHOT: StoreSnapshot = {
  gala: DEFAULT_GALA_STATE,
  user: DEFAULT_USER_STATE,
};

// Module-level store for BroadcastChannel + localStorage synchronization
let clientSnapshot: StoreSnapshot = SERVER_SNAPSHOT;
let storeInitialized = false;
let channel: BroadcastChannel | null = null;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function readInitialFromStorage(): StoreSnapshot {
  let gala = DEFAULT_GALA_STATE;
  let user = DEFAULT_USER_STATE;

  try {
    const savedState = window.localStorage.getItem(STORAGE_STATE_KEY);
    if (savedState) {
      const parsed = JSON.parse(savedState) as SharedGalaState;
      if (parsed && Array.isArray(parsed.categories)) {
        gala = parsed;
      }
    }
    const savedSession = window.localStorage.getItem(STORAGE_SESSION_KEY);
    if (savedSession) {
      const parsedUser = JSON.parse(savedSession) as LocalUserState;
      if (parsedUser && typeof parsedUser === "object") {
        user = {
          session: parsedUser.session ?? null,
          userVotes: parsedUser.userVotes ?? {},
        };
      }
    }
  } catch {
    // Fallback to defaults if storage is unavailable or malformed
  }

  return { gala, user };
}

function ensureStoreInitialized() {
  if (storeInitialized || typeof window === "undefined") return;
  storeInitialized = true;
  clientSnapshot = readInitialFromStorage();

  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (event) => {
      if (event.data?.type === "STATE_SYNC" && event.data.payload) {
        clientSnapshot = {
          ...clientSnapshot,
          gala: event.data.payload as SharedGalaState,
        };
        emitChange();
      }
    };
  }

  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_STATE_KEY && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue) as SharedGalaState;
        clientSnapshot = { ...clientSnapshot, gala: parsed };
        emitChange();
      } catch {
        // Ignore malformed storage payload
      }
    }
  });
}

function subscribeStore(listener: () => void) {
  ensureStoreInitialized();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getClientSnapshot(): StoreSnapshot {
  ensureStoreInitialized();
  return clientSnapshot;
}

function getServerSnapshot(): StoreSnapshot {
  return SERVER_SNAPSHOT;
}

const subscribeNoop = () => () => {};

function updateGalaState(updater: (prev: SharedGalaState) => SharedGalaState) {
  ensureStoreInitialized();
  const nextGala: SharedGalaState = {
    ...updater(clientSnapshot.gala),
    updatedAt: Date.now(),
  };
  clientSnapshot = { ...clientSnapshot, gala: nextGala };
  try {
    window.localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(nextGala));
    channel?.postMessage({ type: "STATE_SYNC", payload: nextGala });
  } catch {
    // Ignore storage quota or private mode issues
  }
  emitChange();
}

function updateUserState(updater: (prev: LocalUserState) => LocalUserState) {
  ensureStoreInitialized();
  const nextUser = updater(clientSnapshot.user);
  clientSnapshot = { ...clientSnapshot, user: nextUser };
  try {
    window.localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(nextUser));
  } catch {
    // Ignore storage error
  }
  emitChange();
}

const AwardsContext = createContext<AwardsContextValue | null>(null);

export function AwardsProvider({ children }: { children: React.ReactNode }) {
  const snapshot = useSyncExternalStore(
    subscribeStore,
    getClientSnapshot,
    getServerSnapshot
  );
  const hydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  const galaState = snapshot.gala;
  const { session, userVotes } = snapshot.user;

  // Countdown timer when in "votando" phase
  useEffect(() => {
    if (galaState.phase !== "votando") return;

    const interval = window.setInterval(() => {
      updateGalaState((prev) => {
        if (prev.phase !== "votando") return prev;
        if (prev.timerSeconds <= 1) {
          return { ...prev, timerSeconds: 0, phase: "revelado" };
        }
        return { ...prev, timerSeconds: prev.timerSeconds - 1 };
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [galaState.phase]);

  const login = useCallback(
    ({
      name,
      avatar,
      roomCode,
      role,
    }: {
      name: string;
      avatar: string;
      roomCode: string;
      role: UserRole;
    }) => {
      const cleanName = name.trim();
      const cleanRoom = (roomCode.trim() || DEFAULT_ROOM_CODE).toUpperCase();
      const userId = `u-${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "") || "amigo"}`;

      const nextSession: UserSession = {
        id: userId,
        name: cleanName,
        avatar,
        role,
        roomCode: cleanRoom,
      };

      updateUserState((prev) => ({ ...prev, session: nextSession }));

      updateGalaState((prev) => {
        const exists = prev.participants.some((p) => p.id === userId);
        const updatedParticipants = exists
          ? prev.participants.map((p) =>
              p.id === userId
                ? { ...p, name: cleanName, avatar, role, isOnline: true }
                : p
            )
          : [
              ...prev.participants,
              { id: userId, name: cleanName, avatar, role, isOnline: true },
            ];
        return {
          ...prev,
          roomCode: cleanRoom,
          participants: updatedParticipants,
        };
      });
    },
    []
  );

  const logout = useCallback(() => {
    const currentId = session?.id;
    updateUserState((prev) => ({ ...prev, session: null }));

    if (currentId) {
      updateGalaState((prev) => ({
        ...prev,
        participants: prev.participants.map((p) =>
          p.id === currentId ? { ...p, isOnline: false } : p
        ),
      }));
    }
  }, [session?.id]);

  const setPhase = useCallback((phase: GalaPhase) => {
    updateGalaState((prev) => ({
      ...prev,
      phase,
      timerSeconds:
        phase === "votando" ? VOTING_DURATION_SECONDS : prev.timerSeconds,
    }));
  }, []);

  const selectCategory = useCallback((index: number) => {
    updateGalaState((prev) => {
      const bounded = Math.max(0, Math.min(index, prev.categories.length - 1));
      return {
        ...prev,
        currentCategoryIndex: bounded,
        timerSeconds: VOTING_DURATION_SECONDS,
      };
    });
  }, []);

  const nextCategory = useCallback(() => {
    updateGalaState((prev) => {
      const isLast = prev.currentCategoryIndex >= prev.categories.length - 1;
      if (isLast) {
        return { ...prev, phase: "recuento" };
      }
      return {
        ...prev,
        currentCategoryIndex: prev.currentCategoryIndex + 1,
        phase: "presentando",
        timerSeconds: VOTING_DURATION_SECONDS,
      };
    });
  }, []);

  const prevCategory = useCallback(() => {
    updateGalaState((prev) => ({
      ...prev,
      currentCategoryIndex: Math.max(0, prev.currentCategoryIndex - 1),
      phase: "presentando",
      timerSeconds: VOTING_DURATION_SECONDS,
    }));
  }, []);

  const castVote = useCallback(
    (categoryId: string, nomineeId: string) => {
      const previousVote = userVotes[categoryId];
      if (previousVote === nomineeId) return;

      updateUserState((prev) => ({
        ...prev,
        userVotes: { ...prev.userVotes, [categoryId]: nomineeId },
      }));

      updateGalaState((prev) => ({
        ...prev,
        categories: prev.categories.map((cat) => {
          if (cat.id !== categoryId) return cat;
          return {
            ...cat,
            nominees: cat.nominees.map((nom) => {
              if (nom.id === nomineeId) {
                return { ...nom, votes: nom.votes + 1 };
              }
              if (previousVote && nom.id === previousVote) {
                return { ...nom, votes: Math.max(0, nom.votes - 1) };
              }
              return nom;
            }),
          };
        }),
      }));
    },
    [userVotes]
  );

  const simulateFriendVotes = useCallback(() => {
    updateGalaState((prev) => {
      const currentCat = prev.categories[prev.currentCategoryIndex];
      if (!currentCat) return prev;
      const randomNomineeIndex = Math.floor(
        Math.random() * currentCat.nominees.length
      );
      const targetId = currentCat.nominees[randomNomineeIndex]?.id;

      return {
        ...prev,
        categories: prev.categories.map((cat, idx) => {
          if (idx !== prev.currentCategoryIndex) return cat;
          return {
            ...cat,
            nominees: cat.nominees.map((nom) =>
              nom.id === targetId ? { ...nom, votes: nom.votes + 1 } : nom
            ),
          };
        }),
      };
    });
  }, []);

  const resetGala = useCallback(() => {
    updateUserState((prev) => ({ ...prev, userVotes: {} }));
    updateGalaState(() => ({
      ...DEFAULT_GALA_STATE,
      participants: INITIAL_PARTICIPANTS,
      categories: INITIAL_CATEGORIES,
    }));
  }, []);

  const currentCategory =
    galaState.categories[galaState.currentCategoryIndex] ??
    galaState.categories[0];

  const value = useMemo<AwardsContextValue>(
    () => ({
      roomCode: galaState.roomCode,
      phase: galaState.phase,
      currentCategoryIndex: galaState.currentCategoryIndex,
      currentCategory,
      timerSeconds: galaState.timerSeconds,
      categories: galaState.categories,
      participants: galaState.participants,
      session,
      userVotes,
      hydrated,
      login,
      logout,
      setPhase,
      selectCategory,
      nextCategory,
      prevCategory,
      castVote,
      simulateFriendVotes,
      resetGala,
    }),
    [
      galaState.roomCode,
      galaState.phase,
      galaState.currentCategoryIndex,
      currentCategory,
      galaState.timerSeconds,
      galaState.categories,
      galaState.participants,
      session,
      userVotes,
      hydrated,
      login,
      logout,
      setPhase,
      selectCategory,
      nextCategory,
      prevCategory,
      castVote,
      simulateFriendVotes,
      resetGala,
    ]
  );

  return (
    <AwardsContext.Provider value={value}>{children}</AwardsContext.Provider>
  );
}

export function useAwards() {
  const ctx = useContext(AwardsContext);
  if (!ctx) {
    throw new Error("useAwards debe usarse dentro de AwardsProvider");
  }
  return ctx;
}
