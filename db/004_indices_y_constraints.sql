-- ============================================================================
-- Migración incremental 004:
--   - Índices de rendimiento para consultas de horarios, reservas y ventas
--   - Garantía de unicidad de reserva activa (Pendiente o Confirmada) por HorarioID
-- ============================================================================

CREATE INDEX IF NOT EXISTS IX_Horarios_Cancha_Inicio
    ON Horarios (CanchaID, HorarioInicio);

CREATE INDEX IF NOT EXISTS IX_Reservas_Cliente
    ON Reservas (ClienteID);

CREATE INDEX IF NOT EXISTS IX_Reservas_Horario
    ON Reservas (HorarioID);

CREATE INDEX IF NOT EXISTS IX_Ventas_Caja
    ON Ventas (CajaID);

CREATE UNIQUE INDEX IF NOT EXISTS UX_Reservas_Horario_Activa
    ON Reservas (HorarioID)
    WHERE ReservaEstado IN (1, 2);
