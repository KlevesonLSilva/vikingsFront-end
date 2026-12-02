export type Perfil = 'ROLE_ADMIN' | 'ROLE_GERENTE' | 'ROLE_CAIXA' | 'ROLE_GARCOM';

export const PERFIL_LABEL: Record<Perfil, string> = {
  ROLE_ADMIN: 'Administrador',
  ROLE_GERENTE: 'Gerente',
  ROLE_CAIXA: 'Caixa',
  ROLE_GARCOM: 'Garçom',
};

export interface Usuario {
  id: number;
  nome: string;
  login: string;
  perfil: Perfil;
  ativo: boolean;
}

export interface UsuarioCreateRequest {
  nome: string;
  login: string;
  senha: string;
  perfil: Perfil;
}

export interface UsuarioUpdateRequest {
  nome: string;
  perfil: Perfil;
  senha?: string | null;
  ativo?: boolean;
}

export interface LoginResponse {
  token: string;
  tipo: string;
  expiraEm: string;
  usuario: Usuario;
}

/** Formato padronizado de erro devolvido pelo backend (ApiError). */
export interface ApiError {
  timestamp: string;
  status: number;
  erro: string;
  mensagem: string;
  caminho: string;
  campos?: { campo: string; mensagem: string }[];
}
