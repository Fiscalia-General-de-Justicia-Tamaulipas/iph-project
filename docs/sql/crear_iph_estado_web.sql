-- Crea dbo.iph_estado_web solo si la tabla aún no existe.
-- Derivado de IPHEstadoWeb en backend/app/models/iph.py.
-- Probar primero en una base de pruebas. No modifica ni elimina objetos existentes.
-- El modelo no declara FK a dbo.iph ni defaults de servidor.
-- estado y actualizado_en reciben defaults desde SQLAlchemy.

IF OBJECT_ID(N'dbo.iph_estado_web', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[iph_estado_web] (
        [iph_id] INT NOT NULL,
        [estado] NVARCHAR(20) NOT NULL,
        [actualizado_en] DATETIME2 NOT NULL,
        PRIMARY KEY ([iph_id])
    );
END;
