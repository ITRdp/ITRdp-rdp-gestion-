import Link from "next/link";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";

export const metadata = { title: "Recuperar contraseña · RDP Gestión" };

type OlvidastePageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function OlvidastePage({ searchParams }: OlvidastePageProps) {
  const params = await searchParams;
  const enlaceInvalido = params.error === "enlace";

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-[var(--wine-900)] px-4 py-12">
      <div className="brand-texture absolute inset-0" aria-hidden />
      <section className="surface relative z-10 w-full max-w-md rounded-lg p-6 sm:p-8">
        <h1 className="font-display text-2xl text-[var(--wine-900)]">
          Recuperar contraseña
        </h1>
        {enlaceInvalido ? (
          <p
            className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
            role="alert"
          >
            El enlace de recuperación no es válido o ya caducó. Solicita uno
            nuevo con tu correo del despacho.
          </p>
        ) : (
          <p className="mt-2 text-sm text-[var(--muted)]">
            Te enviaremos un enlace a tu correo del despacho.
          </p>
        )}
        <div className="mt-6">
          <ForgotPasswordForm />
        </div>
        <p className="mt-6 text-center text-sm">
          <Link href="/login" className="text-[var(--gold-500)] hover:underline">
            Volver al acceso
          </Link>
        </p>
      </section>
    </main>
  );
}
