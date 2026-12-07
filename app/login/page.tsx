import Image from "next/image";
import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <Image
            src="/brand/qutbi-logo.png"
            alt="قطبي مسجد Project"
            width={1100}
            height={651}
            priority
            className="mx-auto h-auto w-full max-w-[320px]"
          />
          <h1 className="sr-only">Sign in to Masjid Project Finance</h1>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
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
