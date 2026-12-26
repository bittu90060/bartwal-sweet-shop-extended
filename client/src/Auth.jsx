import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

import { api, setAuth, errorText } from "./api";
import { googleSignIn } from "./config/firebase";

import "./Auth.css";

// ========================================
// FORM CONSTANTS
// ========================================

const titles = {
  login: "Login",
  register: "Create Account",
  verify: "Verify Email",
  forgot: "Forgot Password",
  reset: "Reset Password",
};

const buttonTitles = {
  login: "Login",
  register: "Send OTP",
  verify: "Verify & Create Account",
  forgot: "Send Reset Code",
  reset: "Reset Password",
};

const validEmail = (email) =>
  /^\S+@\S+\.\S+$/.test(email.trim());

// ========================================
// AUTH COMPONENT
// ========================================

export default function Auth({ staff = false }) {
  const [mode, M] = useState("login");

  const [email, S] = useState("");
  const [name, setName] = useState("");

  const [password, setPassword] = useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [code, setCode] = useState("");

  const [error, E] = useState("");
  const [success, setSuccess] = useState("");

  const [loading, setLoading] = useState(false);

  const [googleLoading, setGoogleLoading] =
    useState(false);

  const [showPassword, setShowPassword] =
    useState(false);

  const busy = loading || googleLoading;

  // ========================================
  // RESET PASSWORD FIELDS
  // ========================================

  function clearFields() {
    setPassword("");
    setConfirmPassword("");
    setCode("");
    setShowPassword(false);
  }

  // ========================================
  // CHANGE FORM MODE
  // ========================================

  function changeMode(nextMode) {
    if (busy) return;

    M(nextMode);

    E("");
    setSuccess("");

    clearFields();
  }

  // ========================================
  // GOOGLE LOGIN
  // ========================================

  async function handleGoogleLogin() {
    if (busy || staff) return;

    E("");
    setSuccess("");
    setGoogleLoading(true);

    try {
      // Open Google Login popup
      const idToken = await googleSignIn();

      if (!idToken) {
        throw new Error("Google authentication failed.");
      }

      // Send Firebase ID token to backend
      const result = await api.post("/auth/google", {
        idToken,
      });

      if (
        !result?.user ||
        !result?.accessToken
      ) {
        throw new Error("Invalid login response.");
      }

      // Save backend authentication in Redux
      setAuth(result);

      clearFields();

      setSuccess("Google login successful.");
    } catch (err) {
      switch (err.code) {
        case "auth/popup-closed-by-user":
          E("Google login was cancelled.");
          break;

        case "auth/popup-blocked":
          E("Please allow popups in your browser.");
          break;

        case "auth/unauthorized-domain":
          E("This domain is not authorized in Firebase.");
          break;

        case "auth/network-request-failed":
          E("Network error. Please try again.");
          break;

        case "auth/operation-not-allowed":
          E("Google login is not enabled in Firebase.");
          break;

        default:
          E(
            errorText(err) ||
              "Google login failed."
          );
      }
    } finally {
      setGoogleLoading(false);
    }
  }

  // ========================================
  // FORM SUBMISSION
  // ========================================

  async function submit(e) {
    e.preventDefault();

    if (busy) return;

    E("");
    setSuccess("");

    const normalizedEmail =
      email.trim().toLowerCase();

    // Email validation

    if (!validEmail(normalizedEmail)) {
      E("Please enter a valid email address.");
      return;
    }

    // Name validation

    if (
      mode === "register" &&
      name.trim().length < 2
    ) {
      E("Please enter your full name.");
      return;
    }

    // OTP validation

    if (
      mode === "verify" &&
      !/^\d{6}$/.test(code)
    ) {
      E("Please enter a valid 6-digit OTP.");
      return;
    }

    // Password validation

    if (["verify", "reset"].includes(mode)) {
      if (
        password.length < 8 ||
        new TextEncoder().encode(password).length > 72
      ) {
        E(
          "Password must contain at least 8 characters and at most 72 UTF-8 bytes."
        );

        return;
      }

      if (password !== confirmPassword) {
        E("Passwords do not match.");
        return;
      }
    }

    // Login password validation

    if (mode === "login" && !password) {
      E("Please enter your password.");
      return;
    }

    // Reset token validation

    if (
      mode === "reset" &&
      !/^[a-f0-9]{64}$/i.test(code.trim())
    ) {
      E("Please enter the complete password reset code.");
      return;
    }

    setLoading(true);

    try {
      let payload = {
        email: normalizedEmail,
      };

      // Register

      if (mode === "register") {
        payload = {
          ...payload,
          name: name.trim(),
        };
      }

      // Login

      if (mode === "login") {
        payload = {
          ...payload,
          password,
          staff,
        };
      }

      // Email verification

      if (mode === "verify") {
        payload = {
          ...payload,
          code,
          password,
        };
      }

      // Reset password

      if (mode === "reset") {
        payload = {
          ...payload,
          code: code.trim(),
          password,
        };
      }

      // API Request

      const result = await api.post(
        "/auth/" + mode,
        payload
      );

      // Registration successful

      if (mode === "register") {
        M("verify");

        clearFields();

        setSuccess(
          "Verification OTP sent. Please check your email."
        );

        return;
      }

      // Verify email and create account

      if (mode === "verify") {
        setAuth(result);

        clearFields();

        setSuccess(
          "Email verified. Account created successfully."
        );

        return;
      }

      // Forgot password

      if (mode === "forgot") {
        M("reset");

        clearFields();

        setSuccess(
          "If your account exists, a reset code will be sent."
        );

        return;
      }

      // Password reset successful

      if (mode === "reset") {
        M("login");

        clearFields();

        setSuccess(
          "Password reset successfully. Please login."
        );

        return;
      }

      // Login successful

      if (mode === "login") {
        setAuth(result);

        clearFields();

        setSuccess("Login successful.");
      }
    } catch (err) {
      E(
        errorText(err) ||
          "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  // ========================================
  // RESEND OTP
  // ========================================

  async function resendOtp() {
    if (busy) return;

    if (!validEmail(email)) {
      E("Please enter a valid email.");
      return;
    }

    E("");
    setSuccess("");
    setLoading(true);

    try {
      const result = await api.post(
        "/auth/resend",
        {
          email: email.trim().toLowerCase(),
        }
      );

      setSuccess(
        result?.message ||
          "If verification is required, a code will be sent."
      );

      setCode("");
    } catch (err) {
      E(
        errorText(err) ||
          "Unable to resend OTP."
      );
    } finally {
      setLoading(false);
    }
  }

  // ========================================
  // VERIFY EXISTING ACCOUNT
  // ========================================

  function verifyExistingAccount() {
    if (!validEmail(email)) {
      E("Please enter a valid email address first.");
      return;
    }

    changeMode("verify");
  }

  const passwordRequired = [
    "login",
    "verify",
    "reset",
  ].includes(mode);

  const confirmPasswordRequired = [
    "verify",
    "reset",
  ].includes(mode);

  // ========================================
  // AUTH FORM UI
  // ========================================

  return (
    <form
      className="auth-form"
      onSubmit={submit}
      aria-busy={busy}
    >
      {/* Form title */}

      <h2>
        {staff && mode === "login"
          ? "Staff Login"
          : titles[mode]}
      </h2>

      {/* Full name */}

      {mode === "register" && (
        <input
          name="name"
          type="text"
          placeholder="Full Name"
          value={name}
          minLength={2}
          maxLength={100}
          autoComplete="name"
          disabled={busy}
          required
          onChange={(e) =>
            setName(e.target.value)
          }
        />
      )}

      {/* Email */}

      <input
        name="email"
        type="email"
        placeholder="Email Address"
        value={email}
        autoComplete="email"
        disabled={busy}
        readOnly={
          mode === "verify" ||
          mode === "reset"
        }
        required
        onChange={(e) =>
          S(e.target.value)
        }
      />

      {/* Email OTP */}

      {mode === "verify" && (
        <input
          name="code"
          type="text"
          placeholder="Enter 6-digit OTP"
          value={code}
          maxLength={6}
          inputMode="numeric"
          autoComplete="one-time-code"
          disabled={busy}
          required
          onChange={(e) =>
            setCode(
              e.target.value
                .replace(/\D/g, "")
                .slice(0, 6)
            )
          }
        />
      )}

      {/* Password reset code */}

      {mode === "reset" && (
        <input
          name="code"
          type="text"
          placeholder="Enter password reset code"
          value={code}
          maxLength={64}
          autoComplete="off"
          disabled={busy}
          required
          onChange={(e) =>
            setCode(e.target.value)
          }
        />
      )}

      {/* Password field */}

      {passwordRequired && (
        <div className="password-field">
          <input
            name="password"
            type={
              showPassword
                ? "text"
                : "password"
            }
            placeholder={
              mode === "login"
                ? "Enter Password"
                : "Create Password"
            }
            value={password}
            autoComplete={
              mode === "login"
                ? "current-password"
                : "new-password"
            }
            minLength={
              mode === "login"
                ? undefined
                : 8
            }
            maxLength={72}
            disabled={busy}
            required
            onChange={(e) =>
              setPassword(e.target.value)
            }
          />

          <button
            type="button"
            className="password-toggle"
            disabled={busy}
            aria-label={
              showPassword
                ? "Hide password"
                : "Show password"
            }
            aria-pressed={showPassword}
            onClick={() =>
              setShowPassword(
                (prev) => !prev
              )
            }
          >
            {showPassword ? (
              <EyeOff size={20} />
            ) : (
              <Eye size={20} />
            )}
          </button>
        </div>
      )}

      {/* Confirm password */}

      {confirmPasswordRequired && (
        <input
          type={
            showPassword
              ? "text"
              : "password"
          }
          name="confirmPassword"
          placeholder="Confirm Password"
          value={confirmPassword}
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          disabled={busy}
          required
          onChange={(e) =>
            setConfirmPassword(
              e.target.value
            )
          }
        />
      )}

      {/* Password instruction */}

      {confirmPasswordRequired && (
        <small className="auth-hint">
          Password must contain at least
          8 characters.
        </small>
      )}

      {/* Main submit button */}

      <button
        type="submit"
        className="auth-submit"
        disabled={busy}
      >
        {loading
          ? "Please wait..."
          : buttonTitles[mode]}
      </button>

      {/* ===================================
          GOOGLE LOGIN BUTTON
      ==================================== */}

      {!staff &&
        ["login", "register"].includes(mode) && (
          <>
            <div className="auth-divider">
              <span>OR</span>
            </div>

            <button
              type="button"
              className="google-login-btn"
              disabled={busy}
              onClick={handleGoogleLogin}
            >
              <span
                className="google-letter"
                aria-hidden="true"
              >
                G
              </span>

              {googleLoading
                ? "Connecting to Google..."
                : "Continue with Google"}
            </button>
          </>
        )}

      {/* Resend OTP */}

      {mode === "verify" && (
        <button
          type="button"
          className="auth-secondary"
          disabled={busy}
          onClick={resendOtp}
        >
          Resend OTP
        </button>
      )}

      {/* Login options */}

      {mode === "login" && (
        <>
          <button
            type="button"
            className="auth-secondary"
            disabled={busy}
            onClick={() =>
              changeMode("forgot")
            }
          >
            Forgot Password
          </button>

          {!staff && (
            <>
              <button
                type="button"
                className="auth-secondary"
                disabled={busy}
                onClick={() =>
                  changeMode("register")
                }
              >
                Create Account
              </button>

              <button
                type="button"
                className="auth-secondary"
                disabled={busy}
                onClick={
                  verifyExistingAccount
                }
              >
                Verify Existing Account
              </button>
            </>
          )}
        </>
      )}

      {/* Change email */}

      {mode === "verify" && (
        <button
          type="button"
          className="auth-secondary"
          disabled={busy}
          onClick={() =>
            changeMode("login")
          }
        >
          Change Email / Back to Login
        </button>
      )}

      {/* Back to login */}

      {mode !== "login" &&
        mode !== "verify" && (
          <button
            type="button"
            className="auth-secondary"
            disabled={busy}
            onClick={() =>
              changeMode("login")
            }
          >
            Back to Login
          </button>
        )}

      {/* Error message */}

      {error && (
        <p
          className="auth-error"
          role="alert"
        >
          {error}
        </p>
      )}

      {/* Success message */}

      {success && (
        <p
          className="auth-success"
          role="status"
        >
          {success}
        </p>
      )}
    </form>
  );
}