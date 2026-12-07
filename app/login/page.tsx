import { LoginForm } from "@/components/login-form";
import { APP_NAME, ORG_NAME } from "@/lib/constants";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6">
          <p className="text-xs font-medium tracking-[0.16em] text-primary uppercase">{ORG_NAME}</p>
          <h1 className="mt-2 font-display text-4xl tracking-tight">{APP_NAME}</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Committee accounts for the renovation. Sign in with the username an admin created. There is no public registration.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
