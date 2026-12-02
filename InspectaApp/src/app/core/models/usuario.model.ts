export interface Perfil {
  id: number;
  correo: string;
  nombreCompleto: string;
  telefono: string;
  cargo: string;
  zonaAsignada: string;
  /** Últimos 4 dígitos del carné del estudiante (configurado en el backend). */
  carne: string;
}

export type PerfilEditable = Pick<Perfil, 'nombreCompleto' | 'telefono' | 'cargo' | 'zonaAsignada'>;

export interface Credenciales {
  correo: string;
  password: string;
}

export interface RespuestaLogin {
  token: string;
  usuario: Perfil;
  carne: string;
}
