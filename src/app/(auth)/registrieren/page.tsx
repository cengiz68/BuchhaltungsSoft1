import Link from "next/link";
import { RegisterForm } from "./register-form";

export const metadata = { title: "Registrieren" };

export default function RegisterPage() {
  return (
    <div className="card">
      <h1 className="mb-4 text-lg font-semibold">Konto erstellen</h1>
      <RegisterForm />
      <p className="mt-4 text-center text-sm text-slate-600">
        Bereits registriert?{" "}
        <Link className="text-brand-600 hover:underline" href="/login">Anmelden</Link>
      </p>
    </div>
  );
}
