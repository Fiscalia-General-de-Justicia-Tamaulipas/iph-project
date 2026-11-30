-- BORRADOR PARA REVISION MANUAL.
-- NO EJECUTAR hasta que el esquema y el script sean aprobados.
-- Basado en backend/app/models/iph.py:ConocimientoHecho.
-- No modifica dbo.iph ni elimina o altera objetos existentes.
-- No crea FK a dbo.IPH: la existencia del padre se validara en Flask.

IF OBJECT_ID(N'dbo.conocimiento_hecho', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[conocimiento_hecho] (
        [id] INT IDENTITY(1,1) NOT NULL,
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
            PRIMARY KEY ([id]),
        CONSTRAINT [UQ_conocimiento_hecho_iph_id]
            UNIQUE ([iph_id])
    );
END;
