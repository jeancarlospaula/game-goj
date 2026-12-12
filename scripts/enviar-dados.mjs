// Envia um arquivo db.json para o Postgres do jogo (ex.: levar a sua conta local para o servidor online).
// Uso:  DATABASE_URL='postgresql://…' node scripts/enviar-dados.mjs data/db.json
// ATENÇÃO: substitui tudo o que estiver no banco. Faça isso com o servidor online PARADO (Suspend no Render),
// senão ele pode gravar por cima logo depois.
import fs from 'node:fs';
import readline from 'node:readline/promises';
import { criarArmazem } from '../armazem.js';

const arquivo = process.argv[2];
const url = (process.env.DATABASE_URL || '').trim();
if (!arquivo || !url) { console.error('Uso: DATABASE_URL=… node scripts/enviar-dados.mjs caminho/do/db.json'); process.exit(1); }
const dados = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
const armazem = await criarArmazem({ databaseUrl: url });
const atual = await armazem.carregar();
const resumo = d => `${Object.keys(d?.users || {}).length} pessoas, ${Object.keys(d?.buildings || {}).length} construções, ${(d?.completed || []).length} fases`;
console.log(`No arquivo: ${resumo(dados)}`);
console.log(`No banco agora: ${atual ? resumo(atual) : 'vazio'}`);
if (atual && !process.argv.includes('--sim')) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const r = await rl.question('O banco já tem dados e eles serão SUBSTITUÍDOS. Digite "substituir" para continuar: ');
  rl.close();
  if (r.trim() !== 'substituir') { console.log('Cancelado.'); await armazem.fechar(); process.exit(0); }
}
await armazem.gravar(dados);
await armazem.fechar();
console.log('✅ Dados enviados. Pode ligar o servidor (Resume no Render).');
