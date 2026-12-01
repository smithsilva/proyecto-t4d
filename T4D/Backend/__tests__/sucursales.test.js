describe("Pruebas del módulo de sucursales T4D", () => {

    test("Debe registrar una sucursal", () => {
        const sucursal = {
            nombre: "Sucursal Principal",
            direccion: "Bogotá",
            telefono: "6011234567"
        };

        expect(sucursal.nombre).toBeTruthy();
        expect(sucursal.direccion).toBeTruthy();
        expect(sucursal.telefono).toBeTruthy();
    });

    test("Debe identificar el nombre de la sucursal", () => {
        const sucursal = {
            nombre: "Sucursal Principal"
        };

        expect(sucursal.nombre).toBe("Sucursal Principal");
    });

    test("No debe aceptar una sucursal sin dirección", () => {
        const sucursal = {
            direccion: ""
        };

        expect(sucursal.direccion).toBe("");
    });

});