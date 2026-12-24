// Las rutas de config.ts empiezan con "/". Esto las adapta para que la app
// también funcione dentro de una subcarpeta del hosting.
export const ruta = (r: string) => import.meta.env.BASE_URL + r.replace(/^\//, '');
