"use client";

import { FormEvent, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { TurnstileWidget } from "@/components/marketing/turnstile-widget";
import { PASSWORD_MIN } from "@/lib/password-policy";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Combobox,
  ComboboxInputGroup,
  ComboboxInput,
  ComboboxTrigger,
  ComboboxClear,
  ComboboxContent,
  ComboboxItem,
} from "@/components/ui/combobox";
import { Semio360Mark } from "@/components/brand/logo";
import { GoogleIcon } from "@/components/google-icon";
import {
  TITULO_CORTESIA_LABELS,
  TITULO_CORTESIA_OPTIONS,
  type TituloCortesia,
} from "@/lib/titulo-cortesia";
import {
  ESPECIALIDAD_OPTIONS,
  especialidadCompatibleConTitulo,
  especialidadesParaTitulo,
  type Especialidad,
} from "@/lib/especialidad";
import { SIGNUP_PLAN_COOKIE, TRIAL_DIAS } from "@/lib/plan";
import { TerminosContenido } from "@/components/legal/terminos-contenido";
import {
  TERMINOS_COOKIE,
  TERMINOS_COOKIE_MAX_AGE_SECONDS,
  TERMINOS_VERSION,
} from "@/lib/terminos";
import { IMPORTAR_HC_COOKIE } from "@/lib/importacion";

type EspecialidadOption = (typeof ESPECIALIDAD_OPTIONS)[number];

export function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const planElegido = searchParams.get("plan") === "PREMIUM" ? "PREMIUM" : "BASICA";
  const [email, setEmail] = useState("");
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [nroMatricula, setNroMatricula] = useState("");
  const [tituloCortesia, setTituloCortesia] = useState<TituloCortesia | "">("");
  const [especialidad, setEspecialidad] = useState<Especialidad | "">("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  // Solo se marca cuando ya escribió algo en la confirmación, para no
  // mostrar el error mientras todavía está tipeando la primera.
  const passwordNoCoincide = passwordConfirm.length > 0 && passwordConfirm !== password;
  const [aceptaTerminos, setAceptaTerminos] = useState(false);
  const [declaracionProfesional, setDeclaracionProfesional] = useState(false);
  const [quiereImportarHC, setQuiereImportarHC] = useState(false);
  const [terminosAbiertos, setTerminosAbiertos] = useState(false);
  const [error, setError] = useState<string | null>(
    searchParams.get("error") === "terminos"
      ? "Para crear una cuenta nueva aceptá los Términos y condiciones."
      : null,
  );
  const [loading, setLoading] = useState(false);
  const enviandoRef = useRef(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  // Cada token de Turnstile sirve una sola vez: tras un intento fallido se
  // remonta el widget (cambiando su `key`) para que genere uno nuevo.
  const [turnstileKey, setTurnstileKey] = useState(0);

  function renovarTurnstile() {
    setTurnstileToken("");
    setTurnstileKey((k) => k + 1);
  }
  const aceptado = aceptaTerminos && declaracionProfesional;
  // Od./Odont. ven solo especialidades odontológicas; el resto, solo las
  // no odontológicas.
  const especialidadOptions = especialidadesParaTitulo(tituloCortesia);

  function cambiarTitulo(nuevo: TituloCortesia) {
    setTituloCortesia(nuevo);
    if (!especialidadCompatibleConTitulo(nuevo, especialidad)) setEspecialidad("");
  }
  const nombrePlan = planElegido === "PREMIUM" ? "Premium" : "Básico";
  const diasTrial = TRIAL_DIAS[planElegido];
  const beneficios = [
    `${diasTrial} días del plan ${nombrePlan} gratis, sin tarjeta`,
    "Historia clínica y turnos en un solo lugar",
    "Podés cambiar de plan cuando quieras",
  ];

  function handleGoogleSignUp() {
    setError(null);
    if (!aceptado) return;
    // Google salta este formulario: el callback de auth lee esta cookie para
    // exigir y registrar la aceptación al crear la cuenta (ver src/auth.ts).
    document.cookie = `${TERMINOS_COOKIE}=${TERMINOS_VERSION}; path=/; max-age=${TERMINOS_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
    document.cookie = `${SIGNUP_PLAN_COOKIE}=${planElegido}; path=/; max-age=${TERMINOS_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
    document.cookie = quiereImportarHC
      ? `${IMPORTAR_HC_COOKIE}=1; path=/; max-age=${TERMINOS_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`
      : `${IMPORTAR_HC_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
    void signIn("google", { redirectTo: "/dashboard" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!aceptado) {
      setError(
        "Aceptá los Términos y condiciones y la declaración profesional.",
      );
      return;
    }

    if (!tituloCortesia) {
      setError("Elegí un título.");
      return;
    }

    if (!especialidad) {
      setError("Elegí una especialidad.");
      return;
    }

    if (password !== passwordConfirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !turnstileToken) {
      setError("Completá la verificación antes de continuar.");
      return;
    }

    // El estado `loading` tarda un render en deshabilitar el botón: el ref
    // corta en seco un doble clic que llegue antes de ese render.
    if (enviandoRef.current) return;
    enviandoRef.current = true;
    setLoading(true);
    // Si todo sale bien el botón queda deshabilitado hasta que termine la
    // navegación al dashboard (que puede tardar unos segundos); sólo se
    // rehabilita ante un error.
    let exito = false;

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          nombre,
          apellido,
          nroMatricula,
          tituloCortesia,
          especialidad,
          password,
          plan: planElegido,
          aceptaTerminos,
          declaracionProfesional,
          quiereImportarHC,
          turnstileToken,
        }),
        // Sin tope, un servidor colgado deja el botón en "Creando cuenta..."
        // para siempre; así cae en el catch y se puede reintentar.
        signal: AbortSignal.timeout(30_000),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "No se pudo crear la cuenta.");
        renovarTurnstile();
        return;
      }

      const loginResponse = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      exito = true;
      if (!loginResponse || loginResponse.error) {
        // La cuenta se creó bien; si el auto-login falla por algún motivo,
        // que entre a mano en vez de mostrar un error confuso.
        router.replace("/login");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof DOMException && err.name === "TimeoutError"
          ? "El servidor está tardando demasiado. Probá de nuevo en un momento."
          : "No se pudo conectar con el servidor.",
      );
      renovarTurnstile();
    } finally {
      if (!exito) {
        enviandoRef.current = false;
        setLoading(false);
      }
    }
  }

  return (
    <Card className="w-full max-w-4xl gap-0 overflow-hidden py-0 md:grid md:grid-cols-[5fr_7fr]">
      <aside className="hidden flex-col justify-between gap-8 bg-primary p-8 text-primary-foreground md:flex">
        <div className="flex flex-col gap-5">
          <Link href="/" className="w-fit rounded-xl bg-background p-2">
            <Semio360Mark className="size-9" />
          </Link>
          <h2 className="text-2xl leading-tight font-semibold text-balance">
            Tu consultorio, ordenado desde hoy
          </h2>
        </div>
        <ul className="flex flex-col gap-3 text-sm leading-snug">
          {beneficios.map((beneficio) => (
            <li key={beneficio} className="flex gap-2.5">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-current opacity-80" />
              {beneficio}
            </li>
          ))}
        </ul>
      </aside>

      <div className="flex flex-col gap-4 p-6 md:p-8">
        <div className="flex flex-col gap-1.5">
          <Link href="/" className="mb-1 w-fit md:hidden">
            <Semio360Mark className="size-11" />
          </Link>
          <h1 className="text-xl font-semibold">Creá tu cuenta en Semio360</h1>
          <p className="text-sm text-muted-foreground">
            Probá el plan {nombrePlan} gratis durante {diasTrial} días, sin tarjeta.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-[7rem_1fr_1fr]">
            <div className="flex flex-col gap-2">
              <Label htmlFor="tituloCortesia">Título</Label>
              <Select
                value={tituloCortesia}
                onValueChange={(v) => cambiarTitulo(v as TituloCortesia)}
              >
                <SelectTrigger id="tituloCortesia" className="w-full">
                  <SelectValue>
                    {(v: TituloCortesia | "") =>
                      v ? TITULO_CORTESIA_LABELS[v] : "Elegir..."
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {TITULO_CORTESIA_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="nombre">Nombre</Label>
              <Input
                id="nombre"
                autoComplete="given-name"
                value={nombre}
                onChange={(event) => setNombre(event.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="apellido">Apellido</Label>
              <Input
                id="apellido"
                autoComplete="family-name"
                value={apellido}
                onChange={(event) => setApellido(event.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-[7rem_1fr]">
            <div className="flex flex-col gap-2">
              <Label htmlFor="nroMatricula">Nro Matrícula</Label>
              <Input
                id="nroMatricula"
                value={nroMatricula}
                onChange={(event) => setNroMatricula(event.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="especialidad">Especialidad</Label>
              <Combobox
                items={especialidadOptions}
                value={
                  especialidadOptions.find((o) => o.value === especialidad) ??
                  null
                }
                onValueChange={(item) =>
                  setEspecialidad(
                    (item as EspecialidadOption | null)?.value ?? "",
                  )
                }
              >
                <ComboboxInputGroup>
                  <ComboboxInput
                    id="especialidad"
                    placeholder="Buscar especialidad..."
                  />
                  <ComboboxClear aria-label="Limpiar especialidad" />
                  <ComboboxTrigger aria-label="Abrir especialidades" />
                </ComboboxInputGroup>
                <ComboboxContent>
                  {(option: EspecialidadOption) => (
                    <ComboboxItem key={option.value} value={option}>
                      {option.label}
                    </ComboboxItem>
                  )}
                </ComboboxContent>
              </Combobox>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Contraseña</Label>
              <PasswordInput
                id="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={PASSWORD_MIN}
                required
              />
              <p className="text-xs text-muted-foreground">Mínimo {PASSWORD_MIN} caracteres.</p>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="passwordConfirm">Confirmar contraseña</Label>
              <PasswordInput
                id="passwordConfirm"
                autoComplete="new-password"
                value={passwordConfirm}
                onChange={(event) => setPasswordConfirm(event.target.value)}
                aria-invalid={passwordNoCoincide || undefined}
                aria-describedby={passwordNoCoincide ? "passwordConfirm-error" : undefined}
                required
              />
              {passwordNoCoincide && (
                <p id="passwordConfirm-error" className="text-xs text-destructive">
                  Las contraseñas no coinciden.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3">
            <div className="flex items-start gap-2.5">
              <Checkbox
                id="aceptaTerminos"
                checked={aceptaTerminos}
                onCheckedChange={(checked) =>
                  setAceptaTerminos(checked === true)
                }
                className="mt-0.5"
              />
              <Label
                htmlFor="aceptaTerminos"
                className="block text-xs leading-snug font-normal"
              >
                Leí y acepto los{" "}
                <button
                  type="button"
                  onClick={() => setTerminosAbiertos(true)}
                  className="font-medium text-primary underline underline-offset-2"
                >
                  Términos y condiciones
                </button>{" "}
                y el{" "}
                <a
                  href="/acuerdo-datos"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-primary underline underline-offset-2"
                >
                  Acuerdo de tratamiento de datos
                </a>
                .
              </Label>
            </div>
            <div className="flex items-start gap-2.5">
              <Checkbox
                id="declaracionProfesional"
                checked={declaracionProfesional}
                onCheckedChange={(checked) =>
                  setDeclaracionProfesional(checked === true)
                }
                className="mt-0.5"
              />
              <Label
                htmlFor="declaracionProfesional"
                className="block text-xs leading-snug font-normal"
              >
                Declaro ser profesional de la salud matriculado y asumo la
                responsabilidad clínica y legal sobre los datos y decisiones en
                mi consultorio.
              </Label>
            </div>
          </div>

          <div className="flex items-start gap-2.5 px-3">
            <Checkbox
              id="quiereImportarHC"
              checked={quiereImportarHC}
              onCheckedChange={(checked) => setQuiereImportarHC(checked === true)}
              className="mt-0.5"
            />
            <Label htmlFor="quiereImportarHC" className="flex flex-col items-start gap-0.5 font-normal">
              <span className="text-sm leading-snug font-medium">
                Quiero importar mis historias clínicas
              </span>
              <span className="text-xs leading-snug text-muted-foreground">
                Si usás otro sistema o planillas, nuestro equipo carga tus pacientes por vos, sin cargo.
              </span>
            </Label>
          </div>

          <TurnstileWidget key={turnstileKey} onToken={setTurnstileToken} />
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button
            type="submit"
            disabled={loading || !aceptado}
            aria-busy={loading}
          >
            {loading && <Loader2 className="size-4 animate-spin" />}
            {loading ? "Creando cuenta..." : "Crear cuenta gratis"}
          </Button>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" />o
            <div className="h-px flex-1 bg-border" />
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleGoogleSignUp}
            disabled={loading || !aceptado}
          >
            <GoogleIcon />
            Continuar con Google
          </Button>
        </form>
        <p className="text-center text-sm text-muted-foreground">
          ¿Ya tenés cuenta?{" "}
          <Link
            href="/login"
            className="font-medium text-primary hover:underline"
          >
            Iniciar sesión
          </Link>
        </p>
      </div>

      <Dialog open={terminosAbiertos} onOpenChange={setTerminosAbiertos}>
        <DialogContent className="max-h-[85dvh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Términos y condiciones</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto pr-1">
            <TerminosContenido />
          </div>
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>
    </Card>
  );
}
