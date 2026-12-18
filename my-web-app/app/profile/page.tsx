"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import axios, { isAxiosError } from "axios";
import axiosInstance from "@/utils/axiosInstance";
import GuestProfileContent from "@/components/auth/GuestProfileContent";
import { useAuth } from "@/context/AuthContext";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ArrowLeft, User, Mail, Lock, Pencil, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MapSkeleton, ProfileSkeleton } from "@/components/ui/skeleton";
import ChangePassword from "./changPassword";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupButton,
} from "@/components/ui/input-group";

type Profile = { username: string; email: string; avatar: string };
type Field = "username" | "email";
type Feedback = { kind: "success" | "error" | "info"; text: string } | null;

const DEFAULT_PROFILE: Profile = {
  username: "FirstName LastName",
  email: "name@example.com",
  avatar: "",
};
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const ignoreMapClick = () => undefined;

const MapComponent = dynamic(() => import("@/components/MapComponent"), {
  ssr: false,
  loading: () => <MapSkeleton />,
});

export default function ProfilePage() {
  const { user } = useAuth();
  return <ProfileContent key={user?.userId ?? "guest"} />;
}

function ProfileContent() {
  const { user, isLoading, setUser, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [view, setView] = useState<"profile" | "password">("profile");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const authStatus = isLoading ? "checking" : user ? "member" : "guest";
  const isPasswordView = authStatus === "member" && view === "password";
  const savedProfile: Profile = user
    ? {
        username: user.username,
        email: user.email,
        avatar: user.profileImage ?? "",
      }
    : DEFAULT_PROFILE;
  const [draft, setDraft] = useState<Profile | null>(null);
  const [editing, setEditing] = useState<Field | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [readingPhoto, setReadingPhoto] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const profile = draft ?? savedProfile;
  const hasChanges =
    profile.username !== savedProfile.username ||
    profile.email !== savedProfile.email ||
    profile.avatar !== savedProfile.avatar;

  function discardChanges() {
    if (isSaving || isLoggingOut || readingPhoto) return;
    setDraft(null);
    setPendingPhoto(null);
    setEditing(null);
    setErrors({});
    setFeedback(null);
  }

  async function handleLogout() {
    if (isLoggingOut || isSaving || readingPhoto || isChangingPassword) return;
    setIsLoggingOut(true);
    setFeedback(null);
    try {
      await logout();
      setDraft(null);
      setPendingPhoto(null);
      setEditing(null);
      setErrors({});
    } catch {
      setFeedback({
        kind: "error",
        text: "Unable to log out. Please try again.",
      });
    } finally {
      setIsLoggingOut(false);
    }
  }

  function openPasswordForm() {
    if (isChangingPassword || isSaving || isLoggingOut || readingPhoto) return;
    setFeedback(null);
    setView("password");
    requestAnimationFrame(() =>
      document.getElementById("profile-title")?.focus(),
    );
  }

  function closePasswordForm() {
    if (isChangingPassword) return;
    setView("profile");
    requestAnimationFrame(() =>
      document.getElementById("edit-profile-password")?.focus(),
    );
  }

  function passwordSaved() {
    setView("profile");
    setFeedback({ kind: "success", text: "Password changed successfully." });
    requestAnimationFrame(() =>
      document.getElementById("edit-profile-password")?.focus(),
    );
  }

  function updateField(field: Field, value: string) {
    if (isSaving || isLoggingOut) return;
    setDraft({ ...profile, [field]: value });
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFeedback(null);
  }

  function editField(field: Field) {
    if (isSaving || isLoggingOut) return;
    setEditing(field);
    setFeedback(null);
    requestAnimationFrame(() => {
      const input =
        field === "username" ? usernameRef.current : emailRef.current;
      input?.focus();
      input?.select();
    });
  }

  async function changePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || isSaving || isLoggingOut || readingPhoto) return;
    if (
      !IMAGE_TYPES.includes(file.type) ||
      file.size === 0 ||
      file.size > 2 * 1024 * 1024
    ) {
      setFeedback({
        kind: "error",
        text: "Choose a PNG, JPEG or WebP photo under 2 MB.",
      });
      return;
    }
    setReadingPhoto(true);
    setFeedback(null);
    try {
      const avatar = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === "string"
            ? resolve(reader.result)
            : reject(new Error("Invalid image"));
        reader.onerror = () => reject(new Error("Unable to read image"));
        reader.readAsDataURL(file);
      });
      const image = new window.Image();
      image.src = avatar;
      await image.decode();
      setDraft((current) => ({ ...(current ?? savedProfile), avatar }));
      setPendingPhoto(file);
    } catch {
      setFeedback({
        kind: "error",
        text: "This photo could not be opened. Please choose another image.",
      });
    } finally {
      setReadingPhoto(false);
    }
  }

  async function saveChanges(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !user ||
      readingPhoto ||
      isSaving ||
      isLoggingOut ||
      isChangingPassword ||
      !hasChanges
    )
      return;
    const ownerID = user.userId;
    const next = {
      ...profile,
      username: profile.username.trim(),
      email: profile.email.trim().toLowerCase(),
    };
    const nextErrors: Partial<Record<Field, string>> = {};
    if (next.username.length < 1 || next.username.length > 50)
      nextErrors.username = "Enter a username with 1–50 characters.";
    if (
      next.email.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email)
    )
      nextErrors.email = "Enter a valid email address under 101 characters.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      editField(nextErrors.username ? "username" : "email");
      return;
    }
    setIsSaving(true);
    setFeedback(null);
    try {
      let profileImage = savedProfile.avatar || null;

      if (pendingPhoto) {
        const presignResponse = await axiosInstance.post(
          "/api/auth/profile-photo-url",
          {
            fileType: pendingPhoto.type,
            fileSize: pendingPhoto.size,
          },
          { withCredentials: true },
        );

        const { uploadUrl, publicUrl } = presignResponse.data.data ?? {};
        if (
          presignResponse.data.success !== true ||
          typeof uploadUrl !== "string" ||
          typeof publicUrl !== "string" ||
          publicUrl.length > 255
        ) {
          throw new Error("Invalid upload response");
        }

        await axios.put(uploadUrl, pendingPhoto, {
          headers: { "Content-Type": pendingPhoto.type },
          withCredentials: false,
        });

        profileImage = publicUrl;
      }

      const response = await axiosInstance.patch(
        "/api/auth/me",
        { username: next.username, email: next.email, profileImage },
        { withCredentials: true },
      );
      const result = response.data;
      if (result.success !== true || result.data?.userId !== ownerID) {
        throw new Error("Invalid profile response");
      }

      setUser((current) =>
        current?.userId === ownerID ? result.data : current,
      );
      setDraft(null);
      setPendingPhoto(null);
      setEditing(null);
      setFeedback({ kind: "success", text: "Profile changes saved." });
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 401) {
        setDraft(null);
        setPendingPhoto(null);
        setUser((current) => (current?.userId === ownerID ? null : current));
      } else {
        setFeedback({
          kind: "error",
          text:
            isAxiosError(error) &&
            typeof error.response?.data?.message === "string"
              ? error.response.data.message
              : "Profile changes could not be saved. Please try again.",
        });
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="relative isolate flex min-h-0 flex-1 overflow-hidden bg-[#E9ECE5] text-slate-900">
      <div
        className="pointer-events-none absolute inset-0 z-0"
        aria-hidden="true"
        inert
      >
        <MapComponent onRightClick={ignoreMapClick} />
      </div>
      <div
        className="pointer-events-none absolute inset-0 z-10 bg-[#17251A]/15 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      <div className="relative z-20 flex min-h-0 min-w-0 flex-1 overflow-y-auto px-3 pt-3 pb-[calc(76px+env(safe-area-inset-bottom))] sm:p-8">
        <section
          aria-labelledby="profile-title"
          className="mx-auto my-auto w-full max-w-[520px] shrink-0 overflow-hidden rounded-xl border border-black/5 bg-white shadow-sm sm:rounded-2xl"
        >
          {/* Header */}
          <header className="grid grid-cols-[40px_minmax(0,1fr)_40px] items-center border-b border-slate-100 px-3 py-2.5 sm:grid-cols-[72px_minmax(0,1fr)_72px] sm:px-6 sm:py-3">
            {isPasswordView ? (
              <button
                type="button"
                onClick={closePasswordForm}
                disabled={isChangingPassword}
                aria-label="Back to Profile Settings"
                className="inline-flex h-8 w-fit cursor-pointer items-center gap-1.5 rounded-full px-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#526E4E] disabled:opacity-60"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                <span className="hidden sm:inline">back</span>
              </button>
            ) : (
              <Link
                href="/map"
                aria-label="Back to map"
                className="inline-flex h-8 w-fit items-center gap-1.5 rounded-full px-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#526E4E]"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                <span className="hidden sm:inline">back</span>
              </Link>
            )}

            <h1
              id="profile-title"
              tabIndex={-1}
              className="truncate text-center text-base font-semibold tracking-tight text-slate-900 outline-none sm:text-lg"
            >
              {isPasswordView
                ? "Change Password"
                : authStatus === "member"
                  ? "Profile Settings"
                  : "Profile"}
            </h1>
            <div aria-hidden="true" />
          </header>

          {/* Content */}
          <div className="px-4 py-5 sm:px-8 sm:py-7">
            {authStatus === "checking" && <ProfileSkeleton />}
            {authStatus === "guest" && <GuestProfileContent />}
            {isPasswordView && (
              <ChangePassword
                avatar={profile.avatar}
                onBack={closePasswordForm}
                onSuccess={passwordSaved}
                onBusyChange={setIsChangingPassword}
              />
            )}

            {authStatus === "member" && !isPasswordView && (
              <form
                noValidate
                onSubmit={saveChanges}
                aria-busy={readingPhoto || isLoggingOut || isSaving}
                className="mx-auto flex w-full max-w-[380px] flex-col items-center"
              >
                {/* Avatar */}
                <div className="relative">
                  <div className="flex size-[76px] items-center justify-center overflow-hidden rounded-full bg-[#E0ECDD] ring-1 ring-black/5 sm:size-24">
                    {profile.avatar ? (
                      <img
                        src={profile.avatar}
                        alt="Profile photo preview"
                        className="size-full object-cover"
                      />
                    ) : (
                      <User
                        aria-hidden="true"
                        className="size-9 text-[#526E4E] sm:size-12"
                        strokeWidth={1.25}
                      />
                    )}
                  </div>
                  <input
                    ref={photoRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    aria-label="Choose profile photo"
                    tabIndex={-1}
                    className="hidden"
                    onChange={changePhoto}
                    disabled={readingPhoto || isSaving || isLoggingOut}
                  />
                  <button
                    type="button"
                    aria-label="Change profile photo"
                    title="Choose a PNG, JPEG or WebP photo under 2 MB"
                    disabled={readingPhoto || isSaving || isLoggingOut}
                    onClick={() => photoRef.current?.click()}
                    className="absolute right-0 bottom-0 flex size-7 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#425C40] text-white shadow-sm transition-colors hover:bg-[#31472F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#526E4E] disabled:opacity-60 sm:size-8"
                  >
                    {readingPhoto ? (
                      <LoaderCircle
                        aria-hidden="true"
                        className="size-3.5 animate-spin motion-reduce:animate-none"
                      />
                    ) : (
                      <Pencil
                        aria-hidden="true"
                        className="size-3.5"
                        strokeWidth={1.75}
                      />
                    )}
                  </button>
                </div>

                {/* Form Fields */}
                <div className="mt-4 w-full space-y-3 sm:mt-5 sm:space-y-3.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-username"
                      className="block text-xs font-medium text-slate-600"
                    >
                      Username
                    </label>
                    <InputGroup className="h-10 rounded-lg border-slate-200 bg-white">
                      <InputGroupAddon className="pl-3">
                        <User aria-hidden="true" className="size-4 text-slate-400" />
                      </InputGroupAddon>
                      <InputGroupInput
                        ref={usernameRef}
                        id="profile-username"
                        name="username"
                        autoComplete="username"
                        required
                        maxLength={50}
                        readOnly={
                          editing !== "username" || isSaving || isLoggingOut
                        }
                        value={profile.username}
                        onChange={(event) =>
                          updateField("username", event.target.value)
                        }
                        aria-invalid={Boolean(errors.username)}
                        aria-describedby={
                          errors.username ? "username-error" : undefined
                        }
                        className="h-full text-sm text-slate-900 read-only:text-slate-500"
                      />
                      <InputGroupAddon align="inline-end">
                        <InputGroupButton
                          type="button"
                          size="icon-sm"
                          aria-label="Edit username"
                          aria-pressed={editing === "username"}
                          onClick={() => editField("username")}
                          className="size-8 cursor-pointer text-slate-400 hover:text-[#425C40]"
                        >
                          <Pencil aria-hidden="true" className="size-3.5" />
                        </InputGroupButton>
                      </InputGroupAddon>
                    </InputGroup>
                    {errors.username && (
                      <p
                        id="username-error"
                        role="alert"
                        className="text-xs text-[#AE3C32]"
                      >
                        {errors.username}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-email"
                      className="block text-xs font-medium text-slate-600"
                    >
                      Email
                    </label>
                    <InputGroup className="h-10 rounded-lg border-slate-200 bg-white">
                      <InputGroupAddon className="pl-3">
                        <Mail aria-hidden="true" className="size-4 text-slate-400" />
                      </InputGroupAddon>
                      <InputGroupInput
                        ref={emailRef}
                        id="profile-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        maxLength={100}
                        readOnly={
                          editing !== "email" || isSaving || isLoggingOut
                        }
                        value={profile.email}
                        onChange={(event) =>
                          updateField("email", event.target.value)
                        }
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={
                          errors.email ? "email-error" : undefined
                        }
                        className="h-full text-sm text-slate-900 read-only:text-slate-500"
                      />
                      <InputGroupAddon align="inline-end">
                        <InputGroupButton
                          type="button"
                          size="icon-sm"
                          aria-label="Edit email"
                          aria-pressed={editing === "email"}
                          onClick={() => editField("email")}
                          className="size-8 cursor-pointer text-slate-400 hover:text-[#425C40]"
                        >
                          <Pencil aria-hidden="true" className="size-3.5" />
                        </InputGroupButton>
                      </InputGroupAddon>
                    </InputGroup>
                    {errors.email && (
                      <p
                        id="email-error"
                        role="alert"
                        className="text-xs text-[#AE3C32]"
                      >
                        {errors.email}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-password"
                      className="block text-xs font-medium text-slate-600"
                    >
                      Password
                    </label>
                    <InputGroup className="h-10 rounded-lg border-slate-200 bg-white">
                      <InputGroupAddon className="pl-3">
                        <Lock aria-hidden="true" className="size-4 text-slate-400" />
                      </InputGroupAddon>
                      <InputGroupInput
                        id="profile-password"
                        type="password"
                        autoComplete="off"
                        readOnly
                        value=""
                        placeholder="••••••••••••"
                        className="h-full text-sm placeholder:tracking-widest placeholder:text-slate-300"
                      />
                      <InputGroupAddon align="inline-end">
                        <InputGroupButton
                          id="edit-profile-password"
                          type="button"
                          size="icon-sm"
                          aria-label="Change password"
                          onClick={openPasswordForm}
                          disabled={
                            isSaving ||
                            isLoggingOut ||
                            readingPhoto ||
                            isChangingPassword
                          }
                          className="size-8 cursor-pointer text-slate-400 hover:text-[#425C40]"
                        >
                          <Pencil aria-hidden="true" className="size-3.5" />
                        </InputGroupButton>
                      </InputGroupAddon>
                    </InputGroup>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 flex w-full flex-col gap-2 sm:mt-5">
                  <Button
                    type="submit"
                    disabled={
                      !hasChanges || readingPhoto || isLoggingOut || isSaving
                    }
                    className="h-10 w-full cursor-pointer rounded-lg bg-[#93A58F] text-sm font-medium text-[#171C18] hover:bg-[#81977C] disabled:opacity-60"
                  >
                    {isSaving ? "Saving..." : "Save Changes"}
                  </Button>

                  {hasChanges ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={discardChanges}
                      disabled={readingPhoto || isLoggingOut || isSaving}
                      className="h-10 w-full cursor-pointer rounded-lg border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50"
                    >
                      Discard Changes
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      onClick={handleLogout}
                      disabled={isLoggingOut || readingPhoto || isSaving}
                      className="h-10 w-full cursor-pointer rounded-lg bg-[#B5756C] text-sm font-medium text-white hover:bg-[#A8655C]"
                    >
                      {isLoggingOut ? "Logging out..." : "Logout"}
                    </Button>
                  )}
                </div>

                <p className="mt-3 text-center text-xs text-slate-500">
                  Profile changes are saved to your account.
                </p>
                <div
                  className="mt-2 min-h-4 w-full text-center text-xs"
                  role={feedback?.kind === "error" ? "alert" : "status"}
                  aria-live="polite"
                >
                  {feedback && (
                    <p
                      className={
                        feedback.kind === "error"
                          ? "text-[#AE3C32]"
                          : feedback.kind === "success"
                            ? "text-[#425C40]"
                            : "text-slate-500"
                      }
                    >
                      {feedback.text}
                    </p>
                  )}
                </div>
              </form>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}