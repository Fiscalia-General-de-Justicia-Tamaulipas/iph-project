-- Crea las tablas relacionales declaradas por los modelos de las secciones 3, 4 y 5.
-- No ejecutado. Las columnas opcionales siguen la nulabilidad predeterminada de SQLAlchemy.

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
        CONSTRAINT PK_conocimiento_hecho PRIMARY KEY (id),
        CONSTRAINT FK_conocimiento_hecho_iph
            FOREIGN KEY (iph_id) REFERENCES dbo.iph (ID_IPH)
    );
END;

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
        referencias TEXT NULL,
        realizo_inspeccion BIT NULL,
        encontro_objeto BIT NULL,
        preservo_lugar BIT NULL,
        realizo_priorizacion BIT NULL,
        tipo_riesgo VARCHAR(20) NULL,
        especifique_riesgo TEXT NULL,
        croquis_imagen_url VARCHAR(300) NULL,
        CONSTRAINT PK_inspecciones_lugar PRIMARY KEY (id),
        CONSTRAINT FK_inspecciones_lugar_iph
            FOREIGN KEY (iph_id) REFERENCES dbo.iph (ID_IPH)
    );
END;

IF OBJECT_ID(N'dbo.narracion_primer_respondiente', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.narracion_primer_respondiente (
        id INT IDENTITY(1,1) NOT NULL,
        iph_id INT NOT NULL,
        narrativa TEXT NOT NULL,
        continua_en_anexo_g BIT NULL,
        CONSTRAINT PK_narracion_primer_respondiente PRIMARY KEY (id),
        CONSTRAINT FK_narracion_primer_respondiente_iph
            FOREIGN KEY (iph_id) REFERENCES dbo.iph (ID_IPH)
    );
END;
