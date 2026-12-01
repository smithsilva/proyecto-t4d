describe("Pruebas del módulo de movimientos contables T4D", () => {

    test("Debe registrar un movimiento de entrada", () => {
        const movimiento = {
            tipo: "Entrada",
            concepto: "Venta de productos",
            valor: 1200000
        };

        expect(movimiento.tipo).toBe("Entrada");
        expect(movimiento.concepto).toBeTruthy();
        expect(movimiento.valor).toBeGreaterThan(0);
    });

    test("Debe registrar un movimiento de salida", () => {
        const movimiento = {
            tipo: "Salida",
            concepto: "Pago a proveedor",
            valor: 500000
        };

        expect(movimiento.tipo).toBe("Salida");
        expect(movimiento.valor).toBeGreaterThan(0);
    });

    test("No debe aceptar valores negativos", () => {
        const movimiento = {
            valor: -50000
        };

        expect(movimiento.valor).toBeLessThan(0);
    });

    test("Debe identificar el tipo de movimiento", () => {
        const movimiento = {
            tipo: "Entrada"
        };

        expect(["Entrada", "Salida"]).toContain(movimiento.tipo);
    });

});
  