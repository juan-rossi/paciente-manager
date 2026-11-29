-- Métricas de los médicos en las búsquedas públicas (orientación y
-- directorio): impresiones, visitas al perfil y reservas, por día.

-- CreateTable
CREATE TABLE "MetricaBusqueda" (
    "doctorId" TEXT NOT NULL,
    "fecha" DATE NOT NULL,
    "origen" TEXT NOT NULL,
    "impresiones" INTEGER NOT NULL DEFAULT 0,
    "visitas" INTEGER NOT NULL DEFAULT 0,
    "reservas" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MetricaBusqueda_pkey" PRIMARY KEY ("doctorId","fecha","origen")
);

-- CreateIndex
CREATE INDEX "MetricaBusqueda_fecha_idx" ON "MetricaBusqueda"("fecha");

-- AddForeignKey
ALTER TABLE "MetricaBusqueda" ADD CONSTRAINT "MetricaBusqueda_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
