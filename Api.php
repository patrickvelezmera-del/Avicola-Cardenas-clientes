<?php
// ============================================================================
// CRÍO POLLO - BACKEND API
// Los datos se guardan en datos.json (compartido entre cliente y administrador)
// ============================================================================

header('Content-Type: application/json; charset=utf-8');

define('DATA_FILE', __DIR__ . '/datos.json');
define('LOCK_FILE', __DIR__ . '/datos.lock');

function fail_json($message) {
    echo json_encode(['success' => false, 'message' => $message]);
    exit;
}

// Bloqueo para que dos pedidos simultáneos no se pisen entre sí
$lockHandle = @fopen(LOCK_FILE, 'c');
if (!$lockHandle) {
    fail_json('El servidor no puede escribir en la carpeta. Dale permisos de escritura a la carpeta del proyecto.');
}
flock($lockHandle, LOCK_EX);

// Datos iniciales (solo la primera vez)
$db = [
    'products' => [
        ['id' => 1, 'name' => 'Pollo Entero', 'type' => 'producto', 'price' => 3.50, 'qty' => 50],
        ['id' => 2, 'name' => 'Pechuga con Hueso', 'type' => 'pieza', 'price' => 4.20, 'qty' => 30],
        ['id' => 3, 'name' => 'Filete de Pechuga', 'type' => 'pieza', 'price' => 5.80, 'qty' => 25],
        ['id' => 4, 'name' => 'Muslo con Encuentro', 'type' => 'pieza', 'price' => 3.80, 'qty' => 40],
        ['id' => 5, 'name' => 'Alas Enteras', 'type' => 'pieza', 'price' => 4.00, 'qty' => 20],
        ['id' => 6, 'name' => 'Costilla Matriz', 'type' => 'producto', 'price' => 3.20, 'qty' => 60],
        ['id' => 7, 'name' => 'Menudencias', 'type' => 'pieza', 'price' => 1.50, 'qty' => 15]
    ],
    'orders' => [],
    'sales' => [],
    'despiece_history' => []
];

if (file_exists(DATA_FILE)) {
    $saved = json_decode((string)file_get_contents(DATA_FILE), true);
    if (is_array($saved)) {
        $db = array_merge($db, $saved);
    }
}

// Se guarda automáticamente al terminar cada petición
register_shutdown_function(function () use (&$db, $lockHandle) {
    file_put_contents(DATA_FILE, json_encode($db, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
    flock($lockHandle, LOCK_UN);
});

$action = $_REQUEST['action'] ?? '';

switch ($action) {
    case 'get_data':
        echo json_encode([
            'success' => true,
            'products' => $db['products'],
            'orders' => $db['orders'],
            'sales' => $db['sales'],
            'despiece' => $db['despiece_history']
        ]);
        exit;

    case 'add_product':
        $name = trim($_POST['name'] ?? '');
        $type = in_array($_POST['type'] ?? '', ['pieza', 'producto'], true) ? $_POST['type'] : 'pieza';
        $price = floatval($_POST['price'] ?? 0);
        $qty = floatval($_POST['qty'] ?? 0);

        if ($name !== '' && $price > 0 && $qty >= 0) {
            $newId = !empty($db['products'])
                ? max(array_column($db['products'], 'id')) + 1
                : 1;

            $db['products'][] = [
                'id' => $newId,
                'name' => $name,
                'type' => $type,
                'price' => $price,
                'qty' => $qty
            ];
            echo json_encode(['success' => true, 'message' => '¡Producto registrado con éxito!']);
        } else {
            echo json_encode(['success' => false, 'message' => 'Por favor complete todos los datos requeridos correctamente.']);
        }
        exit;

    case 'add_stock':
        $prodId = intval($_POST['product_id'] ?? 0);
        $qty = floatval($_POST['qty'] ?? 0);

        if ($prodId <= 0 || $qty <= 0) {
            echo json_encode(['success' => false, 'message' => 'Ingrese una cantidad válida mayor a 0.']);
            exit;
        }

        $found = false;
        foreach ($db['products'] as &$p) {
            if ((int)$p['id'] === $prodId) {
                $p['qty'] = round((float)$p['qty'] + $qty, 2);
                $found = true;
                echo json_encode([
                    'success' => true,
                    'message' => "Se añadieron {$qty} kg a {$p['name']} correctamente."
                ]);
                break;
            }
        }
        unset($p);

        if (!$found) {
            echo json_encode(['success' => false, 'message' => 'Producto no encontrado.']);
        }
        exit;

    case 'create_order':
        $client = trim($_POST['client'] ?? '');
        $prodId = intval($_POST['product_id'] ?? 0);
        $qty = floatval($_POST['qty'] ?? 0);

        if ($client === '' || $prodId <= 0 || $qty <= 0) {
            echo json_encode(['success' => false, 'message' => 'Datos de pedido incompletos.']);
            exit;
        }

        foreach ($db['products'] as &$p) {
            if ((int)$p['id'] === $prodId) {
                if ((float)$p['qty'] < $qty) {
                    echo json_encode([
                        'success' => false,
                        'message' => "Stock insuficiente. Solo quedan {$p['qty']} kg disponibles de {$p['name']}."
                    ]);
                    unset($p);
                    exit;
                }

                $p['qty'] = round((float)$p['qty'] - $qty, 2);
                $total = round($qty * (float)$p['price'], 2);
                $factura = 'FAC-' . (1000 + count($db['sales']) + 1);

                $db['orders'][] = [
                    'client' => $client,
                    'product' => $p['name'],
                    'qty' => $qty,
                    'status' => 'Completado'
                ];

                $db['sales'][] = [
                    'factura' => $factura,
                    'client' => $client,
                    'date' => date('d/m/Y'),
                    'product' => $p['name'],
                    'total' => $total
                ];

                echo json_encode([
                    'success' => true,
                    'message' => "Pedido completado exitosamente. Total: $" . number_format($total, 2)
                ]);
                unset($p);
                exit;
            }
        }
        unset($p);

        echo json_encode(['success' => false, 'message' => 'Producto no encontrado.']);
        exit;

    case 'process_despiece':
        $parentId = intval($_POST['parent_id'] ?? 0);
        $parentWeight = floatval($_POST['parent_weight'] ?? 0);
        $subparts = $_POST['subparts'] ?? [];

        if ($parentId <= 0 || $parentWeight <= 0) {
            echo json_encode(['success' => false, 'message' => 'Seleccione una pieza matriz e ingrese un peso mayor a 0.']);
            exit;
        }

        if (!is_array($subparts) || count($subparts) === 0) {
            echo json_encode(['success' => false, 'message' => 'Debe registrar al menos un corte derivado.']);
            exit;
        }

        $parentIndex = -1;
        foreach ($db['products'] as $idx => $p) {
            if ((int)$p['id'] === $parentId) {
                $parentIndex = $idx;
                break;
            }
        }

        if ($parentIndex === -1) {
            echo json_encode(['success' => false, 'message' => 'Pieza matriz no seleccionada o inexistente.']);
            exit;
        }

        if ((float)$db['products'][$parentIndex]['qty'] < $parentWeight) {
            echo json_encode([
                'success' => false,
                'message' => "Stock insuficiente. Solo hay {$db['products'][$parentIndex]['qty']} kg de {$db['products'][$parentIndex]['name']}."
            ]);
            exit;
        }

        $totalObtained = 0;
        $validatedSubparts = [];

        foreach ($subparts as $sub) {
            $subId = intval($sub['id'] ?? 0);
            $subQty = floatval($sub['qty'] ?? 0);

            if ($subId <= 0 || $subQty <= 0) {
                echo json_encode(['success' => false, 'message' => 'Complete todos los cortes derivados y cantidades mayores a 0.']);
                exit;
            }

            $totalObtained += $subQty;
            $validatedSubparts[] = ['id' => $subId, 'qty' => $subQty];
        }

        if ($totalObtained > $parentWeight) {
            echo json_encode([
                'success' => false,
                'message' => 'Los kilos obtenidos (' . number_format($totalObtained, 2) . ' kg) no pueden superar el peso de la pieza matriz (' . number_format($parentWeight, 2) . ' kg).'
            ]);
            exit;
        }

        // Deducir peso de la pieza matriz
        $db['products'][$parentIndex]['qty'] = round(
            (float)$db['products'][$parentIndex]['qty'] - $parentWeight,
            2
        );

        $derivedSummary = [];

        foreach ($validatedSubparts as $sub) {
            foreach ($db['products'] as &$p) {
                if ((int)$p['id'] === $sub['id']) {
                    $p['qty'] = round((float)$p['qty'] + $sub['qty'], 2);
                    $derivedSummary[] = "{$p['name']} ({$sub['qty']}kg)";
                    break;
                }
            }
            unset($p);
        }

        $merma = round(max(0, $parentWeight - $totalObtained), 2);

        $db['despiece_history'][] = [
            'date' => date('d/m/Y'),
            'parent' => $db['products'][$parentIndex]['name'],
            'processedWeight' => $parentWeight,
            'derived' => implode(', ', $derivedSummary),
            'merma' => $merma
        ];

        echo json_encode([
            'success' => true,
            'message' => 'Proceso de despiece ejecutado y stock actualizado en el servidor PHP.'
        ]);
        exit;

    default:
        echo json_encode(['success' => false, 'message' => 'Acción no válida o no especificada.']);
        exit;
}