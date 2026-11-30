-- Crea dbo.iph_capturas_web solo si la tabla aún no existe.
-- Columnas, tipos, nulabilidad, PK, restricción única e índice derivan de
-- IPHCaptura en backend/app/models/iph.py.
-- El README documenta además una FK de iph_id a dbo.iph.ID_IPH.
-- Los archivos de migración citados por el README no están presentes en este workspace;
-- confirme esa FK y el tipo INT de dbo.iph.ID_IPH antes de probar en una base de pruebas.
-- No modifica ni elimina objetos existentes. No añade defaults de servidor:
-- actualizado_en recibe su default desde SQLAlchemy.

IF OBJECT_ID(N'dbo.iph_capturas_web', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[iph_capturas_web] (
        [id] INT IDENTITY(1, 1) NOT NULL,
        [iph_id] INT NOT NULL,
        [pantalla] NVARCHAR(80) NOT NULL,
        [datos_json] NVARCHAR(MAX) NOT NULL,
        [actualizado_en] DATETIME2 NOT NULL,
        PRIMARY KEY ([id]),
        CONSTRAINT [uq_iph_captura_pantalla] UNIQUE ([iph_id], [pantalla]),
        FOREIGN KEY ([iph_id]) REFERENCES [dbo].[iph] ([ID_IPH])
    );

    CREATE INDEX [IX_iph_capturas_web_iph_id]
        ON [dbo].[iph_capturas_web] ([iph_id]);
END;
