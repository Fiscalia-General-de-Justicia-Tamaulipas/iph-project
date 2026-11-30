-- PROPUESTA PARA REVISION; NO EJECUTAR SIN AUTORIZACION.
-- Destino esperado: PGJ_NSJP.
-- Crea dbo.conocimiento_hecho solo si la tabla no existe.
-- No modifica dbo.IPH ni ninguna tabla existente.
-- No incluye FK porque dbo.IPH.ID_IPH no tiene PK ni índice UNIQUE.
-- La existencia del IPH debe validarse en Flask antes de guardar.
-- UQ_conocimiento_hecho_iph_id garantiza como máximo una fila por IPH.
-- No se definen defaults de servidor; id usa IDENTITY para coincidir con
-- el autoincremento implícito del Integer primary key de SQLAlchemy.

IF DB_NAME() <> N'PGJ_NSJP'
BEGIN
    PRINT N'No se creó dbo.conocimiento_hecho: la base actual no es PGJ_NSJP.';
END
ELSE IF OBJECT_ID(N'dbo.conocimiento_hecho', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[conocimiento_hecho] (
        [id] INT IDENTITY(1, 1) NOT NULL,
        [iph_id] INT NOT NULL,
        [id_institucion_informante] INT NULL,
        [id_cargo] INT NULL,
        [id_estado] INT NULL,
        [id_municipio] INT NULL,
        [id_usuario] INT NULL,
        [fecha_conocimiento] DATE NULL,
        [hora_conocimiento] VARCHAR(5) NULL,
        [fecha_arribo] DATE NULL,
        [hora_arribo] VARCHAR(5) NULL,
        [como_se_entero] VARCHAR(30) NULL,
        [numero_911] VARCHAR(20) NULL,
        CONSTRAINT [PK_conocimiento_hecho]
            PRIMARY KEY CLUSTERED ([id]),
        CONSTRAINT [UQ_conocimiento_hecho_iph_id]
            UNIQUE ([iph_id])
    );
END
ELSE
BEGIN
    PRINT N'dbo.conocimiento_hecho ya existe; esta propuesta no la modifica.';
END;
