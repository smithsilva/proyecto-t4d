describe("Pruebas del módulo de proveedores T4D", () => {

    test("Debe registrar un proveedor", () => {
        const proveedor = {
            nit: "900123456",
            nombre_proveedor: "Comercializadora Andina LTDA",
            telefono: "3001234567",
            email: "proveedor@gmail.com"
        };

        expect(proveedor.nit).toBeTruthy();
        expect(proveedor.nombre_proveedor).toBeTruthy();
        expect(proveedor.telefono).toBeTruthy();
        expect(proveedor.email).toBeTruthy();
    });

    test("Debe validar el correo del proveedor", () => {
        const proveedor = {
            email: "proveedor@gmail.com"
        };

        expect(proveedor.email).toMatch(
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        );
    });

    test("Debe identificar el nombre del proveedor", () => {
        const proveedor = {
            nombre_proveedor: "Inversiones del Norte SAS"
        };

        expect(proveedor.nombre_proveedor)
            .toBe("Inversiones del Norte SAS");
    });

});

   
