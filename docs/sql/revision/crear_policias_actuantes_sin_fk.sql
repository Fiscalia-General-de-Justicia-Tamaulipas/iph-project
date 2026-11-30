-- Copia de revisión para la base donde dbo.IPH.ID_IPH no tiene PK ni índice UNIQUE.
-- Crea dbo.policias_actuantes solo si la tabla aún no existe.
-- No declara FK porque SQL Server no permite referenciar dbo.IPH(ID_IPH)
-- sin una clave primaria o restricción/índice UNIQUE en esa columna.
-- La columna iph_id conserva el tipo INT del modelo; la integridad queda a cargo
-- de la aplicación hasta que exista una clave candidata autorizada en la tabla padre.
-- No modifica ni elimina dbo.IPH ni otros objetos existentes.
-- Los defaults Boolean son del ORM y no se declaran como defaults de servidor.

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
        PRIMARY KEY ([id])
    );
END;
