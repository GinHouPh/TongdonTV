"use client";

import { useRef, type ClipboardEvent, type JSX, type KeyboardEvent } from "react";

export interface MfaOtpInputProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  length?: number;
}

export function MfaOtpInput({
  value,
  onChange,
  disabled = false,
  length = 6,
}: MfaOtpInputProps): JSX.Element {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const normalized = value.replace(/\D/g, "").slice(0, length);
  const digits = Array.from({ length }, (_, idx) => normalized[idx] ?? "");

  function focusBox(idx: number) {
    const clamped = Math.max(0, Math.min(length - 1, idx));
    inputRefs.current[clamped]?.focus();
    inputRefs.current[clamped]?.select();
  }

  function updateSlot(index: number, raw: string) {
    const cleaned = raw.replace(/\D/g, "");
    const nextDigits = [...digits];

    if (cleaned.length === 0) {
      nextDigits[index] = "";
      onChange(nextDigits.join(""));
      return;
    }

    if (cleaned.length === 1) {
      nextDigits[index] = cleaned;
      onChange(nextDigits.join(""));
      if (index < length - 1) {
        focusBox(index + 1);
      }
      return;
    }

    for (let offset = 0; offset < cleaned.length && index + offset < length; offset++) {
      nextDigits[index + offset] = cleaned[offset]!;
    }
    onChange(nextDigits.join(""));
    focusBox(Math.min(length - 1, index + cleaned.length));
  }

  function handlePaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    event.preventDefault();
    const nextDigits = [...digits];
    const startIdx = pasted.length >= length ? 0 : index;
    for (let offset = 0; offset < pasted.length && startIdx + offset < length; offset++) {
      nextDigits[startIdx + offset] = pasted[offset]!;
    }
    onChange(nextDigits.join(""));
    focusBox(Math.min(length - 1, startIdx + pasted.length));
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      const nextDigits = [...digits];
      nextDigits[index - 1] = "";
      onChange(nextDigits.join(""));
      focusBox(index - 1);
      return;
    }
    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      focusBox(index - 1);
      return;
    }
    if (event.key === "ArrowRight" && index < length - 1) {
      event.preventDefault();
      focusBox(index + 1);
    }
  }

  return (
    <div className="admin-otp-wrapper" role="group" aria-label="Authenticator code">
      <span className="admin-otp-label">Authenticator code</span>
      <div className="admin-otp-grid">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            maxLength={1}
            disabled={disabled}
            value={digit}
            aria-label={`Authenticator code digit ${index + 1} of ${length}`}
            className="admin-otp-digit"
            onChange={(e) => updateSlot(index, e.target.value)}
            onPaste={(e) => handlePaste(index, e)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onFocus={(e) => e.currentTarget.select()}
          />
        ))}
      </div>
    </div>
  );
}
