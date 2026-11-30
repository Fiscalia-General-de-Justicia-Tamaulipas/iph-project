-- Crea dbo.policias_actuantes solo si la tabla aún no existe; no modifica ni elimina objetos existentes.
-- Derivado de la clase PolicíaActuante en backend/app/models/iph.py.
-- Probar primero en una base de pruebas y verificar el esquema antes de usarlo en producción.
-- El modelo no fija esquema para esta tabla; aquí se asume dbo, como requiere la instalación solicitada.
-- Depende de la tabla preexistente dbo.iph y de su columna ID_IPH INT.
-- Los defaults Boolean del modelo son del ORM, no defaults de servidor; por eso no se declaran aquí.

IF OBJECT_ID(N'dbo.policias_actuantes', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[policias_actuantes] (
        [id] INT IDENTITY(1, 1) NOT NULL,
        [iph_id] INT NOT NULL,
        [nombre] VARCHAR(150) NULL,
        [paterno] VARCHAR(100) NULL,
        [materno] VARCHAR(100) NULL,
        [primer_apellido] VARCHAR(100) NULL,
        [segundo_apellido] VARCHAR(100) NULL,
        [nombres] VARCHAR(150) NULL,
        [institucion] VARCHAR(50) NULL,
        [institucion_otra] VARCHAR(150) NULL,
        [grado_cargo] VARCHAR(100) NULL,
        [id_cargo] INT NULL,
        [unidad_arribo] VARCHAR(100) NULL,
        [es_primer_respondiente] BIT NULL,
        [pol_responsable] BIT NULL,
        [hechos_ciertos] BIT NULL,
        [id_tipo_actor] INT NULL,
        PRIMARY KEY ([id]),
        FOREIGN KEY ([iph_id]) REFERENCES [dbo].[iph] ([ID_IPH])
    );
END;
