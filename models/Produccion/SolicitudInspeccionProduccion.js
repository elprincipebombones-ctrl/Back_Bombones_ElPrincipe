const { DataTypes: T } = require('sequelize');
const sequelize = require('../../database/database');

module.exports = sequelize.define(
  'SolicitudInspeccionProduccion',
  {
    id: { type: T.UUID, defaultValue: T.UUIDV4, primaryKey: true },
    ordenProduccionId: { type: T.UUID, allowNull: false, field: 'orden_produccion_id' },
    formatoCalidadId: { type: T.UUID, allowNull: false, field: 'formato_calidad_id' },
    productoId: { type: T.UUID, field: 'producto_id' },
    solicitadaPor: { type: T.UUID, allowNull: false, field: 'solicitada_por' },
    fechaSolicitud: {
      type: T.DATE,
      allowNull: false,
      defaultValue: T.NOW,
      field: 'fecha_solicitud',
    },
    inspeccionId: { type: T.UUID, field: 'inspeccion_id' },
  },
  { tableName: 'solicitudes_inspeccion_produccion', timestamps: true, underscored: true },
);
