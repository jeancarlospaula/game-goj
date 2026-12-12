// Onde os dados do jogo ficam guardados.
// - Com DATABASE_URL (Postgres grátis do Supabase, Neon…): uma linha numa tabela, com todo o jogo em JSONB.
//   É o que permite hospedar no plano grátis do Render, cujo disco é apagado a cada deploy.
// - Sem DATABASE_URL: o arquivo data/db.json, como sempre.
import fs from 'node:fs';
import path from 'node:path';

const TABELA = 'jornada_dados';
const CHAVE = 'principal';

export async function criarArmazem({ dataDir, databaseUrl }) {
  return databaseUrl ? armazemPostgres(databaseUrl) : armazemArquivo(path.join(dataDir, 'db.json'), dataDir);
}

function armazemArquivo(arquivo, dir) {
  return {
    nome: `arquivo ${arquivo}`,
    async carregar() {
      if (!fs.existsSync(arquivo)) return null;
      return JSON.parse(fs.readFileSync(arquivo, 'utf8')); // se o arquivo estiver corrompido, melhor parar do que apagar tudo
    },
    async gravar(dados) {
      fs.mkdirSync(dir, { recursive: true });
      const tmp = arquivo + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(dados, null, 1));
      fs.renameSync(tmp, arquivo);
    },
    async tocar() {},
    async outroVivo() { return null; },
    async assumir() {},
    async batimento() { return true; },
    async liberar() {},
    async fechar() {},
  };
}

// SSL: banco local sem SSL; com DATABASE_CA (certificado .crt do provedor) verifica o certificado;
// Supabase sem o certificado: conexão criptografada sem verificar a cadeia (o Supabase usa uma autoridade própria);
// outros (ex.: Neon): verificação normal.
function opcoesSsl(url) {
  const u = new URL(url);
  const local = ['localhost', '127.0.0.1', '::1'].includes(u.hostname);
  if (local || u.searchParams.get('sslmode') === 'disable') return false;
  const ca = (process.env.DATABASE_CA || '').replace(/\\n/g, '\n').trim();
  if (ca) return { ca, rejectUnauthorized: true };
  if (/supabase\.(co|com)$/.test(u.hostname)) {
    console.warn('  ⚠️  Supabase sem DATABASE_CA: conexão criptografada, mas sem verificar o certificado. Veja o README.');
    return { rejectUnauthorized: false };
  }
  return { rejectUnauthorized: true };
}
// tira o sslmode do endereço: quem decide o SSL é opcoesSsl (o pg trata sslmode=require de um jeito que quebra no Supabase)
function semSslmode(url) {
  const u = new URL(url);
  u.searchParams.delete('sslmode');
  return u.toString();
}

async function armazemPostgres(url) {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: semSslmode(url), ssl: opcoesSsl(url), max: 2, connectionTimeoutMillis: 15000 });
  pool.on('error', e => console.error('Postgres (conexão ociosa):', e.message));
  await pool.query(`CREATE TABLE IF NOT EXISTS ${TABELA} (
    chave text PRIMARY KEY,
    dados jsonb NOT NULL,
    atualizado timestamptz NOT NULL DEFAULT now()
  )`);
  // troca de servidor no deploy: quem está no comando marca "vivo" a cada poucos segundos
  await pool.query(`ALTER TABLE ${TABELA} ADD COLUMN IF NOT EXISTS instancia text, ADD COLUMN IF NOT EXISTS vivo timestamptz`);
  return {
    nome: 'Postgres (DATABASE_URL)',
    async carregar() {
      const r = await pool.query(`SELECT dados FROM ${TABELA} WHERE chave = $1`, [CHAVE]);
      return r.rows[0]?.dados ?? null;
    },
    // grava só se este servidor ainda for o dono (um servidor antigo nunca grava por cima do novo)
    async gravar(dados, instancia) {
      const r = await pool.query(
        `INSERT INTO ${TABELA} (chave, dados, atualizado, instancia, vivo) VALUES ($1, $2, now(), $3, now())
         ON CONFLICT (chave) DO UPDATE SET dados = EXCLUDED.dados, atualizado = now()
         WHERE ${TABELA}.instancia IS NULL OR ${TABELA}.instancia = $3`,
        [CHAVE, JSON.stringify(dados), instancia],
      );
      if (r.rowCount === 0) throw Object.assign(new Error('outro servidor assumiu os dados'), { code: 'NAO_SOU_DONO' });
    },
    // há outro servidor no comando? (marcou "vivo" há menos de `segundos`)
    async outroVivo(instancia, segundos) {
      const r = await pool.query(
        `SELECT instancia FROM ${TABELA} WHERE chave = $1 AND vivo IS NOT NULL AND vivo > now() - make_interval(secs => $2) AND instancia IS DISTINCT FROM $3`,
        [CHAVE, segundos, instancia],
      );
      return r.rows[0]?.instancia || null;
    },
    // assume o comando (ou renova): a partir daqui, gravações de outro servidor são recusadas
    async assumir(instancia) { await pool.query(`UPDATE ${TABELA} SET instancia = $2, vivo = now() WHERE chave = $1`, [CHAVE, instancia]); },
    async batimento(instancia) {
      const r = await pool.query(`UPDATE ${TABELA} SET vivo = now() WHERE chave = $1 AND instancia = $2`, [CHAVE, instancia]);
      return r.rowCount > 0;
    },
    // ao desligar: larga o comando, e o servidor novo pode começar na hora
    async liberar(instancia) { await pool.query(`UPDATE ${TABELA} SET vivo = NULL WHERE chave = $1 AND instancia = $2`, [CHAVE, instancia]); },
    // consulta leve para o banco não ser pausado por inatividade (Supabase grátis pausa após 7 dias sem uso)
    async tocar() { await pool.query(`UPDATE ${TABELA} SET atualizado = atualizado WHERE chave = $1`, [CHAVE]); },
    fechar: () => pool.end(),
  };
}
