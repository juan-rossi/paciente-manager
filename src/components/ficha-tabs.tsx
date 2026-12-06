"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
      <Tabs value={tab} onValueChange={(value) => setTab(value as string)} className="gap-5">
        {/* En mobile las pestañas no entran: se desplazan de costado. */}
        <div className="overflow-x-auto subtle-scrollbar print:hidden">
          <TabsList variant="line" className="w-full flex-nowrap gap-5 border-b border-border">
            {tabs.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className="-mb-px py-2.5">
                {t.label}
                {t.count !== undefined && (
                  <span className="rounded-full bg-muted px-1.5 text-xs font-medium text-muted-foreground tabular-nums">
                    {t.count}
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {tabs.map((t) => (
          <TabsContent key={t.value} value={t.value} keepMounted>
            {t.content}
          </TabsContent>
        ))}
      </Tabs>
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
