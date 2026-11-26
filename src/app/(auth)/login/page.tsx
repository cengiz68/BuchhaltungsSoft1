import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata = { title: "Anmelden" };

export default function LoginPage() {
  return (
    <div className="card">
      <h1 className="mb-4 text-lg font-semibold">Anmelden</h1>
      <LoginForm />
      <p className="mt-4 text-center text-sm text-slate-600">
        Noch kein Konto?{" "}
        <Link className="text-brand-600 hover:underline" href="/registrieren">Jetzt registrieren</Link>
      </p>
    </div>
  );
}
