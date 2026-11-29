'use strict';

module.exports = {
  async up(q) {
    await q.sequelize.transaction(async (transaction) => {
      await q.sequelize.query(
        `
        ALTER TABLE productos DROP CONSTRAINT IF EXISTS productos_tipo_producto_check;
        ALTER TABLE productos ADD CONSTRAINT productos_tipo_producto_check CHECK(tipo_producto IN ('MP','INSUMO','EMPAQUE','PT','SE'));
        ALTER TABLE ordenes_produccion ADD COLUMN IF NOT EXISTS tipo_orden varchar(2) NOT NULL DEFAULT 'OP';
        ALTER TABLE ordenes_produccion ADD CONSTRAINT ordenes_tipo_check CHECK(tipo_orden IN ('OP','OS'));
        CREATE SEQUENCE ordenes_semielaborados_numero_seq;
        CREATE SEQUENCE movimientos_es_numero_seq;
        ALTER TABLE movimientos_inventario DROP CONSTRAINT IF EXISTS movimientos_inventario_tipo_documento_check;
        ALTER TABLE movimientos_inventario ADD CONSTRAINT movimientos_inventario_tipo_documento_check CHECK(tipo_documento IN ('EN','ES','SA','AJ','TR','AJN','AJS','TRN','TRS'));
        ALTER TABLE bodegas ADD COLUMN IF NOT EXISTS es_bodega_se_default boolean NOT NULL DEFAULT false;
        UPDATE bodegas SET es_bodega_se_default=true WHERE codigo='MP' AND estado=true AND es_bodega_pt_default=false
          AND NOT EXISTS(SELECT 1 FROM bodegas WHERE es_bodega_se_default=true);
        ALTER TABLE bodegas ADD CONSTRAINT bodegas_destino_se_check CHECK(NOT es_bodega_se_default OR (estado AND NOT es_bodega_pt_default AND codigo<>'PEP'));
        CREATE UNIQUE INDEX bodegas_se_default_unique ON bodegas(es_bodega_se_default) WHERE es_bodega_se_default=true;
        DROP INDEX IF EXISTS movimientos_otro_origen_unique;
        DROP INDEX IF EXISTS movimientos_ot_salida_bodega_unique;
        CREATE UNIQUE INDEX movimientos_otro_origen_unique ON movimientos_inventario(origen,origen_id,tipo_documento)
          WHERE origen<>'RECEPCION' AND NOT(origen IN ('OT','OS') AND tipo_documento='SA');
        CREATE UNIQUE INDEX movimientos_ot_salida_bodega_unique ON movimientos_inventario(origen_id,tipo_documento,bodega_id)
          WHERE origen IN ('OT','OS') AND tipo_documento='SA';
        CREATE FUNCTION validar_producto_orden() RETURNS trigger LANGUAGE plpgsql AS $$
        DECLARE esperado text; actual text;
        BEGIN
          SELECT CASE WHEN tipo_orden='OS' THEN 'SE' ELSE 'PT' END INTO esperado FROM ordenes_produccion WHERE id=NEW.orden_produccion_id;
          SELECT tipo_producto INTO actual FROM productos WHERE id=NEW.producto_terminado_id;
          IF actual IS DISTINCT FROM esperado THEN RAISE EXCEPTION 'La orden solo admite productos de tipo %; no se permite mezclar PT y SE', esperado; END IF;
          RETURN NEW;
        END $$;
        CREATE TRIGGER orden_producto_homogeneo BEFORE INSERT OR UPDATE ON ordenes_produccion_detalle FOR EACH ROW EXECUTE FUNCTION validar_producto_orden();
        CREATE FUNCTION proteger_tipo_orden() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF NEW.tipo_orden IS DISTINCT FROM OLD.tipo_orden THEN RAISE EXCEPTION 'El tipo OP/OS de una orden no se puede cambiar'; END IF;
          RETURN NEW;
        END $$;
        CREATE TRIGGER orden_tipo_inmutable BEFORE UPDATE ON ordenes_produccion FOR EACH ROW EXECUTE FUNCTION proteger_tipo_orden();
        CREATE FUNCTION proteger_tipo_producto_fabricado() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF NEW.tipo_producto IS DISTINCT FROM OLD.tipo_producto AND EXISTS(SELECT 1 FROM ordenes_produccion_detalle WHERE producto_terminado_id=OLD.id)
            THEN RAISE EXCEPTION 'No se puede cambiar el tipo de un producto asociado a órdenes'; END IF;
          RETURN NEW;
        END $$;
        CREATE TRIGGER producto_fabricado_tipo_inmutable BEFORE UPDATE ON productos FOR EACH ROW EXECUTE FUNCTION proteger_tipo_producto_fabricado();
      `,
        { transaction },
      );
    });
  },
  async down(q) {
    await q.sequelize.transaction(async (transaction) => {
      const [[r]] = await q.sequelize.query(
        `SELECT EXISTS(SELECT 1 FROM productos WHERE tipo_producto='SE') OR EXISTS(SELECT 1 FROM ordenes_produccion WHERE tipo_orden='OS') OR EXISTS(SELECT 1 FROM movimientos_inventario WHERE tipo_documento='ES') AS usado`,
        { transaction },
      );
      if (r.usado)
        throw new Error('No se puede revertir: existen semielaborados, OS o documentos ES.');
      await q.sequelize.query(
        `
        DROP TRIGGER producto_fabricado_tipo_inmutable ON productos; DROP FUNCTION proteger_tipo_producto_fabricado();
        DROP TRIGGER orden_tipo_inmutable ON ordenes_produccion; DROP FUNCTION proteger_tipo_orden();
        DROP TRIGGER orden_producto_homogeneo ON ordenes_produccion_detalle; DROP FUNCTION validar_producto_orden();
        ALTER TABLE ordenes_produccion DROP COLUMN tipo_orden;
        ALTER TABLE bodegas DROP COLUMN es_bodega_se_default;
        DROP SEQUENCE ordenes_semielaborados_numero_seq; DROP SEQUENCE movimientos_es_numero_seq;
        ALTER TABLE productos DROP CONSTRAINT productos_tipo_producto_check;
        ALTER TABLE productos ADD CONSTRAINT productos_tipo_producto_check CHECK(tipo_producto IN ('MP','INSUMO','EMPAQUE','PT'));
        ALTER TABLE movimientos_inventario DROP CONSTRAINT movimientos_inventario_tipo_documento_check;
        ALTER TABLE movimientos_inventario ADD CONSTRAINT movimientos_inventario_tipo_documento_check CHECK(tipo_documento IN ('EN','SA','AJ','TR','AJN','AJS','TRN','TRS'));
        DROP INDEX movimientos_otro_origen_unique; DROP INDEX movimientos_ot_salida_bodega_unique;
        CREATE UNIQUE INDEX movimientos_otro_origen_unique ON movimientos_inventario(origen,origen_id,tipo_documento) WHERE origen<>'RECEPCION' AND NOT(origen='OT' AND tipo_documento='SA');
        CREATE UNIQUE INDEX movimientos_ot_salida_bodega_unique ON movimientos_inventario(origen_id,tipo_documento,bodega_id) WHERE origen='OT' AND tipo_documento='SA';
      `,
        { transaction },
      );
    });
  },
};
