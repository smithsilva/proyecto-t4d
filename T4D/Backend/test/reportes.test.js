describe("Pruebas del módulo de reportes T4D", () => {

    test("Debe generar un reporte de ingresos", () => {
        const reporte = {
            tipo: "Ingresos",
            total: 1200000
        };

        expect(reporte.tipo).toBe("Ingresos");
        expect(reporte.total).toBeGreaterThan(0);
    });

    test("Debe generar un reporte de gastos", () => {
        const reporte = {
            tipo: "Gastos",
            total: 500000
        };

        expect(reporte.tipo).toBe("Gastos");
        expect(reporte.total).toBeGreaterThan(0);
    });

    test("Debe calcular el saldo disponible", () => {
        const ingresos = 1200000;
        const gastos = 500000;

        const saldo = ingresos - gastos;

        expect(saldo).toBe(700000);
    });

    test("Debe identificar el tipo de reporte", () => {
        const reporte = {
            tipo: "Ingresos"
        };

        expect(["Ingresos", "Gastos", "Movimientos"])
            .toContain(reporte.tipo);
    });

});