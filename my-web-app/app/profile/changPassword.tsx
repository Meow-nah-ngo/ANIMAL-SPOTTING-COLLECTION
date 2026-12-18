"use client";

import { useRef, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { Eye, EyeOff, Lock, User } from "lucide-react";
import axiosInstance from "@/utils/axiosInstance";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";

type PasswordField = "currentPassword" | "newPassword" | "confirmPassword";
type ChangePasswordProps = {
  avatar: string;
  onBack: () => void;
  onSuccess: () => void;
  onBusyChange: (busy: boolean) => void;
};

const EMPTY_PASSWORDS = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

const PASSWORD_FIELDS = [
  { name: "currentPassword", label: "Current Password", autoComplete: "current-password" },
  { name: "newPassword", label: "New Password", autoComplete: "new-password" },
  { name: "confirmPassword", label: "Confirm New Password", autoComplete: "new-password" },
] as const;

export default function ChangePassword({
  avatar,
  onBack,
  onSuccess,
  onBusyChange,
}: ChangePasswordProps) {
  const { user, setUser } = useAuth();
  const [passwords, setPasswords] = useState(EMPTY_PASSWORDS);
  const [visible, setVisible] = useState<Partial<Record<PasswordField, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<PasswordField, string>>>({});
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const submittingRef = useRef(false);

  function focusField(field: PasswordField) {
    requestAnimationFrame(() => document.getElementById(`change-${field}`)?.focus());
  }

  function toggleVisibility(field: PasswordField) {
    setVisible((current) => ({ ...current, [field]: !current[field] }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || submittingRef.current) return;

    const nextErrors: Partial<Record<PasswordField, string>> = {};
    const currentLength = [...passwords.currentPassword].length;
    const newLength = [...passwords.newPassword].length;

    if (currentLength < 1 || currentLength > 128) {
      nextErrors.currentPassword = "Enter your current password (1–128 characters).";
    }
    if (newLength < 10 || newLength > 128) {
      nextErrors.newPassword = "New password must be 10–128 characters.";
    } else if (passwords.newPassword === passwords.currentPassword) {
      nextErrors.newPassword = "Choose a password different from your current password.";
    }
    if (passwords.confirmPassword !== passwords.newPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setErrors(nextErrors);
    setMessage("");

    const invalidField = PASSWORD_FIELDS.find(({ name }) => nextErrors[name]);
    if (invalidField) {
      focusField(invalidField.name);
      return;
    }

    const ownerID = user.userId;
    submittingRef.current = true;
    setIsSaving(true);
    onBusyChange(true);

    try {
      const response = await axiosInstance.patch("/api/auth/password", passwords);
      if (response.data?.success !== true) {
        throw new Error("Invalid password change response");
      }

      setPasswords(EMPTY_PASSWORDS);
      setVisible({});
      onSuccess();
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 401) {
        setPasswords(EMPTY_PASSWORDS);
        setUser((current) => (current?.userId === ownerID ? null : current));
      } else {
        const data = isAxiosError(error) ? error.response?.data : undefined;
        const errorMessage =
          typeof data?.message === "string"
            ? data.message
            : "Unable to change password. Please try again.";
        const field = PASSWORD_FIELDS.find(({ name }) => name === data?.field)?.name;

        if (field) {
          setErrors({ [field]: errorMessage });
          focusField(field);
        } else {
          setMessage(errorMessage);
        }
      }
    } finally {
      submittingRef.current = false;
      setIsSaving(false);
      onBusyChange(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-busy={isSaving}
      className="mx-auto flex w-full max-w-[380px] flex-col items-center"
    >
      {/* Avatar */}
      <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#E0ECDD] ring-1 ring-black/5 sm:size-24">
        {avatar ? (
          <img src={avatar} alt="Profile photo" className="size-full object-cover" />
        ) : (
          <User
            aria-hidden="true"
            className="size-10 text-[#526E4E] sm:size-12"
            strokeWidth={1.25}
          />
        )}
      </div>

      {/* Form Fields */}
      <div className="mt-5 w-full space-y-3.5">
        {PASSWORD_FIELDS.map(({ name, label, autoComplete }) => {
          const isShown = Boolean(visible[name]);
          return (
            <div key={name} className="space-y-1.5">
              <label
                htmlFor={`change-${name}`}
                className="block text-xs font-medium text-slate-600"
              >
                {label}
              </label>
              <InputGroup className="h-10 rounded-lg border-slate-200 bg-white">
                <InputGroupAddon className="pl-3">
                  <Lock aria-hidden="true" className="size-4 text-slate-400" />
                </InputGroupAddon>
                <InputGroupInput
                  id={`change-${name}`}
                  name={name}
                  type={isShown ? "text" : "password"}
                  autoComplete={autoComplete}
                  placeholder="••••••••••••"
                  required
                  disabled={isSaving}
                  value={passwords[name]}
                  onChange={(event) => {
                    const value = event.target.value;
                    setPasswords((current) => ({ ...current, [name]: value }));
                    setErrors((current) => ({ ...current, [name]: undefined }));
                    setMessage("");
                  }}
                  aria-invalid={Boolean(errors[name])}
                  aria-describedby={
                    errors[name]
                      ? `change-${name}-error`
                      : name === "newPassword"
                        ? "password-rules"
                        : undefined
                  }
                  className="h-full text-sm text-slate-900 placeholder:tracking-widest placeholder:text-slate-300"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    type="button"
                    size="icon-sm"
                    disabled={isSaving}
                    aria-label={isShown ? `Hide ${label}` : `Show ${label}`}
                    onClick={() => toggleVisibility(name)}
                    className="size-8 cursor-pointer text-slate-400 hover:text-[#425C40]"
                  >
                    {isShown ? (
                      <EyeOff aria-hidden="true" className="size-3.5" />
                    ) : (
                      <Eye aria-hidden="true" className="size-3.5" />
                    )}
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
              {errors[name] && (
                <p id={`change-${name}-error`} role="alert" className="text-xs text-[#AE3C32]">
                  {errors[name]}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Actions */}
      <div className="mt-5 flex w-full flex-col gap-2">
        <Button
          type="submit"
          disabled={isSaving}
          className="h-10 w-full cursor-pointer rounded-lg bg-[#93A58F] text-sm font-medium text-[#171C18] hover:bg-[#81977C] disabled:opacity-60"
        >
          {isSaving ? "Saving..." : "Save Changes"}
        </Button>
        <Button
          type="button"
          disabled={isSaving}
          onClick={onBack}
          className="h-10 w-full cursor-pointer rounded-lg bg-[#B5756C] text-sm font-medium text-white hover:bg-[#A8655C]"
        >
          Cancel
        </Button>
      </div>

      <p id="password-rules" className="mt-3 text-center text-xs text-slate-500">
        Use a new password with 10–128 characters.
      </p>
      <div className="mt-2 min-h-4 w-full text-center text-xs" aria-live="polite">
        {message && (
          <p role="alert" className="text-[#AE3C32]">
            {message}
          </p>
        )}
      </div>
    </form>
  );
}