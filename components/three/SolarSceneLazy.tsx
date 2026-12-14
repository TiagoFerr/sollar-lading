"use client";

import dynamic from "next/dynamic";

export function ScenePoster() {
  return (
    <div
      aria-hidden
      className="h-full w-full bg-transparent"
    />
  );
}

export const SolarSceneLazy = dynamic(() => import("./SolarScene"), {
  ssr: false,
  loading: () => <ScenePoster />,
});
