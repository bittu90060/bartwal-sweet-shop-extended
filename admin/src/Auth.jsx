import React, { useState } from "react";
import { api, setAuth, errorText } from "./api";
export default function Auth({ staff = false }) {
  const [mode, M] = useState("login"),
    [error, E] = useState(""),
    [email, S] = useState("");
  async function submit(e) {
    e.preventDefault();
    try {
      const result = await api.post("/auth/" + mode, {
        ...Object.fromEntries(new FormData(e.target)),
        staff,
      });
      if (mode === "register") M("verify");
      else if (mode === "forgot") M("reset");
      else if (mode === "reset") M("login");
      else setAuth(result);
      E("");
    } catch (e) {
      E(errorText(e));
    }
  }
  return (
    <form onSubmit={submit}>
      <h2>{mode}</h2>
      {mode === "register" && (
        <input name="name" placeholder="Full name" required />
      )}
      <input
        name="email"
        type="email"
        value={email}
        onChange={(e) => S(e.target.value)}
        placeholder="Email"
        required
      />
      {["verify", "reset"].includes(mode) && (
        <input name="code" placeholder="Email code" required />
      )}
      {!["verify", "forgot"].includes(mode) && (
        <input
          name="password"
          type="password"
          placeholder="Password"
          required
        />
      )}
      <button>Continue</button>
      {mode === "verify" && (
        <button
          type="button"
          onClick={() =>
            api
              .post("/auth/resend", { email })
              .then(() => E("Code sent"))
              .catch((e) => E(errorText(e)))
          }
        >
          Resend code
        </button>
      )}
      <button type="button" onClick={() => M("forgot")}>
        Forgot password
      </button>
      {!staff && (
        <button type="button" onClick={() => M("register")}>
          Create account
        </button>
      )}
      <button type="button" onClick={() => M("login")}>
        Back to login
      </button>
      <p>{error}</p>
    </form>
  );
}
