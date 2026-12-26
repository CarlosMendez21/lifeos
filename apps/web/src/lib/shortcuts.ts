export interface ShortcutItem {
  /** Combinaciones tal como se muestran, por ejemplo «Ctrl + K» o «G → I». */
  keys: string[];
  label: string;
}

export interface ShortcutGroup {
  title: string;
  items: ShortcutItem[];
}

/** Todos los atajos de LifeOS. Se muestran en la ventana «Atajos de teclado» (? o F1). */
export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Búsqueda y navegación',
    items: [
      { keys: ['Ctrl + K'], label: 'Abrir el buscador global' },
      { keys: ['?', 'F1'], label: 'Ver esta lista de atajos' },
      { keys: ['G → I'], label: 'Ir a Inicio' },
      { keys: ['G → S'], label: 'Ir a Salud' },
      { keys: ['G → E'], label: 'Ir a Estudios' },
      { keys: ['G → N'], label: 'Ir a Negocios' },
      { keys: ['G → H'], label: 'Ir a Hábitos' },
      { keys: ['G → C'], label: 'Ir a Calendario' },
      { keys: ['G → V'], label: 'Ir a Notificaciones' },
      { keys: ['G → A'], label: 'Ir a Configuración' },
    ],
  },
  {
    title: 'Interfaz',
    items: [
      { keys: ['Ctrl + B'], label: 'Contraer o expandir el menú lateral' },
      { keys: ['Ctrl + Shift + D'], label: 'Cambiar la densidad (cómoda o compacta)' },
    ],
  },
  {
    title: 'Accesibilidad',
    items: [
      { keys: ['Ctrl + Shift + +'], label: 'Aumentar el tamaño del texto' },
      { keys: ['Ctrl + Shift + −'], label: 'Reducir el tamaño del texto' },
      { keys: ['Ctrl + Shift + 0'], label: 'Tamaño de texto normal' },
      { keys: ['Ctrl + Shift + H'], label: 'Activar o quitar el alto contraste' },
      { keys: ['Ctrl + Shift + M'], label: 'Reducir o restaurar las animaciones' },
    ],
  },
];

/** Navegación rápida con la tecla G seguida de una letra. */
export const GO_TO_ROUTES: Record<string, string> = {
  i: '/',
  s: '/salud',
  e: '/estudios',
  n: '/negocios',
  h: '/habitos',
  c: '/calendario',
  v: '/notificaciones',
  a: '/configuracion',
};
