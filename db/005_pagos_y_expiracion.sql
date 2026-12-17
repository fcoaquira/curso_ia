-- ============================================================================
-- Migración incremental 005:
--   - Estado 5 ('Pago Informado') en ReservaEstados
--   - Campos de expiración, comprobante de pago y aprobación administrativa en Reservas
--   - Actualización de UX_Reservas_Horario_Activa para incluir Pago Informado (5)
--   - Tabla ConfiguracionSistema para tiempos configurables de bloqueo y revisión
-- ============================================================================

INSERT INTO ReservaEstados (ReservaEstadoID, ReservaEstadoNombre, ReservaEstadoActivo)
VALUES (5, 'Pago Informado', true)
ON CONFLICT (ReservaEstadoID) DO NOTHING;

SELECT setval(
    pg_get_serial_sequence('reservaestados', 'reservaestadoid'),
    COALESCE((SELECT MAX(reservaestadoid) FROM reservaestados), 1)
);

ALTER TABLE Reservas
    ADD COLUMN IF NOT EXISTS ReservaExpiraEn             timestamp NULL,
    ADD COLUMN IF NOT EXISTS ReservaPagoInformadoFecha   timestamp NULL,
    ADD COLUMN IF NOT EXISTS ReservaPagoComprobanteUrl   text NULL,
    ADD COLUMN IF NOT EXISTS ReservaPagoNotas            varchar(255) NULL,
    ADD COLUMN IF NOT EXISTS ReservaAprobadaPorUsuarioID integer NULL,
    ADD COLUMN IF NOT EXISTS ReservaAprobadaFecha        timestamp NULL,
    ADD COLUMN IF NOT EXISTS ReservaMotivoRechazo        varchar(255) NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_reservas_aprobada_usuario'
    ) THEN
        ALTER TABLE Reservas
            ADD CONSTRAINT FK_Reservas_Aprobada_Usuario
            FOREIGN KEY (ReservaAprobadaPorUsuarioID) REFERENCES Usuarios (UsuarioID)
            ON DELETE SET NULL
            ON UPDATE NO ACTION;
    END IF;
END $$;

DROP INDEX IF EXISTS UX_Reservas_Horario_Activa;
CREATE UNIQUE INDEX UX_Reservas_Horario_Activa
    ON Reservas (HorarioID)
    WHERE ReservaEstado IN (1, 2, 5);

CREATE INDEX IF NOT EXISTS IX_Reservas_Pendientes_Expiracion
    ON Reservas (ReservaExpiraEn)
    WHERE ReservaEstado = 1 AND ReservaExpiraEn IS NOT NULL;

CREATE TABLE IF NOT EXISTS ConfiguracionSistema
(
    ConfigClave       varchar(60)  NOT NULL,
    ConfigValor       varchar(255) NOT NULL,
    ConfigDescripcion varchar(255) NULL,
    FechaModificacion timestamp    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT PK_ConfiguracionSistema PRIMARY KEY (ConfigClave)
);

INSERT INTO ConfiguracionSistema (ConfigClave, ConfigValor, ConfigDescripcion)
VALUES
    ('RESERVA_MINUTOS_EXPIRACION', '15', 'Minutos que tiene el cliente para informar el pago antes de liberar el horario'),
    ('RESERVA_INTERVALO_REVISION_MINUTOS', '5', 'Intervalo en minutos para revisar y liberar reservas pendientes vencidas')
ON CONFLICT (ConfigClave) DO NOTHING;
