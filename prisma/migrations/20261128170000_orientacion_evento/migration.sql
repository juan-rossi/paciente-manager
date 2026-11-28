-- Métricas de la landing de orientación con IA (ver src/lib/orientacion/).
-- Sin texto del paciente ni datos personales.

-- CreateTable
CREATE TABLE "OrientacionEvento" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paraQuien" TEXT NOT NULL,
    "resultado" TEXT NOT NULL,
    "bandera" TEXT,
    "urgencia" TEXT,
    "confianza" TEXT,
    "especialidadIa" "Especialidad",
    "especialidad" "Especialidad",
    "ciudad" TEXT,
    "cantidadMedicos" INTEGER,
    "aclaraciones" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "OrientacionEvento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrientacionEvento_createdAt_idx" ON "OrientacionEvento"("createdAt");
