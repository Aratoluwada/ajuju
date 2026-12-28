"use client";

import { useState, useSyncExternalStore } from "react";
import AuthForm from "@/app/auth-form";
import AgeGate, { type AgeGroup } from "./age-gate";

const never = () => () => undefined;

export default function SignupFlow() {
  const [ageGroup, setAgeGroup] = useState<AgeGroup | null>(null);
  // The age question reads this browser's storage, so it can't be drawn on the server.
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  if (!inBrowser) return <main className="screen" role="status" aria-label="Loading"><div className="skeleton" style={{ width: 48, height: 48 }} /><div className="skeleton" style={{ height: 90 }} /><div className="skeleton" style={{ height: 220 }} /></main>;
  return ageGroup ? <AuthForm mode="signup" ageGroup={ageGroup} /> : <AgeGate onDone={setAgeGroup} />;
}
