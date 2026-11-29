'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `
        DROP INDEX IF EXISTS movimientos_otro_origen_unique;
        CREATE UNIQUE INDEX movimientos_otro_origen_unique
          ON movimientos_inventario(origen, origen_id, tipo_documento)
          WHERE origen <> 'RECEPCION' AND NOT (origen = 'OT' AND tipo_documento = 'SA');
        CREATE UNIQUE INDEX movimientos_ot_salida_bodega_unique
          ON movimientos_inventario(origen_id, tipo_documento, bodega_id)
          WHERE origen = 'OT' AND tipo_documento = 'SA';
      `,
        { transaction },
      );
    });
  },
  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const [[fila]] = await queryInterface.sequelize.query(
        `SELECT COUNT(*) AS total FROM (
        SELECT origen_id FROM movimientos_inventario WHERE origen='OT' AND tipo_documento='SA'
        GROUP BY origen_id HAVING COUNT(*) > 1) salidas`,
        { transaction },
      );
      if (Number(fila.total))
        throw new Error('No se puede revertir: hay órdenes con salidas de varias bodegas.');
      await queryInterface.sequelize.query(
        `
        DROP INDEX movimientos_ot_salida_bodega_unique;
        DROP INDEX movimientos_otro_origen_unique;
        CREATE UNIQUE INDEX movimientos_otro_origen_unique ON movimientos_inventario(origen, origen_id, tipo_documento)
          WHERE origen <> 'RECEPCION';
      `,
        { transaction },
      );
    });
  },
};
