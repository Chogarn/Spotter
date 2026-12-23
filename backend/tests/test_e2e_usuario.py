"""El usuario descartable de los tests de pantallas nunca puede tocar producción ni cuentas reales."""

import pytest

from app.scripts import e2e_usuario


@pytest.mark.parametrize("variable, valor", [("APP_ENV", "production"), ("VERCEL", "1")])
def test_se_niega_a_correr_en_produccion(monkeypatch, variable, valor):
    monkeypatch.setenv(variable, valor)

    assert e2e_usuario.main(["crear"]) == 1
    assert e2e_usuario.main(["borrar", "alguien@e2e.spotter.test"]) == 1


def test_borrar_solo_acepta_correos_de_prueba():
    with pytest.raises(SystemExit, match="Solo se borran cuentas de prueba"):
        e2e_usuario.borrar(None, "persona@gmail.com")  # type: ignore[arg-type]
