"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { createBrowserApiClient } from "@/lib/api";
import { useSessionStore } from "@/stores/session-store";

export default function ProfilesPage(): JSX.Element {
  const accessToken = useSessionStore((s) => s.accessToken);
  const activeProfileId = useSessionStore((s) => s.activeProfileId);
  const setActiveProfileId = useSessionStore((s) => s.setActiveProfileId);
  const queryClient = useQueryClient();

  const [displayName, setDisplayName] = useState("");
  const [maturityRating, setMaturityRating] = useState("adult");
  const [isKids, setIsKids] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const profilesQuery = useQuery({
    queryKey: ["profiles", accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => createBrowserApiClient().listProfiles(),
  });

  const createMutation = useMutation({
    mutationFn: (payload: { displayName: string; maturityRating: string; isKids: boolean; preferredLocale: string }) =>
      createBrowserApiClient().createProfile(payload),
    onSuccess: async () => {
      setDisplayName("");
      await queryClient.invalidateQueries({ queryKey: ["profiles"] });
    },
    onError: (err) => {
      setFormError(err instanceof ApiClientError ? err.message : "Could not create profile.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => createBrowserApiClient().deleteProfile(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["profiles"] });
    },
  });

  if (!accessToken) {
    return (
      <main>
        <h1>Profiles</h1>
        <Toast tone="warning" message="Sign in required to manage viewer profiles." />
        <Link href="/auth/login">Go to sign in</Link>
      </main>
    );
  }

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (!displayName.trim()) {
      setFormError("Profile display name is required.");
      return;
    }
    createMutation.mutate({
      displayName: displayName.trim(),
      maturityRating,
      isKids,
      preferredLocale: "en",
    });
  }

  const profiles = profilesQuery.data?.data ?? [];

  return (
    <main>
      <h1>Who is watching?</h1>
      {profilesQuery.isLoading ? <Skeleton height={80} label="Loading profiles" /> : null}
      {profilesQuery.isError ? (
        <Toast tone="danger" message="Unable to load profiles." />
      ) : null}
      {!profilesQuery.isLoading && !profilesQuery.isError && profiles.length === 0 ? (
        <p role="status">No profiles yet. Create your first viewer profile below.</p>
      ) : null}

      <div style={{ display: "grid", gap: "12px", marginBottom: "24px" }}>
        {profiles.map((profile) => (
          <Card key={profile.id}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
              <div>
                <strong>{profile.displayName}</strong> ({profile.maturityRating}
                {profile.isKids ? " · Kids" : ""})
                {activeProfileId === profile.id ? " · Active" : ""}
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <Button
                  variant={activeProfileId === profile.id ? "primary" : "secondary"}
                  onClick={() => setActiveProfileId(profile.id)}
                >
                  Select {profile.displayName}
                </Button>
                <Button
                  variant="danger"
                  onClick={() => deleteMutation.mutate(profile.id)}
                >
                  Remove {profile.displayName}
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card title="Add profile">
        <form onSubmit={handleCreate} noValidate style={{ display: "grid", gap: "12px" }}>
          <Input
            label="Profile name"
            name="displayName"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
          <label className="td-field">
            <span className="td-label">Maturity rating</span>
            <select
              className="td-input"
              value={maturityRating}
              onChange={(e) => setMaturityRating(e.target.value)}
            >
              <option value="adult">Adult</option>
              <option value="PG-13">PG-13</option>
              <option value="G">Kids (G)</option>
            </select>
          </label>
          <label style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <input
              type="checkbox"
              checked={isKids}
              onChange={(e) => setIsKids(e.target.checked)}
            />
            Kids profile restrictions
          </label>
          {formError ? <Toast tone="danger" message={formError} /> : null}
          <Button type="submit" loading={createMutation.isPending}>
            Create profile
          </Button>
        </form>
      </Card>
    </main>
  );
}
