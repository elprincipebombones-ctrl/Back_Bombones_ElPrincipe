const { DataTypes } = require('sequelize');
const sequelize = require('../../database/database');

const OrdenProduccion = sequelize.define(
  'OrdenProduccion',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    numero: { type: DataTypes.STRING(20), allowNull: false, unique: true },
    tipoOrden: {
      type: DataTypes.STRING(2),
      allowNull: false,
      defaultValue: 'OP',
      field: 'tipo_orden',
      validate: { isIn: [['OP', 'OS']] },
    },
    fecha: { type: DataTypes.DATEONLY, allowNull: false },
    usuarioId: { type: DataTypes.UUID, allowNull: false, field: 'usuario_id' },
    estado: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'BORRADOR',
      validate: {
        isIn: [
          ['BORRADOR', 'SIMULADA', 'LISTA_PRODUCCION', 'EN_PRODUCCION', 'CANCELADA', 'FINALIZADA'],
        ],
      },
    },
    observaciones: { type: DataTypes.TEXT, allowNull: true },
    movimientoSalidaId: { type: DataTypes.UUID, allowNull: true, field: 'movimiento_salida_id' },
    movimientoPepId: { type: DataTypes.UUID, field: 'movimiento_pep_id' },
    usuarioInicioId: { type: DataTypes.UUID, field: 'usuario_inicio_id' },
    fechaInicio: { type: DataTypes.DATE, field: 'fecha_inicio' },
    fechaSalidaMp: { type: DataTypes.DATE, allowNull: true, field: 'fecha_salida_mp' },
    usuarioSalidaMpId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'usuario_salida_mp_id',
    },
    fechaCancelacion: { type: DataTypes.DATE, allowNull: true, field: 'fecha_cancelacion' },
    usuarioCancelacionId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'usuario_cancelacion_id',
    },
    motivoCancelacion: { type: DataTypes.TEXT, allowNull: true, field: 'motivo_cancelacion' },
    movimientoEntradaId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'movimiento_entrada_id',
    },
    fechaFinalizacion: { type: DataTypes.DATE, allowNull: true, field: 'fecha_finalizacion' },
    usuarioFinalizacionId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'usuario_finalizacion_id',
    },
  },
  { tableName: 'ordenes_produccion', timestamps: true, underscored: true },
);

module.exports = OrdenProduccion;
