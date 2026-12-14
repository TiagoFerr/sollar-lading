"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { PROFILE_CONTENT } from "./content";
import type { Profile, ProfileContent } from "./types";

type ProfileContextValue = {
  profile: Profile;
  setProfile: (p: Profile) => void;
  content: ProfileContent;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({
  children,
  initial = "casa",
}: {
  children: ReactNode;
  initial?: Profile;
}) {
  const [profile, setProfile] = useState<Profile>(initial);
  const value = useMemo(
    () => ({ profile, setProfile, content: PROFILE_CONTENT[profile] }),
    [profile],
  );
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile precisa de ProfileProvider");
  return ctx;
}
