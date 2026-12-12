import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";

type LocalAuthScreenProps = {
  onAuthenticated: () => void;
};

export default function LocalAuthScreen({ onAuthenticated }: LocalAuthScreenProps) {
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const setupStatus = trpc.auth.status.useQuery();

  const login = trpc.auth.login.useMutation({
    onSuccess: onAuthenticated,
    onError: (error) => setErrorMessage(error.message),
  });
  const setup = trpc.auth.setup.useMutation({
    onSuccess: onAuthenticated,
    onError: (error) => setErrorMessage(error.message),
  });

  const isSettingUp = setupStatus.data?.needsSetup === true;
  const isPending = login.isPending || setup.isPending;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");

    if (isSettingUp) {
      if (password !== confirmPassword) {
        setErrorMessage("The passwords do not match.");
        return;
      }
      setup.mutate({
        username,
        name,
        email: email || undefined,
        password,
      });
      return;
    }

    login.mutate({ username, password });
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fff9fb] px-4 py-10 text-[#24111f]">
      <section className="w-full max-w-md rounded-3xl border border-[#f2d9e4] bg-[#fffafd] p-7 shadow-[0_18px_50px_rgba(80,20,75,0.08)] sm:p-9">
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#b31459]">
          Hotel Operations
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-[-0.04em]">
          {setupStatus.isLoading
            ? "Connecting to your hotel database"
            : isSettingUp
              ? "Create the hotel administrator"
              : "Sign in"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#82677a]">
          {setupStatus.isLoading
            ? "Checking whether this installation needs its first account."
            : isSettingUp
              ? "This one-time setup creates the first local administrator. Use a unique username and a strong password."
              : "Sign in with the local account created by your hotel administrator."}
        </p>

        {!setupStatus.isLoading && setupStatus.error && (
          <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-800">
            Could not check installation status: {setupStatus.error.message}
          </p>
        )}

        {!setupStatus.isLoading && !setupStatus.error && (
          <form onSubmit={submit} className="mt-6 space-y-4">
            {isSettingUp && (
              <>
                <Input
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Administrator's full name"
                  aria-label="Administrator name"
                  minLength={2}
                  maxLength={180}
                />
                <Input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Email (optional)"
                  aria-label="Administrator email"
                  maxLength={320}
                />
              </>
            )}
            <Input
              required
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Username"
              aria-label="Username"
              minLength={isSettingUp ? 3 : 1}
              maxLength={64}
            />
            <Input
              required
              type="password"
              autoComplete={isSettingUp ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={isSettingUp ? "Password (12+ characters)" : "Password"}
              aria-label="Password"
              minLength={isSettingUp ? 12 : 1}
              maxLength={128}
            />
            {isSettingUp && (
              <Input
                required
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Confirm password"
                aria-label="Confirm password"
                minLength={12}
                maxLength={128}
              />
            )}
            {isSettingUp && (
              <p className="text-xs leading-5 text-[#82677a]">
                Use at least 12 characters with uppercase, lowercase, and a number.
              </p>
            )}
            {errorMessage && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
                {errorMessage}
              </p>
            )}
            <Button
              type="submit"
              disabled={isPending}
              className="h-11 w-full rounded-xl bg-[#b31459] text-sm font-semibold text-white hover:bg-[#8e1049]"
            >
              {isPending
                ? "Please wait…"
                : isSettingUp
                  ? "Create administrator"
                  : "Sign in"}
            </Button>
          </form>
        )}
      </section>
    </main>
  );
}
