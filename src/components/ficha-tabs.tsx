"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn } from "@/lib/utils";

export type FichaTab = {
  value: string;
  label: string;
  // Cantidad de registros, al lado del nombre. undefined = sin contador.
  count?: number;
  content: ReactNode;
};

const IrAPestanaContext = createContext<(value: string) => void>(() => {});

// Pestañas de la ficha del paciente. Es cliente solo por el estado de la
// pestaña activa: el contenido de cada una llega ya armado desde el server
// component (patient-summary.tsx).
//
// La pestaña se refleja en la URL (`?tab=evolucion`) para que un refresh deje
// al médico donde estaba; `replaceState` evita una navegación de Next y no
// ensucia el historial (mismo criterio que dashboard-tabs.tsx).
//
// keepMounted: los paneles ocultos siguen montados para no perder lo que se
// estaba escribiendo o dictando (una evolución a medio cargar) al cambiar de
// pestaña.
export function FichaTabs({ tabs, initialTab }: { tabs: FichaTab[]; initialTab?: string }) {
  const valida = (value: string | undefined) => tabs.some((t) => t.value === value);
  const [tab, setTabState] = useState(valida(initialTab) ? initialTab! : tabs[0].value);

  function setTab(value: string) {
    setTabState(value);
    const url = new URL(window.location.href);
    if (value === tabs[0].value) url.searchParams.delete("tab");
    else url.searchParams.set("tab", value);
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }

  return (
    <IrAPestanaContext.Provider value={setTab}>
      <TabsPrimitive.Root
        value={tab}
        onValueChange={(value) => setTab(value as string)}
        className="flex flex-col"
      >
        {/* Estilo "carpeta": la pestaña activa es una solapa del mismo color
            que la tarjeta del contenido y tapa su borde superior (la tira se
            monta 1px sobre la tarjeta), así quedan unidas. En mobile las
            pestañas no entran: se desplazan de costado. */}
        <div className="relative z-10 -mb-px overflow-x-auto subtle-scrollbar print:hidden">
          <TabsPrimitive.List className="flex w-max min-w-full flex-nowrap gap-0.5 px-2">
            {tabs.map((t) => (
              <TabsPrimitive.Tab
                key={t.value}
                value={t.value}
                className={cn(
                  "group/tab inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-t-xl border border-b-0 border-transparent px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors outline-none motion-reduce:transition-none",
                  "hover:bg-muted/60 hover:text-foreground",
                  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                  "data-active:border-border data-active:bg-card data-active:text-foreground data-active:shadow-[inset_0_2px_0_var(--primary)] data-active:hover:bg-card"
                )}
              >
                {t.label}
                {t.count !== undefined && (
                  <span
                    className={cn(
                      "rounded-full bg-muted px-1.5 text-xs font-semibold text-muted-foreground tabular-nums",
                      "group-data-active/tab:bg-primary/10 group-data-active/tab:text-primary",
                      t.count === 0 && "opacity-60 group-data-active/tab:opacity-100"
                    )}
                  >
                    {t.count}
                  </span>
                )}
              </TabsPrimitive.Tab>
            ))}
          </TabsPrimitive.List>
        </div>
        {tabs.map((t) => (
          <TabsPrimitive.Panel
            key={t.value}
            value={t.value}
            keepMounted
            className="rounded-xl border border-border bg-card p-4 text-sm outline-none sm:p-5 print:border-0 print:bg-transparent print:p-0"
          >
            {t.content}
          </TabsPrimitive.Panel>
        ))}
      </TabsPrimitive.Root>
    </IrAPestanaContext.Provider>
  );
}

// Botón/enlace que lleva a otra pestaña de la ficha (p. ej. "Ver todas las
// evoluciones" desde el resumen).
export function IrAPestana({
  value,
  children,
  className,
}: {
  value: string;
  children: ReactNode;
  className?: string;
}) {
  const irA = useContext(IrAPestanaContext);
  return (
    <button
      type="button"
      onClick={() => {
        irA(value);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
      className={cn(
        "cursor-pointer text-sm font-medium text-primary hover:underline focus-visible:underline focus-visible:outline-none",
        className
      )}
    >
      {children}
    </button>
  );
}
