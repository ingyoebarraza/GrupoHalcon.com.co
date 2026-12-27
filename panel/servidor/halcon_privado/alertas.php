<?php
// Cálculo de alertas: lo usan el panel y el aviso por correo.
declare(strict_types=1);

/** Primera fecha AAAA-MM-DD válida dentro del texto, o null ("Póliza 88 · 2027-03-15"). */
function extraer_fecha(?string $texto): ?string
{
    if ($texto === null || !preg_match('/\b(\d{4})-(\d{2})-(\d{2})\b/', $texto, $m) || !checkdate((int) $m[2], (int) $m[3], (int) $m[1])) {
        return null;
    }
    return $m[0];
}

function dias_hasta(string $fecha): int
{
    return (int) (new DateTime('today'))->diff(new DateTime($fecha))->format('%r%a');
}

/** Alerta por fecha, o null si está vigente o no tiene fecha. */
function alerta_fecha(string $id, string $seccion, string $categoria, string $referencia, string $titulo, ?string $texto): ?array
{
    $fecha = extraer_fecha($texto);
    if ($fecha === null) {
        return null;
    }
    $dias = dias_hasta($fecha);
    if ($dias > (int) config('dias_aviso')) {
        return null;
    }
    if ($dias < 0) {
        $detalle = 'Venció hace ' . -$dias . ($dias === -1 ? ' día' : ' días');
    } elseif ($dias === 0) {
        $detalle = 'Vence hoy';
    } else {
        $detalle = "Vence en $dias" . ($dias === 1 ? ' día' : ' días');
    }
    return ['id' => $id, 'sheet' => $seccion, 'severity' => $dias <= 0 ? 'vencido' : 'proximo', 'category' => $categoria,
        'entityRef' => $referencia, 'title' => $titulo, 'detail' => $detalle, 'date' => $fecha, 'daysRemaining' => $dias];
}

function alerta_critica(string $id, string $seccion, string $categoria, string $referencia, string $titulo, string $detalle): array
{
    return ['id' => $id, 'sheet' => $seccion, 'severity' => 'critico', 'category' => $categoria,
        'entityRef' => $referencia, 'title' => $titulo, 'detail' => $detalle];
}

/** Conserva la primera fila de cada grupo: con las filas de la más nueva a la más vieja, lo renovado deja de alertar. */
function mas_recientes(array $filas, callable $grupo, ?callable $filtro = null): array
{
    $vistas = [];
    foreach ($filas as $fila) {
        if ($filtro !== null && !$filtro($fila)) {
            continue;
        }
        $clave = mb_strtolower(trim($grupo($fila)));
        if (!isset($vistas[$clave])) {
            $vistas[$clave] = $fila;
        }
    }
    return array_values($vistas);
}

function alertas(string $rol): array
{
    $lista = [];
    if (puede_hoja($rol, 'equipment') && $rol !== 'operador') {
        foreach (consultar('SELECT * FROM flota') as $e) {
            $titulo = trim($e['id_equipo'] . ' · ' . $e['tipo_maquinaria'] . ' ' . $e['placa_runt']);
            $lista[] = alerta_fecha('soat-' . $e['id'], 'flota', 'SOAT', $e['id_equipo'], $titulo, $e['vigencia_soat']);
            $lista[] = alerta_fecha('tecno-' . $e['id'], 'flota', 'Tecnomecánica', $e['id_equipo'], $titulo, $e['vigencia_tecnomecanica']);
            $lista[] = alerta_fecha('poliza-' . $e['id'], 'flota', 'Póliza', $e['id_equipo'], $titulo, $e['poliza_todo_riesgo']);
        }
    }
    if (puede_hoja($rol, 'maintenance')) {
        $filas = consultar('SELECT * FROM mantenimientos ORDER BY fecha_intervencion DESC, fila DESC')->fetchAll();
        $equipo = function ($m) {
            return explode(' / ', $m['id_equipo_placa'])[0];
        };
        foreach (mas_recientes($filas, $equipo, function ($m) {
            return extraer_fecha($m['proximo_mantenimiento']) !== null
                || ($m['tipo_actividad'] === 'Preventivo' && trim($m['proximo_mantenimiento']) !== '');
        }) as $m) {
            $lista[] = alerta_fecha('mnt-' . $m['id'], 'mantenimiento', 'Mantenimiento', $m['id_registro'], $m['id_equipo_placa'], $m['proximo_mantenimiento']);
        }
        foreach (mas_recientes($filas, $equipo, function ($m) {
            return extraer_fecha($m['proxima_calibracion_gps']) !== null;
        }) as $m) {
            $lista[] = alerta_fecha('gps-' . $m['id'], 'mantenimiento', 'Calibración GPS', $m['id_registro'], $m['id_equipo_placa'], $m['proxima_calibracion_gps']);
        }
        foreach (mas_recientes($filas, $equipo, function ($m) {
            return !in_array($m['estado_senal_gps'], ['', 'No Aplica'], true);
        }) as $m) {
            if ($m['estado_senal_gps'] === 'Sin Señal') {
                $lista[] = alerta_critica('gps-sig-' . $m['id'], 'mantenimiento', 'Señal GPS', $m['id_registro'], $m['id_equipo_placa'], 'Sin transmisión GPS');
            }
        }
    }
    if (puede_hoja($rol, 'trainings')) {
        $filas = consultar("SELECT * FROM capacitaciones WHERE asistencia <> 'Programado' ORDER BY fecha_ejecucion DESC, fila DESC")->fetchAll();
        foreach (mas_recientes($filas, function ($c) {
            return ($c['documento'] ?: $c['nombre_participante']) . '|' . $c['tema_curso'];
        }) as $c) {
            $lista[] = alerta_fecha('cap-' . $c['id'], 'capacitaciones', 'Capacitación', $c['id_capacitacion'],
                $c['nombre_participante'] . ' · ' . $c['tema_curso'], $c['fecha_vencimiento']);
        }
    }
    if (puede_hoja($rol, 'preoperationals') && $rol !== 'operador') {
        $filas = consultar('SELECT * FROM preoperacionales ORDER BY fecha_inspeccion DESC, hora_inspeccion DESC, fila DESC')->fetchAll();
        foreach (mas_recientes($filas, function ($p) {
            return $p['id_equipo_codigo'];
        }) as $p) {
            if ($p['estado_final_equipo'] === 'No Apto - Bloqueado' || $p['hallazgos_criticos'] === 'Sí - Crítico') {
                $lista[] = alerta_critica('pre-' . $p['id'], 'preoperacionales', 'Preoperacional', $p['id_equipo_codigo'],
                    $p['id_equipo_codigo'] . ' · Hallazgo crítico', $p['fecha_inspeccion'] . ' · ' . ($p['descripcion_anomalias'] ?: $p['estado_final_equipo']));
            }
        }
    }
    foreach (modulos() as $clave => $modulo) {
        if (!puede_leer($rol, $clave)) {
            continue;
        }
        $vencen = array_filter(campos_visibles($rol, $clave), function ($campo) {
            return isset($campo['alerta']);
        });
        if ($vencen) {
            foreach (consultar("SELECT * FROM `$clave`") as $fila) {
                foreach ($modulo['omitir_alerta'] as $campo => $valores) {
                    if (in_array($fila[$campo], $valores, true)) {
                        continue 2;
                    }
                }
                foreach ($vencen as $campo => $def) {
                    $categoria = $clave === 'vencimientos' ? $fila['tipo'] : $def['alerta'];
                    $titulo = trim($fila[$modulo['titulo']] . ' · ' . ($fila['equipo'] ?? $fila['cargo'] ?? $fila['numero'] ?? ''), ' ·');
                    $lista[] = alerta_fecha("$clave-$campo-" . $fila['id'], 'm:' . $clave, $categoria, (string) $fila[$modulo['titulo']], $titulo, $fila[$campo]);
                }
            }
        }
    }
    if (puede_leer($rol, 'productos')) {
        foreach (consultar("SELECT * FROM productos WHERE estado = 'Activo' AND existencia_minima > 0 AND COALESCE(existencia, 0) <= existencia_minima") as $p) {
            $lista[] = alerta_critica('productos-' . $p['id'], 'm:productos', 'Existencias', $p['codigo'], $p['nombre'],
                'Quedan ' . (float) $p['existencia'] . ' ' . $p['unidad'] . ' (mínimo ' . (float) $p['existencia_minima'] . ')');
        }
    }
    $lista = array_values(array_filter($lista));
    $orden = ['critico' => 0, 'vencido' => 1, 'proximo' => 2];
    usort($lista, function ($a, $b) use ($orden) {
        return [$orden[$a['severity']], $a['daysRemaining'] ?? 0, $a['title']] <=> [$orden[$b['severity']], $b['daysRemaining'] ?? 0, $b['title']];
    });
    return $lista;
}
