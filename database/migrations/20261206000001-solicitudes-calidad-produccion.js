module.exports = {
  async up(qi, S) {
    await qi.sequelize.transaction(async (transaction) => {
      const referencia = (model, nullable = false) => ({
        type: S.UUID,
        allowNull: nullable,
        references: { model, key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      });
      await qi.createTable(
        'solicitudes_inspeccion_produccion',
        {
          id: { type: S.UUID, primaryKey: true, allowNull: false },
          orden_produccion_id: referencia('ordenes_produccion'),
          formato_calidad_id: referencia('formatos_calidad'),
          producto_id: referencia('productos', true),
          solicitada_por: referencia('usuarios'),
          fecha_solicitud: { type: S.DATE, allowNull: false },
          inspeccion_id: { ...referencia('inspecciones', true), unique: true },
          created_at: { type: S.DATE, allowNull: false },
          updated_at: { type: S.DATE, allowNull: false },
        },
        { transaction },
      );
      await qi.addIndex('solicitudes_inspeccion_produccion', ['orden_produccion_id'], {
        transaction,
      });
      await qi.sequelize.query(
        `CREATE UNIQUE INDEX solicitudes_calidad_pendiente_unique
        ON solicitudes_inspeccion_produccion (orden_produccion_id, formato_calidad_id,
          COALESCE(producto_id, '00000000-0000-0000-0000-000000000000'::uuid))
        WHERE inspeccion_id IS NULL`,
        { transaction },
      );
    });
  },
  async down(qi) {
    await qi.dropTable('solicitudes_inspeccion_produccion');
  },
};
