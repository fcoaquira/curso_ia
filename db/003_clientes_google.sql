-- ============================================================================
-- Migración incremental 003:
--   - Preparar Clientes para registro y login móvil con Google y/o credenciales
-- ============================================================================

ALTER TABLE Clientes
    ALTER COLUMN ClienteMail TYPE varchar(100);

ALTER TABLE Clientes
    ADD COLUMN IF NOT EXISTS GoogleSub varchar(100) NULL,
    ADD COLUMN IF NOT EXISTS FechaAlta FechaAlta,
    ADD COLUMN IF NOT EXISTS FechaModificacion FechaModificacion;

CREATE UNIQUE INDEX IF NOT EXISTS UX_Clientes_GoogleSub
    ON Clientes (GoogleSub)
    WHERE GoogleSub IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS UX_Clientes_ClienteMail
    ON Clientes (LOWER(ClienteMail))
    WHERE ClienteMail IS NOT NULL;
