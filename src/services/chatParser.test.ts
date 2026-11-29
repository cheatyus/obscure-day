import assert from 'node:assert/strict';
import test from 'node:test';
import { parseChatInput } from './chatParser.ts';

const FIXED_NOW = new Date('2026-11-28T12:00:00-03:00');

test('parses informal purchase with typo merchant "comprei camiseta shoppe 200 reais"', () => {
  const res = parseChatInput('comprei camiseta shoppe 200 reais', null, FIXED_NOW);
  assert.equal(res.kind, 'transaction');
  assert.equal(res.draft.type, 'expense');
  assert.equal(res.draft.title, 'Camiseta');
  assert.equal(res.draft.merchant, 'Shopee');
  assert.equal(res.draft.amount, 200);
  assert.equal(res.draft.categoryId, 'vestuario');
  assert.equal(res.draft.productUrl, undefined);
});

test('extracts optional product URL without letting URL numbers corrupt price', () => {
  const res = parseChatInput(
    'comprei camiseta shoppe 200 reais https://shopee.com.br/camiseta-123456-i.999.888',
    null,
    FIXED_NOW,
  );
  assert.equal(res.kind, 'transaction');
  assert.equal(res.draft.amount, 200);
  assert.equal(res.draft.merchant, 'Shopee');
  assert.equal(res.draft.productUrl, 'https://shopee.com.br/camiseta-123456-i.999.888');
});

test('parses messy Brazilian slang, decimals, and typos like "gastei 35,50 no ifod hj"', () => {
  const res = parseChatInput('gastei 35,50 no ifod hj', null, FIXED_NOW);
  assert.equal(res.kind, 'transaction');
  assert.equal(res.draft.type, 'expense');
  assert.equal(res.draft.merchant, 'iFood');
  assert.equal(res.draft.amount, 35.5);
  assert.equal(res.draft.categoryId, 'alimentacao');
  assert.equal(res.draft.dateISO, '2026-11-28');
});

test('parses income with shorthand "k" and typo "recebi meu sallario 6k"', () => {
  const res = parseChatInput('recebi meu sallario 6k', null, FIXED_NOW);
  assert.equal(res.kind, 'transaction');
  assert.equal(res.draft.type, 'income');
  assert.equal(res.draft.amount, 6000);
  assert.equal(res.draft.categoryId, 'salario');
});

test('parses written Portuguese numbers and yesterday typo "duzentos reais no mercado onten"', () => {
  const res = parseChatInput('duzentos e cinquenta reais no mercado onten', null, FIXED_NOW);
  assert.equal(res.kind, 'transaction');
  assert.equal(res.draft.amount, 250);
  assert.equal(res.draft.categoryId, 'alimentacao');
  assert.equal(res.draft.dateISO, '2026-11-27');
});

test('parses installments like "parcelei celular amazom 1800 em 6x"', () => {
  const res = parseChatInput('parcelei celular amazom 1800 em 6x', null, FIXED_NOW);
  assert.equal(res.kind, 'transaction');
  assert.equal(res.draft.amount, 1800);
  assert.equal(res.draft.merchant, 'Amazon');
  assert.equal(res.draft.categoryId, 'tecnologia');
  assert.equal(res.draft.paymentMethod, 'Cartão de Crédito');
  assert.deepEqual(res.draft.installments, { current: 1, total: 6, perInstallment: 300 });
});

test('asks for missing amount and completes on follow-up reply', () => {
  const step1 = parseChatInput('comprei camiseta shoppe', null, FIXED_NOW);
  assert.equal(step1.kind, 'needs_amount');
  const step2 = parseChatInput('foi 200 conto', step1.draft, FIXED_NOW);
  assert.equal(step2.kind, 'transaction');
  assert.equal(step2.draft.title, 'Camiseta');
  assert.equal(step2.draft.merchant, 'Shopee');
  assert.equal(step2.draft.amount, 200);
});

test('attaches standalone link to previous transaction', () => {
  const res = parseChatInput('https://mercadolivre.com.br/tenis-nike', null, FIXED_NOW);
  assert.equal(res.kind, 'attach_link');
  assert.equal(res.productUrl, 'https://mercadolivre.com.br/tenis-nike');
});

test('rejects unsafe javascript URLs', () => {
  const res = parseChatInput('javascript:alert(1)', null, FIXED_NOW);
  assert.notEqual(res.kind, 'attach_link');
});

test('recognizes financial query questions in PT-BR', () => {
  const q1 = parseChatInput('quanto gastei esse mês?', null, FIXED_NOW);
  assert.equal(q1.kind, 'query');
  assert.equal(q1.scope, 'month_expense');

  const q2 = parseChatInput('qual meu saldo?', null, FIXED_NOW);
  assert.equal(q2.kind, 'query');
  assert.equal(q2.scope, 'balance');
});

test('keeps distinct sportswear and marketplace brands accurate instead of collapsing to Renner', () => {
  const res = parseChatInput('comprei tenis nike 350 https://nike.com.br/airmax', null, FIXED_NOW);
  assert.equal(res.kind, 'transaction');
  assert.equal(res.draft.title, 'Tenis');
  assert.equal(res.draft.merchant, 'Nike');
  assert.equal(res.draft.amount, 350);
  assert.equal(res.draft.categoryId, 'vestuario');
  assert.equal(res.draft.productUrl, 'https://nike.com.br/airmax');
});

test('infers merchant from product URL domain when no store name was typed in text', () => {
  const res = parseChatInput('comprei cadeira gamer 850 https://comfy.com.br/cadeira', null, FIXED_NOW);
  assert.equal(res.kind, 'transaction');
  assert.equal(res.draft.title, 'Cadeira gamer');
  assert.equal(res.draft.merchant, 'Comfy');
  assert.equal(res.draft.amount, 850);
  assert.equal(res.draft.productUrl, 'https://comfy.com.br/cadeira');
});

test('treats "recebi hoje pagamento de um compra de 400 reais" as income instead of food expense', () => {
  const res = parseChatInput('recebi hoje pagamento de um compra de 400 reais', null, FIXED_NOW);
  assert.equal(res.kind, 'transaction');
  assert.equal(res.draft.type, 'income');
  assert.equal(res.draft.amount, 400);
  assert.equal(res.draft.categoryId, 'freela');
});
