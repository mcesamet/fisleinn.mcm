import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "../../shared/design-system/ui/Button";
import { ProfileFields, canSaveProfile } from "../communities/ProfileFields";
import type { Communities, PersonalProfile } from "../communities/service";
import { OnboardingScreen } from "./OnboardingScreen";
import type { Identity } from "./service";

export type LocalProfile = Pick<
  Communities,
  "subscribe" | "snapshot" | "saveProfile"
>;

export function ProfileWizard({
  identity,
  profiles,
  onStart,
  onLeave,
}: {
  identity: Pick<Identity, "snapshot" | "subscribe" | "create" | "created">;
  profiles: LocalProfile;
  onStart(): void;
  onLeave(): void;
}) {
  const key = useSyncExternalStore(identity.subscribe, identity.snapshot);
  const client = useSyncExternalStore(profiles.subscribe, profiles.snapshot);
  const [profile, edit] = useState<PersonalProfile>({ name: "", picture: "" });
  const [uploading, setUploading] = useState(false);
  const [review, setReview] = useState(false);
  const [started, start] = useState(false);
  const [failed, fail] = useState(false);
  const saved = useRef(false);
  const name = profile.name.trim();
  const ready = key.status === "ready";
  const error =
    started &&
    ((key.status === "missing" && key.error) ||
      (key.status === "error" && key.error));
  const mismatch =
    ready &&
    (identity.created() !== key.viewer ||
      (client.status === "ready" && client.viewer !== key.viewer));
  const unavailable =
    ready && (mismatch || client.status === "unavailable" || failed);
  useEffect(() => {
    if (
      !started ||
      !ready ||
      mismatch ||
      client.status !== "ready" ||
      saved.current ||
      failed
    )
      return;
    saved.current = true;
    try {
      profiles.saveProfile({ ...profile, name }, true);
    } catch {
      saved.current = false;
      fail(true);
      return;
    }
    onLeave();
  }, [
    client.status,
    failed,
    mismatch,
    name,
    onLeave,
    profile,
    profiles,
    ready,
    started,
  ]);
  const pending = started && !error && !unavailable;
  return (
    <OnboardingScreen
      labelledBy="profile-heading"
      intro={
        <>
          <p className="text-sm">Step {review ? 2 : 1} of 2</p>
          <h1 id="profile-heading" className="text-2xl font-semibold">
            {review ? "Check your profile" : "Set up your profile"}
          </h1>
          <p>
            {review
              ? "This device will store your identity key. You can choose a community next."
              : "Pick a name or nickname. A photo is optional. No email required."}
          </p>
        </>
      }
    >
      {review ? (
        <div aria-live="polite" className="grid justify-items-center gap-2">
          {profile.picture && (
            <img
              alt=""
              className="size-16 rounded-full object-cover"
              src={profile.picture}
            />
          )}
          <strong className="break-all text-xl" dir="auto">
            {name}
          </strong>
          <p className="text-sm">
            This is your default profile when joining communities. You can
            change it later.
          </p>
        </div>
      ) : (
        <ProfileFields
          profile={profile}
          onChange={edit}
          showAbout={false}
          autoFocus
          onBusyChange={setUploading}
        />
      )}
      {error && <p role="alert">{error}</p>}
      {unavailable ? (
        <>
          <p role="alert">
            Your identity is available, but this profile could not be saved. You
            can edit it in Settings.
          </p>
          {failed && <Button onClick={() => fail(false)}>Retry saving</Button>}
          <Button onClick={onLeave}>Continue to app</Button>
        </>
      ) : (
        <>
          <Button
            variant="prominent"
            size="lg"
            disabled={pending || uploading || !canSaveProfile(profile)}
            onClick={() => {
              if (!review) {
                setReview(true);
                return;
              }
              if (identity.snapshot().status !== "missing") return;
              onStart();
              start(true);
              void identity.create();
            }}
          >
            {pending ? "Saving…" : review ? "Create local profile" : "Continue"}
          </Button>
          <Button
            variant="ghost"
            disabled={pending}
            onClick={() => (review ? setReview(false) : onLeave())}
          >
            {review ? "Back" : "Sign in or restore instead"}
          </Button>
        </>
      )}
    </OnboardingScreen>
  );
}
