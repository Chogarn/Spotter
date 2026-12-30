import Image, { type StaticImageData } from "next/image";
import Link from "next/link";

import { InstalarApp } from "@/components/InstalarApp";
import { Logo } from "@/components/Logo";
import { PieLegal } from "@/components/PieLegal";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

import entrenar from "./entrenar.webp";
import mapa from "./mapa.webp";
import propuesta from "./propuesta.webp";
import { SerieDeMuestra } from "./SerieDeMuestra";

// La portada pública, para quien no tiene sesión (decisión 167). Se ve en "/" (el proxy reescribe la
// raíz a esta ruta cuando no hay cookie de sesión); quien ya inició sesión ve Inicio.
// Arriba, una barra que se carga con los discos y el teléfono en el medio; al bajar, una pila de discos
// sobre la barra parada, uno por paso de la semana, y un mosaico con lo que la app muestra del avance.
// Con la app ya instalada (`instalada:`) queda solo la parte de arriba, con los botones para entrar.

const DEMO = "https://youtu.be/lNjnzj29kY4";

const CLARO = "bg-primary-foreground text-primary hover:bg-primary-foreground/90";
const BORDE =
  "border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground";

// Los discos de la barra, de adentro hacia afuera: x del lado izquierdo, ancho, alto y color. El lado
// derecho es el espejo. Entran de a pares, en ese orden (`.barra-disco` en globals.css).
const DISCOS = [
  { x: 334, ancho: 54, alto: 310, color: "fill-disco-rojo" },
  { x: 282, ancho: 48, alto: 270, color: "fill-disco-azul" },
  { x: 240, ancho: 38, alto: 198, color: "fill-disco-amarillo" },
  { x: 206, ancho: 30, alto: 134, color: "fill-disco-verde" },
];

function Barra() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 330"
      className="absolute top-5 left-1/2 block w-[max(100%,800px)] max-w-none -translate-x-1/2 md:top-9 instalada:static instalada:left-auto instalada:mx-[calc(50%-max(50%,270px))] instalada:w-[max(100%,540px)] instalada:translate-x-0"
    >
      <rect y="154" width="1200" height="22" className="fill-background" />
      <rect x="392" y="142" width="16" height="46" rx="4" className="fill-input" />
      <rect x="792" y="142" width="16" height="46" rx="4" className="fill-input" />
      {DISCOS.map(({ x, ancho, alto, color }, i) =>
        [x, 1200 - x - ancho].map((izquierda, lado) => (
          <rect
            key={izquierda}
            x={izquierda}
            y={165 - alto / 2}
            width={ancho}
            height={alto}
            rx={ancho * 0.27}
            className={cn("barra-disco", color)}
            style={
              { "--desde": lado ? "420px" : "-420px", animationDelay: `${150 + i * 250}ms` } as React.CSSProperties
            }
          />
        )),
      )}
    </svg>
  );
}

// Una pantalla real de la app dentro de un teléfono.
function Telefono({
  src,
  alt,
  eager,
  className,
}: {
  src: StaticImageData;
  alt: string;
  eager?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("overflow-hidden rounded-[2.4rem] border-[9px] border-[#0c1322] bg-[#0c1322]", className)}>
      {/* Ya viene chica y en webp: no hace falta pasarla por el optimizador de Vercel. */}
      <Image
        src={src}
        alt={alt}
        unoptimized
        loading={eager ? "eager" : "lazy"}
        className="block h-auto w-full rounded-[1.8rem]"
      />
    </div>
  );
}

// Un paso de la semana: un disco ancho, cada vez más angosto, como en una barra cargada.
function Paso({
  titulo,
  texto,
  className,
  children,
}: {
  titulo: string;
  texto: string;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <li
      className={cn(
        "relative mx-auto grid items-center gap-7 overflow-hidden rounded-[2.75rem] p-7 sm:p-12 md:grid-cols-[1.1fr_1fr] md:p-14",
        className,
      )}
    >
      <div>
        <h2 className="m-0 text-[2.4rem] leading-none font-bold text-balance md:text-6xl">{titulo}</h2>
        <p className="mt-3 mb-0 text-lg text-pretty">{texto}</p>
      </div>
      {children}
    </li>
  );
}

// Los días entrenados del calendario de ejemplo (4 semanas).
const ENTRENADOS = [0, 2, 3, 5, 7, 9, 10, 12, 14, 16, 18, 21, 22];

// El peso del press de banca de ejemplo, semana a semana: x, y de cada punto.
const EVOLUCION = [
  [20, 140],
  [120, 140],
  [220, 108],
  [320, 76],
  [420, 76],
  [500, 36],
];

function Evolucion() {
  const linea = `M${EVOLUCION.map((punto) => punto.join(" ")).join(" L")}`;
  return (
    <svg viewBox="0 0 560 170" role="img" aria-label="Press de banca, de 50 a 62,5 kg en seis semanas" className="w-full">
      <path d={`${linea} V165 H20Z`} className="fill-disco-verde/15" />
      <path d={linea} fill="none" strokeWidth="6" strokeLinejoin="round" className="stroke-disco-verde" />
      {EVOLUCION.slice(0, -1).map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="7" strokeWidth="5" className="fill-card stroke-disco-verde" />
      ))}
      <circle cx="500" cy="36" r="11" className="fill-disco-azul" />
      <g className="fill-disco-tinta font-heading text-[26px] font-bold">
        <text x="14" y="120">50 kg</text>
        <text x="400" y="26">62,5 kg</text>
      </g>
    </svg>
  );
}

// Una pieza del mosaico "Y ves cómo avanzás". Las anchas ocupan dos tercios de la fila.
function Pieza({
  titulo,
  ancha,
  className,
  children,
}: {
  titulo: string;
  ancha?: boolean;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-h-[17rem] flex-col justify-between gap-5 overflow-hidden rounded-[2rem] p-7 md:min-h-80",
        ancha && "md:col-span-2",
        className,
      )}
    >
      <h3 className="m-0 font-heading text-[2rem] leading-none font-bold text-balance md:text-[2.5rem]">{titulo}</h3>
      {children}
    </div>
  );
}

export default function Bienvenida() {
  return (
    <main className="flex flex-1 flex-col overflow-hidden bg-primary text-primary-foreground">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4">
        <Logo className="text-[2rem]" />
        <Link href="/login" className="py-3 font-semibold instalada:hidden">
          Iniciar sesión
        </Link>
      </header>

      <div className="mx-auto grid w-full max-w-6xl justify-items-center px-5 pt-5 text-center md:pt-10">
        <h1 className="m-0 text-[3.1rem] leading-[0.95] text-balance sm:text-7xl md:text-8xl">
          Cada semana, <br />
          los kilos <span className="whitespace-nowrap">que te tocan</span>
        </h1>
        <p className="mt-5 mb-7 max-w-[34rem] text-xl text-pretty text-primary-foreground/80">
          Spotter arma tu rutina de gimnasio, anota lo que levantás y prepara la semana siguiente con eso.
        </p>
        <div className="flex w-full flex-col justify-center gap-3 sm:flex-row">
          <Button size="xl" className={cn("sm:px-7", CLARO)} nativeButton={false} render={<Link href="/registro" />}>
            Crear cuenta
          </Button>
          <Button
            size="xl"
            variant="outline"
            className={cn("sm:px-7 instalada:hidden", BORDE)}
            nativeButton={false}
            render={<a href="#como-funciona" />}
          >
            Ver cómo funciona
          </Button>
          <Button
            size="xl"
            variant="outline"
            className={cn("hidden sm:px-7 instalada:inline-flex", BORDE)}
            nativeButton={false}
            render={<Link href="/login" />}
          >
            Iniciar sesión
          </Button>
        </div>
      </div>

      <div className="relative mt-8 h-[430px] overflow-hidden md:h-[540px] instalada:h-auto">
        <Barra />
        <Telefono
          src={entrenar}
          alt="El modo entrenar, con la serie que toca y el botón Serie hecha"
          eager
          className="absolute top-0 left-1/2 w-[236px] -translate-x-1/2 md:w-[290px] instalada:hidden"
        />
      </div>

      <section id="como-funciona" aria-label="Cómo funciona" className="relative pb-24 instalada:hidden">
        {/* La barra parada, que asoma entre disco y disco. */}
        <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-6 -translate-x-1/2 bg-background" />
        <ol className="m-0 grid list-none gap-3.5 p-0">
          <Paso
            titulo="La IA te propone la semana"
            texto="Con tu objetivo, tu nivel y tus días. La aceptás o la descartás."
            className="w-[min(70rem,94%)] bg-disco-rojo"
          >
            <div className="-mb-7 h-80 w-full max-w-[17rem] justify-self-center overflow-hidden sm:-mb-12 md:-mb-14">
              <Telefono src={propuesta} alt="La semana que propone la IA, con los ejercicios del día 1" />
            </div>
          </Paso>
          <Paso
            titulo="Entrenás serie por serie"
            texto="Tocás la serie que hiciste y el descanso arranca solo."
            className="w-[min(64rem,90%)] bg-disco-azul"
          >
            <SerieDeMuestra />
          </Paso>
          <Paso
            titulo="Cerrás la semana"
            texto="Y contás cómo te sentiste, si querés."
            className="w-[min(58rem,86%)] bg-disco-amarillo text-disco-tinta"
          >
            <div>
              <div aria-hidden="true" className="flex justify-center gap-2.5">
                {[1, 2, 3, 4].map((dia) => (
                  <span
                    key={dia}
                    className="grid size-12 place-items-center rounded-full border-4 border-disco-tinta bg-disco-verde font-heading text-2xl font-bold text-white sm:size-14"
                  >
                    {dia}
                  </span>
                ))}
              </div>
              <p className="mt-4 mb-0 rounded-3xl bg-card px-5 py-4">
                “Bien, aunque el último día llegué cansado de piernas.”
              </p>
            </div>
          </Paso>
          <Paso
            titulo="Y los kilos suben"
            texto="Donde te sobraron repeticiones. Donde no llegaste, no."
            className="w-[min(52rem,82%)] bg-disco-verde-texto"
          >
            <p className="m-0 text-center">
              <span className="block font-heading text-7xl leading-none font-bold whitespace-nowrap md:text-8xl">
                62,5 kg
              </span>
              <span className="mt-3 block text-lg font-medium">Press de banca, antes 60 kg</span>
            </p>
          </Paso>
        </ol>
      </section>

      <section className="bg-background text-foreground instalada:hidden">
        <div className="mx-auto w-full max-w-6xl px-5 py-16 md:py-28">
          <h2 className="mt-0 mb-8 text-[2.5rem] leading-none font-bold md:text-6xl">Y ves cómo avanzás</h2>
          <div className="grid gap-3.5 md:grid-cols-3">
            <Pieza titulo="Mirá qué músculos trabajaste" ancha className="bg-disco-azul pb-0 text-white md:flex-row">
              <Telefono
                src={mapa}
                alt="El mapa muscular, con los músculos trabajados en la semana"
                className="-mb-60 w-full max-w-[16rem] flex-none self-center md:self-start"
              />
            </Pieza>
            <Pieza titulo="Los días que fuiste" className="bg-disco-verde-texto text-white">
              <div role="img" aria-label="Un mes del calendario, con los días entrenados" className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: 28 }, (_, dia) => (
                  <span
                    key={dia}
                    className={cn("aspect-square rounded-full", ENTRENADOS.includes(dia) ? "bg-white" : "bg-white/20")}
                  />
                ))}
              </div>
            </Pieza>
            <Pieza titulo="¿Ya tenés tu rutina?" className="bg-disco-amarillo text-disco-tinta">
              <p className="m-0 text-lg">
                Cargala a mano, sin IA. Cada semana se copia la anterior, con lo que levantaste.
              </p>
            </Pieza>
            <Pieza titulo="Cada ejercicio, semana a semana" ancha className="bg-card">
              <Evolucion />
            </Pieza>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden instalada:hidden">
        <span
          aria-hidden="true"
          className="absolute -top-24 -right-32 size-52 rounded-full border-[28px] border-disco-rojo md:top-auto md:-right-36 md:-bottom-48 md:size-[26rem] md:border-[50px]"
        />
        <div className="relative mx-auto w-full max-w-6xl px-5 py-20 md:py-28">
          <h2 className="m-0 max-w-[12ch] text-5xl leading-none font-bold text-balance sm:text-7xl md:text-8xl">
            Empezá por el día 1
          </h2>
          <p className="mt-5 mb-7 max-w-[34rem] text-lg text-pretty text-primary-foreground/80">
            Creá tu cuenta y armá tu primera semana, con la IA o a mano. Se usa desde el navegador y también se
            instala en el teléfono.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button size="xl" className={cn("sm:px-7", CLARO)} nativeButton={false} render={<Link href="/registro" />}>
              Crear cuenta
            </Button>
            <Button
              size="xl"
              variant="outline"
              className={cn("sm:px-7", BORDE)}
              nativeButton={false}
              render={<a href={DEMO} target="_blank" rel="noopener noreferrer" />}
            >
              Ver la demo (3 min)
            </Button>
            {/* Solo en el teléfono y si todavía no está instalada (decisión 116). */}
            <InstalarApp className={cn("h-12 border px-5 text-base", BORDE)} />
          </div>
        </div>
      </section>

      <footer className="relative mt-auto border-t border-primary-foreground/20 bg-primary">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap justify-between gap-x-8 gap-y-2 px-5 pt-6 pb-10 text-sm text-primary-foreground/80">
          <span>Para mayores de 18 años. Spotter no da consejos médicos.</span>
          <PieLegal className="m-0 text-left" />
        </div>
      </footer>
    </main>
  );
}
