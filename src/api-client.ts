import { createHash } from 'node:crypto';
import { config } from './config.js';

const FORMATO_CHAVE = /^bp_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Falha da API da intranet, com o status HTTP para o servidor decidir se renova. */
export class ErroMcp extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ErroMcp';
    this.status = status;
  }
}

export interface UsuarioMcp {
  usuarioId: number;
  nome: string;
  email: string;
  role: string;
}

export interface ApiResponse<T = unknown> {
  ok: boolean;
  status: number;
  data: T;
}

export type ApiGet = <T = unknown>(
  caminho: string,
  params?: Record<string, string | number | undefined>,
) => Promise<ApiResponse<T>>;

export interface ClienteMcp {
  inicializar(): Promise<UsuarioMcp>;
  apiGet: ApiGet;
}

interface CacheAcesso {
  accessToken: string;
  expiraEm: number;
}

const cache = new Map<string, CacheAcesso>();
const emVoo = new Map<string, Promise<CacheAcesso>>();

export function chaveValida(valor: string): boolean {
  return FORMATO_CHAVE.test(valor);
}

function idDaChave(chave: string): string {
  return createHash('sha256').update(chave).digest('hex');
}

async function mensagemDaApi(res: Response, fallback: string): Promise<string> {
  const corpo = await res.json().catch(() => null) as { message?: unknown } | null;
  return typeof corpo?.message === 'string' && corpo.message.trim() ? corpo.message : fallback;
}

async function renovarUmaVez(chave: string, tentativa: number): Promise<CacheAcesso> {
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}/api/mcp/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: chave }),
    });
  } catch {
    throw new ErroMcp('Intranet indisponível.', 503);
  }

  if (res.status === 409 && tentativa < 1) {
    return renovarUmaVez(chave, tentativa + 1);
  }
  if (!res.ok) {
    throw new ErroMcp(await mensagemDaApi(res, 'Chave MCP recusada.'), res.status);
  }

  const dados = await res.json() as { accessToken?: unknown; expiraEm?: unknown };
  if (typeof dados.accessToken !== 'string' || typeof dados.expiraEm !== 'string') {
    throw new ErroMcp('Resposta de renovação inválida.', 502);
  }

  const entrada: CacheAcesso = {
    accessToken: dados.accessToken,
    expiraEm: new Date(dados.expiraEm).getTime(),
  };
  cache.set(idDaChave(chave), entrada);
  return entrada;
}

async function renovar(chave: string): Promise<CacheAcesso> {
  const id = idDaChave(chave);
  const existente = emVoo.get(id);
  if (existente) return existente;

  const promessa = renovarUmaVez(chave, 0).finally(() => {
    emVoo.delete(id);
  });
  emVoo.set(id, promessa);
  return promessa;
}

async function acessoAtual(chave: string): Promise<CacheAcesso> {
  const salvo = cache.get(idDaChave(chave));
  if (salvo && Date.now() < salvo.expiraEm - 30_000) return salvo;
  return renovar(chave);
}

async function identificar(accessToken: string): Promise<UsuarioMcp> {
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}/api/mcp/validar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: accessToken }),
    });
  } catch {
    throw new ErroMcp('Intranet indisponível.', 503);
  }
  if (!res.ok) {
    throw new ErroMcp(await mensagemDaApi(res, 'Falha ao identificar o usuário.'), res.status);
  }
  const usuario = await res.json() as Partial<UsuarioMcp>;
  if (typeof usuario.role !== 'string' || typeof usuario.email !== 'string') {
    throw new ErroMcp('Identidade MCP inválida.', 502);
  }
  return usuario as UsuarioMcp;
}

export function criarCliente(chave: string): ClienteMcp {
  return {
    async inicializar() {
      const acesso = await acessoAtual(chave);
      try {
        return await identificar(acesso.accessToken);
      } catch (err) {
        // Só o access token expirado justifica outra renovação.
        // 403, 429 e 5xx sobem direto para não queimar o teto compartilhado.
        if (!(err instanceof ErroMcp) || err.status !== 401) throw err;
        cache.delete(idDaChave(chave));
        const novo = await renovar(chave);
        return identificar(novo.accessToken);
      }
    },

    async apiGet<T = unknown>(caminho: string, params?: Record<string, string | number | undefined>): Promise<ApiResponse<T>> {
      const url = new URL(`${config.apiUrl}${caminho}`);
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
        }
      }

      const pedir = async (retry: boolean): Promise<ApiResponse<T>> => {
        const acesso = await acessoAtual(chave);
        let res: Response;
        try {
          res = await fetch(url, {
            headers: {
              'X-MCP-Token': acesso.accessToken,
              Accept: 'application/json',
            },
          });
        } catch {
          return { ok: false, status: 503, data: { message: 'Intranet indisponível.' } as T };
        }

        if (res.status === 401 && retry) {
          cache.delete(idDaChave(chave));
          return pedir(false);
        }

        const data = await res.json().catch(() => ({ message: res.statusText }));
        return { ok: res.ok, status: res.status, data: data as T };
      };

      return pedir(true);
    },
  };
}
