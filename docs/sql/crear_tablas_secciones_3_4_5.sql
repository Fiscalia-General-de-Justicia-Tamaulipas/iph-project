/*
  Crea únicamente las tablas relacionales que faltan para las Secciones 3, 4 y 5.

  Origen de las columnas:
    - dbo.conocimiento_hecho: modelo ConocimientoHecho de backend/app/models/iph.py
    - dbo.inspecciones_lugar: modelo InspeccionLugar de backend/app/models/iph.py
    - dbo.narracion_primer_respondiente: modelo NarracionPrimerRespondiente de
      backend/app/models/iph.py

  Probar primero en una base de pruebas.
  Script idempotente: crea cada tabla solo si aún no existe. No elimina ni altera
  objetos existentes. No crea llaves foráneas hacia dbo.iph porque ID_IPH no
  tiene una clave única que SQL Server pueda referenciar en la base de pruebas.
*/

IF OBJECT_ID(N'dbo.conocimiento_hecho', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.conocimiento_hecho (
        id INT IDENTITY(1,1) NOT NULL,
        iph_id INT NOT NULL,
        id_institucion_informante INT NULL,
        id_cargo INT NULL,
        id_estado INT NULL,
        id_municipio INT NULL,
        id_usuario INT NULL,
        fecha_conocimiento DATE NULL,
        hora_conocimiento VARCHAR(5) NULL,
        fecha_arribo DATE NULL,
        hora_arribo VARCHAR(5) NULL,
        como_se_entero VARCHAR(30) NULL,
        numero_911 VARCHAR(20) NULL,
        CONSTRAINT PK_conocimiento_hecho PRIMARY KEY (id)
    );
END;
GO

IF OBJECT_ID(N'dbo.inspecciones_lugar', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.inspecciones_lugar (
        id INT IDENTITY(1,1) NOT NULL,
        iph_id INT NOT NULL,
        fecha_inspeccion DATE NULL,
        hora_inspeccion VARCHAR(10) NULL,
        tipo_lugar VARCHAR(120) NULL,
        tipo_suelo VARCHAR(120) NULL,
        condiciones_suelo VARCHAR(120) NULL,
        clima VARCHAR(120) NULL,
        iluminacion VARCHAR(120) NULL,
        municipio VARCHAR(120) NULL,
        localidad VARCHAR(120) NULL,
        colonia VARCHAR(200) NULL,
        calle VARCHAR(200) NULL,
        entre_calle VARCHAR(200) NULL,
        y_calle VARCHAR(200) NULL,
        brecha VARCHAR(50) NULL,
        kilometro VARCHAR(50) NULL,
        no_exterior VARCHAR(50) NULL,
        manzana VARCHAR(50) NULL,
        lote VARCHAR(50) NULL,
        latitud VARCHAR(50) NULL,
        longitud VARCHAR(50) NULL,
        referencias VARCHAR(MAX) NULL,
        realizo_inspeccion BIT NULL CONSTRAINT DF_inspecciones_lugar_realizo_inspeccion DEFAULT (0),
        encontro_objeto BIT NULL CONSTRAINT DF_inspecciones_lugar_encontro_objeto DEFAULT (0),
        preservo_lugar BIT NULL CONSTRAINT DF_inspecciones_lugar_preservo_lugar DEFAULT (0),
        realizo_priorizacion BIT NULL CONSTRAINT DF_inspecciones_lugar_realizo_priorizacion DEFAULT (0),
        tipo_riesgo VARCHAR(20) NULL,
        especifique_riesgo VARCHAR(MAX) NULL,
        croquis_imagen_url VARCHAR(300) NULL,
        CONSTRAINT PK_inspecciones_lugar PRIMARY KEY (id)
    );
END;
GO

IF OBJECT_ID(N'dbo.narracion_primer_respondiente', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.narracion_primer_respondiente (
        id INT IDENTITY(1,1) NOT NULL,
        iph_id INT NOT NULL,
        narrativa VARCHAR(MAX) NOT NULL,
        continua_en_anexo_g BIT NULL CONSTRAINT DF_narracion_primer_respondiente_continua_en_anexo_g DEFAULT (0),
        CONSTRAINT PK_narracion_primer_respondiente PRIMARY KEY (id)
    );
END;
GO
