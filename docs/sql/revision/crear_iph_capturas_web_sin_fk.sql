-- Copia de revisión para la base donde dbo.IPH.ID_IPH no tiene PK ni índice UNIQUE.
-- Crea dbo.iph_capturas_web solo si la tabla aún no existe.
-- Columnas, tipos, nulabilidad, PK, restricción única e índice derivan de
-- IPHCaptura en backend/app/models/iph.py.
-- Se omite la FK documentada en el README porque no puede crearse con la
-- estructura confirmada de dbo.IPH; no se modifica la tabla original.
-- La columna iph_id conserva INT y la aplicación debe garantizar que el IPH existe.
-- actualizado_en recibe su default desde SQLAlchemy, no desde SQL Server.

IF OBJECT_ID(N'dbo.iph_capturas_web', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[iph_capturas_web] (
        [id] INT IDENTITY(1, 1) NOT NULL,
        [iph_id] INT NOT NULL,
        [pantalla] NVARCHAR(80) NOT NULL,
        [datos_json] NVARCHAR(MAX) NOT NULL,
        [actualizado_en] DATETIME2 NOT NULL,
        PRIMARY KEY ([id]),
        CONSTRAINT [uq_iph_captura_pantalla] UNIQUE ([iph_id], [pantalla])
    );

    CREATE INDEX [IX_iph_capturas_web_iph_id]
        ON [dbo].[iph_capturas_web] ([iph_id]);
END;
