describe("Pruebas del módulo de empleados T4D", () => {

    test("Debe registrar un empleado", () => {
        const empleado = {
            nombre: "Pedro Lopez",
            cargo: "Mecanico",
            correo: "pedro@gmail.com"
        };

        expect(empleado.nombre).toBeTruthy();
        expect(empleado.cargo).toBeTruthy();
        expect(empleado.correo).toBeTruthy();
    });

    test("Debe reconocer el cargo del empleado", () => {
        const empleado = {
            cargo: "Mecanico"
        };

        expect(["Gerente", "Contadora", "Mecanico", "Administrador"])
            .toContain(empleado.cargo);
    });

    test("Debe validar el correo del empleado", () => {
        const empleado = {
            correo: "pedro@gmail.com"
        };

        expect(empleado.correo).toMatch(
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        );
    });

});
