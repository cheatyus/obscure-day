import type { CategoryId, InstallmentInfo, ParsedTransactionDraft, TransactionType } from '../types/finance.ts';
import { sanitizeExternalUrl, toLocalDateISO } from '../utils/formatters.ts';

export type ChatQueryScope =
  | 'balance'
  | 'month_expense'
  | 'month_income'
  | 'today_expense'
  | 'limit'
  | 'recent'
  | 'category';

export type ChatParseResult =
  | { kind: 'transaction'; draft: ParsedTransactionDraft }
  | { kind: 'needs_amount'; draft: ParsedTransactionDraft; missingPrompt: string }
  | { kind: 'needs_title'; draft: ParsedTransactionDraft; missingPrompt: string }
  | { kind: 'attach_link'; productUrl: string }
  | { kind: 'query'; scope: ChatQueryScope; categoryId?: CategoryId }
  | { kind: 'help' }
  | { kind: 'unknown' };

interface MerchantRule {
  canonical: string;
  aliases: string[];
  categoryId: CategoryId;
}

const MERCHANT_RULES: MerchantRule[] = [
  { canonical: 'Shopee', aliases: ['shopee', 'shoppe', 'shoopee', 'shopy', 'xopi', 'xopee', 'shoppee', 'shope'], categoryId: 'vestuario' },
  { canonical: 'Mercado Livre', aliases: ['mercadolivre', 'ml', 'meli'], categoryId: 'tecnologia' },
  { canonical: 'Amazon', aliases: ['amazon', 'amazom', 'amazo', 'amzn'], categoryId: 'tecnologia' },
  { canonical: 'Shein', aliases: ['shein', 'sheim', 'xein', 'sheen'], categoryId: 'vestuario' },
  { canonical: 'AliExpress', aliases: ['aliexpress', 'aliexpres', 'ali'], categoryId: 'tecnologia' },
  { canonical: 'Magalu', aliases: ['magalu', 'magazineluzia', 'magazineluiza'], categoryId: 'tecnologia' },
  { canonical: 'iFood', aliases: ['ifood', 'ifod', 'ifud', 'ifoo'], categoryId: 'alimentacao' },
  { canonical: 'Aiqfome', aliases: ['aiqfome'], categoryId: 'alimentacao' },
  { canonical: 'Rappi', aliases: ['rappi', 'rapi'], categoryId: 'alimentacao' },
  { canonical: 'Uber', aliases: ['uber', 'ubee', 'ubr'], categoryId: 'transporte' },
  { canonical: '99', aliases: ['99pop', '99app'], categoryId: 'transporte' },
  { canonical: 'Netflix', aliases: ['netflix', 'netiflix', 'netflx'], categoryId: 'assinaturas' },
  { canonical: 'Spotify', aliases: ['spotify', 'spotfy', 'spotifai'], categoryId: 'assinaturas' },
  { canonical: 'Drogasil', aliases: ['drogasil', 'drograsil', 'drogaria'], categoryId: 'saude' },
  { canonical: 'Droga Raia', aliases: ['drogaraia'], categoryId: 'saude' },
  { canonical: 'Pague Menos', aliases: ['paguemenos'], categoryId: 'saude' },
  { canonical: 'Panvel', aliases: ['panvel'], categoryId: 'saude' },
  { canonical: 'Carrefour', aliases: ['carrefour', 'carrefur'], categoryId: 'alimentacao' },
  { canonical: 'Assaí', aliases: ['assai', 'assaii'], categoryId: 'alimentacao' },
  { canonical: 'Atacadão', aliases: ['atacadao'], categoryId: 'alimentacao' },
  { canonical: 'Nubank', aliases: ['nubank', 'nubenk', 'nu'], categoryId: 'outros' },
  { canonical: 'Nike', aliases: ['nike', 'naike', 'nikes'], categoryId: 'vestuario' },
  { canonical: 'Adidas', aliases: ['adidas', 'addidas', 'adiddas'], categoryId: 'vestuario' },
  { canonical: 'Centauro', aliases: ['centauro', 'centaro'], categoryId: 'vestuario' },
  { canonical: 'Netshoes', aliases: ['netshoes', 'netshues'], categoryId: 'vestuario' },
  { canonical: 'Renner', aliases: ['renner', 'rener'], categoryId: 'vestuario' },
  { canonical: 'Riachuelo', aliases: ['riachuelo', 'riaxuelo'], categoryId: 'vestuario' },
  { canonical: 'C&A', aliases: ['cea', 'c&a'], categoryId: 'vestuario' },
  { canonical: 'Zara', aliases: ['zara'], categoryId: 'vestuario' },
  { canonical: 'Kabum', aliases: ['kabum'], categoryId: 'tecnologia' },
  { canonical: 'Pichau', aliases: ['pichau'], categoryId: 'tecnologia' },
  { canonical: 'Terabyte', aliases: ['terabyte', 'terabyteshop'], categoryId: 'tecnologia' },
  { canonical: 'Kalunga', aliases: ['kalunga'], categoryId: 'outros' },
];

const CATEGORY_KEYWORDS: Record<CategoryId, string[]> = {
  vestuario: [
    'camiseta', 'camisa', 'camisetta', 'blusa', 'blusinha', 'calca', 'shorts', 'bermuda',
    'tenis', 'sapato', 'sandalia', 'chinelo', 'vestido', 'jaqueta', 'moletom', 'casaco',
    'meia', 'cueca', 'roupa', 'roupas', 'boné', 'bone', 'bolsa', 'mochila', 'oculos',
  ],
  alimentacao: [
    'almoco', 'almoço', 'janta', 'jantar', 'cafe', 'lanche', 'hamburguer', 'burger', 'pizza',
    'sushi', 'acai', 'sorvete', 'cerveja', 'breja', 'chopp', 'bebida', 'agua', 'refri',
    'mercado', 'supermercado', 'feira', 'padaria', 'pao', 'acougue', 'carne', 'comida',
    'marmita', 'salgado', 'chocolate', 'restaurante', 'lanchonete', 'ifood', 'pastel',
  ],
  saude: [
    'remedio', 'remedios', 'medicamento', 'farmacia', 'drogaria', 'consulta', 'medico',
    'dentista', 'exame', 'terapia', 'psicologo', 'academia', 'suplemento', 'whey',
    'plano de saude', 'hospital', 'clinica', 'vitamina', 'dipirona',
  ],
  educacao: [
    'escola', 'faculdade', 'universidade', 'curso', 'livro', 'livros', 'apostila',
    'mensalidade escolar', 'ingles', 'idioma', 'pos', 'workshop', 'udemy', 'alura', 'caderno',
  ],
  tecnologia: [
    'celular', 'iphone', 'smartphone', 'notebook', 'laptop', 'pc', 'computador', 'teclado',
    'mouse', 'monitor', 'fone', 'headset', 'airpods', 'carregador', 'cabo', 'ssd', 'hd',
    'televisao', 'tv', 'tablet', 'ipad', 'videogame', 'console', 'controle', 'eletronico',
  ],
  transporte: [
    'uber', 'taxi', 'onibus', 'metro', 'trem', 'passagem', 'gasolina', 'combustivel',
    'etanol', 'alcool', 'diesel', 'estacionamento', 'pedagio', 'mecanico', 'oficina', 'ipva',
  ],
  moradia: [
    'aluguel', 'alugel', 'condominio', 'energia', 'luz', 'agua', 'gas', 'internet', 'wifi',
    'iptu', 'reforma', 'faxina', 'moveis', 'sofa', 'cama', 'geladeira', 'microondas',
  ],
  lazer: [
    'cinema', 'ingresso', 'show', 'teatro', 'viagem', 'hotel', 'pousada', 'passeio',
    'jogo', 'steam', 'playstation', 'bar', 'festa', 'parque', 'presente',
  ],
  assinaturas: [
    'netflix', 'spotify', 'youtube', 'prime', 'disney', 'hbo', 'max', 'globoplay',
    'icloud', 'chatgpt', 'assinatura', 'mensalidade', 'streaming', 'gamepass',
  ],
  salario: [
    'salario', 'sallario', 'salrio', 'holerite', 'contracheque', 'adiantamento', 'decimo',
    '13o', 'prolabore', 'pagamento mensal',
  ],
  freela: [
    'freela', 'freelance', 'bico', 'servico', 'consultoria', 'comissao', 'venda', 'vendi',
    'reembolso', 'cashback', 'pix recebido', 'bonus', 'gorjeta', 'extra',
  ],
  investimentos: [
    'dividendo', 'dividendos', 'rendimento', 'juros', 'cdb', 'tesouro', 'fii', 'acao', 'acoes',
    'resgate', 'poupanca', 'investimento',
  ],
  outros: ['caneta', 'papelaria', 'taxa', 'tarifa', 'presente', 'doacao'],
};

const INCOME_TRIGGER_WORDS = [
  'recebi', 'ganhei', 'caiu', 'entrou', 'faturei', 'vendi', 'lucrei', 'depositaram',
  'pagaram', 'transferiram', 'reembolso', 'salario', 'sallario', 'salrio', 'freela',
  'freelance', 'bico', 'dividendo', 'rendimento', 'bonus', 'cashback', 'decimo', '13o',
];

const EXPENSE_TRIGGER_WORDS = [
  'comprei', 'gastei', 'paguei', 'torrei', 'mandei', 'passei', 'parcelei', 'dividi',
  'assinei', 'peguei', 'pedi', 'encomendei', 'boleto', 'fatura', 'conta', 'pix pra', 'pix para',
];

const NOISE_WORDS = new Set([
  'comprei', 'compro', 'gastei', 'gasto', 'paguei', 'pago', 'torrei', 'recebi', 'ganhei',
  'caiu', 'entrou', 'faturei', 'vendi', 'passei', 'parcelei', 'dividi', 'peguei', 'pedi',
  'mandei', 'transferi', 'fiz', 'foi', 'deu', 'custou', 'saiu', 'valor', 'preco',
  'um', 'uma', 'uns', 'umas', 'o', 'a', 'os', 'as', 'de', 'do', 'da', 'dos', 'das',
  'no', 'na', 'nos', 'nas', 'em', 'por', 'pra', 'para', 'pro', 'pelo', 'pela', 'com',
  'e', 'que', 'me', 'meu', 'minha', 'hoje', 'hj', 'ontem', 'anteontem', 'agora',
  'reais', 'real', 'conto', 'contos', 'pila', 'pilas', 'mango', 'mangos', 'brl', 'rs', 'r$',
  'mil', 'k', 'via', 'cartao', 'credito', 'debito', 'pix', 'dinheiro', 'especie', 'boleto',
  'parcela', 'parcelas', 'vezes', 'x', 'link', 'produto', 'aqui', 'la', 'ali', 'ne',
]);

const WRITTEN_UNITS: Record<string, number> = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5,
  seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13,
  quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
};

const WRITTEN_TENS: Record<string, number> = {
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, cincoenta: 50,
  sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
};

const WRITTEN_HUNDREDS: Record<string, number> = {
  cem: 100, cento: 100, duzentos: 200, duzentas: 200, duzento: 200,
  trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400,
  quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600,
  setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800,
  novecentos: 900, novecentas: 900,
};

export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function collapseRepeats(word: string): string {
  return word.replace(/(.)\1{2,}/g, '$1$1');
}

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost);
      }
    }
  }
  return dp[m][n];
}

function fuzzyMatchWord(token: string, target: string): boolean {
  const a = collapseRepeats(token);
  const b = collapseRepeats(target);
  if (a === b) return true;
  if (a.length < 4 || b.length < 4) return false;
  if (Math.abs(a.length - b.length) > 2) return false;
  const maxDist = b.length >= 8 ? 2 : 1;
  return editDistance(a, b) <= maxDist;
}

function fuzzyIncludesAny(tokens: string[], dictionary: string[]): boolean {
  for (const tok of tokens) {
    for (const candidate of dictionary) {
      if (candidate.includes(' ')) continue;
      if (fuzzyMatchWord(tok, candidate)) return true;
    }
  }
  return false;
}

export function extractProductUrl(input: string): { productUrl?: string; textWithoutUrl: string } {
  const fullUrlRegex = /https?:\/\/[^\s<>()]+/gi;
  const fullMatch = input.match(fullUrlRegex);
  if (fullMatch && fullMatch[0]) {
    const cleanRaw = fullMatch[0].replace(/[),.;!?]+$/, '');
    const productUrl = sanitizeExternalUrl(cleanRaw);
    const textWithoutUrl = input.replace(fullMatch[0], ' ').replace(/\s+/g, ' ').trim();
    if (productUrl) {
      return { productUrl, textWithoutUrl };
    }
  }

  // Bare domain like "shopee.com.br/camiseta" or "amzn.to/abc"
  const bareUrlRegex = /\b(?:www\.)?(?:shopee\.com(?:\.br)?|mercadolivre\.com\.br|amazon\.com(?:\.br)?|shein\.com|aliexpress\.com|magazineluiza\.com\.br|kabum\.com\.br|pichau\.com\.br|nike\.com(?:\.br)?|adidas\.com(?:\.br)?|centauro\.com\.br|netshoes\.com\.br|renner\.com\.br|zara\.com|kalunga\.com\.br|amzn\.to|shp\.ee)\/[^\s<>()]*/i;
  const bareMatch = input.match(bareUrlRegex);
  if (bareMatch && bareMatch[0]) {
    const cleanRaw = bareMatch[0].replace(/[),.;!?]+$/, '');
    const productUrl = sanitizeExternalUrl(cleanRaw);
    const textWithoutUrl = input.replace(bareMatch[0], ' ').replace(/\s+/g, ' ').trim();
    if (productUrl) {
      return { productUrl, textWithoutUrl };
    }
  }

  return { textWithoutUrl: input.trim() };
}

function parseBrazilianNumberToken(raw: string): number | undefined {
  let cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return undefined;

  // Handle "1.250,90" or "1.200" (dot thousand separator)
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (/^\d+,\d{1,2}$/.test(cleaned)) {
    cleaned = cleaned.replace(',', '.');
  } else if (/^\d+\.\d{1,2}$/.test(cleaned)) {
    // already decimal
  } else if (/^\d{1,3}(,\d{3})+$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, '');
  } else if (cleaned.includes(',')) {
    cleaned = cleaned.replace(',', '.');
  }

  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : undefined;
}

function extractWrittenAmount(normalizedText: string): number | undefined {
  // Handle "meio k" / "meio mil" -> 500
  if (/\bmeio\s+(?:k|mil)\b/.test(normalizedText)) return 500;

  const words = normalizedText.split(/\s+/);
  let total = 0;
  let current = 0;
  let matchedAny = false;

  for (let i = 0; i < words.length; i++) {
    const w = words[i].replace(/[^a-z0-9]/g, '');
    if (!w) continue;
    if (w === 'e' && matchedAny) continue;

    if (w in WRITTEN_HUNDREDS) {
      current += WRITTEN_HUNDREDS[w];
      matchedAny = true;
    } else if (w in WRITTEN_TENS) {
      current += WRITTEN_TENS[w];
      matchedAny = true;
    } else if (w in WRITTEN_UNITS) {
      current += WRITTEN_UNITS[w];
      matchedAny = true;
    } else if (w === 'mil') {
      total += (current > 0 ? current : 1) * 1000;
      current = 0;
      matchedAny = true;
    } else if (matchedAny) {
      break;
    }
  }

  const finalAmount = total + current;
  return matchedAny && finalAmount > 0 ? finalAmount : undefined;
}

function extractDateAndStrip(text: string, now: Date): { dateISO: string; stripped: string } {
  const norm = normalizeText(text);

  // Explicit dd/mm/yyyy or dd/mm
  const dateMatch = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (dateMatch) {
    const day = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const rawYear = dateMatch[3];
    const year = rawYear ? (rawYear.length === 2 ? 2000 + Number(rawYear) : Number(rawYear)) : now.getFullYear();
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      const dateISO = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return { dateISO, stripped: text.replace(dateMatch[0], ' ').replace(/\s+/g, ' ').trim() };
    }
  }

  const tokens = norm.split(/\s+/);
  if (tokens.some((t) => t === 'anteontem' || fuzzyMatchWord(t, 'anteontem'))) {
    const d = new Date(now);
    d.setDate(d.getDate() - 2);
    return { dateISO: toLocalDateISO(d), stripped: text };
  }
  if (tokens.some((t) => t === 'ontem' || fuzzyMatchWord(t, 'ontem'))) {
    const d = new Date(now);
    d.setDate(d.getDate() - 1);
    return { dateISO: toLocalDateISO(d), stripped: text };
  }

  return { dateISO: toLocalDateISO(now), stripped: text };
}

function extractPaymentMethod(norm: string): string {
  if (/\bpix\b/.test(norm)) return 'Pix';
  if (/\b(?:credito|cartao|credito|parcelei|parcelado)\b/.test(norm) || /\b\d{1,2}\s*x\b/.test(norm)) {
    return 'Cartão de Crédito';
  }
  if (/\bdebito\b/.test(norm)) return 'Débito';
  if (/\b(?:dinheiro|especie)\b/.test(norm)) return 'Dinheiro';
  if (/\bboleto\b/.test(norm)) return 'Boleto';
  return 'Pix';
}

function extractAmountAndInstallments(textWithoutDate: string): {
  amount?: number;
  installments?: InstallmentInfo;
  textWithoutAmount: string;
} {
  let working = textWithoutDate;
  const norm = normalizeText(working);

  // 1. "3x de 100" / "3x 100" / "3 vezes de 100"
  const multRegex = /\b(\d{1,2})\s*(?:x|vezes|parcelas?)\s*(?:de)?\s*(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)/i;
  const multMatch = working.match(multRegex);
  if (multMatch) {
    const count = Number(multMatch[1]);
    const each = parseBrazilianNumberToken(multMatch[2]);
    if (count >= 2 && count <= 48 && each) {
      const total = Math.round(count * each * 100) / 100;
      return {
        amount: total,
        installments: { current: 1, total: count, perInstallment: each },
        textWithoutAmount: working.replace(multMatch[0], ' ').replace(/\s+/g, ' ').trim(),
      };
    }
  }

  // Detect standalone "em 6x" / "6 parcelas" while extracting total separately
  let installmentCount: number | undefined;
  const instRegex = /\b(?:em\s+)?(\d{1,2})\s*(?:x|vezes|parcelas?)\b/i;
  const instMatch = working.match(instRegex);
  if (instMatch) {
    const n = Number(instMatch[1]);
    if (n >= 2 && n <= 48) {
      installmentCount = n;
      working = working.replace(instMatch[0], ' ').replace(/\s+/g, ' ').trim();
    }
  }

  // 2. "6k", "2,5k", "6 mil"
  const kRegex = /\b(\d+(?:[.,]\d{1,2})?)\s*(?:k|mil)\b/i;
  const kMatch = working.match(kRegex);
  if (kMatch) {
    const base = parseBrazilianNumberToken(kMatch[1]);
    if (base) {
      const total = Math.round(base * 1000 * 100) / 100;
      return {
        amount: total,
        installments: installmentCount
          ? { current: 1, total: installmentCount, perInstallment: Math.round((total / installmentCount) * 100) / 100 }
          : undefined,
        textWithoutAmount: working.replace(kMatch[0], ' ').replace(/\s+/g, ' ').trim(),
      };
    }
  }

  // 3. Explicit currency anchored: "R$ 200,00" or "200 reais" / "200 conto" / "200 pila" / "200R$"
  const anchoredRegex = /(?:r\$\s*(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)|(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(?:r\$|rs|reais?|conto?s?|pilas?|mangos?|brl)\b)/i;
  const anchoredMatch = working.match(anchoredRegex);
  if (anchoredMatch) {
    const rawNum = anchoredMatch[1] ?? anchoredMatch[2];
    const total = parseBrazilianNumberToken(rawNum);
    if (total) {
      return {
        amount: total,
        installments: installmentCount
          ? { current: 1, total: installmentCount, perInstallment: Math.round((total / installmentCount) * 100) / 100 }
          : undefined,
        textWithoutAmount: working.replace(anchoredMatch[0], ' ').replace(/\s+/g, ' ').trim(),
      };
    }
  }

  // 4. Unanchored number (pick the last monetary-looking number, avoiding standalone "99" in "99app")
  const allNumbers = [...working.matchAll(/(?:^|\s)(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?=\s|$|[.,!?])/g)];
  if (allNumbers.length > 0) {
    const chosen = allNumbers[allNumbers.length - 1];
    const total = parseBrazilianNumberToken(chosen[1]);
    if (total) {
      return {
        amount: total,
        installments: installmentCount
          ? { current: 1, total: installmentCount, perInstallment: Math.round((total / installmentCount) * 100) / 100 }
          : undefined,
        textWithoutAmount: working.replace(chosen[0], ' ').replace(/\s+/g, ' ').trim(),
      };
    }
  }

  // 5. Written Portuguese numbers ("duzentos reais", "cinquenta", etc.)
  const written = extractWrittenAmount(norm);
  if (written) {
    return {
      amount: written,
      installments: installmentCount
        ? { current: 1, total: installmentCount, perInstallment: Math.round((written / installmentCount) * 100) / 100 }
        : undefined,
      textWithoutAmount: working,
    };
  }

  return { textWithoutAmount: working };
}

const SHORTENER_HOSTS = new Set([
  'bit.ly',
  't.co',
  'a.co',
  'amzn.to',
  'shp.ee',
  'tinyurl.com',
  'is.gd',
  'rb.gy',
  'goo.gl',
]);

const DOMAIN_MERCHANT_MAP: Record<string, string> = {
  shopee: 'Shopee',
  mercadolivre: 'Mercado Livre',
  mercadopago: 'Mercado Pago',
  amazon: 'Amazon',
  shein: 'Shein',
  aliexpress: 'AliExpress',
  magazineluiza: 'Magalu',
  magalu: 'Magalu',
  ifood: 'iFood',
  rappi: 'Rappi',
  uber: 'Uber',
  drogasil: 'Drogasil',
  drogaraia: 'Droga Raia',
  paguemenos: 'Pague Menos',
  panvel: 'Panvel',
  carrefour: 'Carrefour',
  nike: 'Nike',
  adidas: 'Adidas',
  centauro: 'Centauro',
  netshoes: 'Netshoes',
  renner: 'Renner',
  lojasrenner: 'Renner',
  riachuelo: 'Riachuelo',
  cea: 'C&A',
  zara: 'Zara',
  kabum: 'Kabum',
  pichau: 'Pichau',
  terabyteshop: 'Terabyte',
  kalunga: 'Kalunga',
};

function inferMerchantFromUrl(productUrl?: string): string | undefined {
  if (!productUrl) return undefined;
  try {
    const host = new URL(productUrl).hostname.toLowerCase().replace(/^www\./, '');
    if (!host || SHORTENER_HOSTS.has(host)) return undefined;
    const labels = host.split('.').filter(Boolean);
    const ignored = new Set(['com', 'net', 'org', 'br', 'io', 'co', 'app', 'store', 'shop', 'loja', 'm', 'pt']);
    const primary = labels.find((part) => !ignored.has(part)) ?? labels[0];
    if (!primary || primary.length < 2) return undefined;
    if (DOMAIN_MERCHANT_MAP[primary]) return DOMAIN_MERCHANT_MAP[primary];
    return primary.charAt(0).toUpperCase() + primary.slice(1);
  } catch {
    return undefined;
  }
}

function detectMerchant(tokens: string[], fullNorm: string): { merchant?: string; categoryHint?: CategoryId; matchedTokens: Set<string> } {
  const matchedTokens = new Set<string>();
  // Check multi-word merchant aliases first
  if (fullNorm.includes('mercado livre') || fullNorm.includes('mercado-livre')) {
    matchedTokens.add('mercado');
    matchedTokens.add('livre');
    return { merchant: 'Mercado Livre', categoryHint: 'tecnologia', matchedTokens };
  }
  if (fullNorm.includes('droga raia')) {
    matchedTokens.add('droga');
    matchedTokens.add('raia');
    return { merchant: 'Droga Raia', categoryHint: 'saude', matchedTokens };
  }
  if (
    fullNorm.includes('magazine luiza') ||
    fullNorm.includes('pague menos') ||
    fullNorm.includes('pao de acucar') ||
    fullNorm.includes('supermercado extra')
  ) {
    const merchant = fullNorm.includes('magazine luiza')
      ? 'Magalu'
      : fullNorm.includes('pague menos')
        ? 'Pague Menos'
        : fullNorm.includes('pao de acucar')
          ? 'Pão de Açúcar'
          : 'Extra';
    const categoryHint: CategoryId = merchant === 'Magalu' ? 'tecnologia' : 'alimentacao';
    for (const part of merchant.toLowerCase().split(' ')) matchedTokens.add(part);
    return { merchant, categoryHint, matchedTokens };
  }

  for (const rule of MERCHANT_RULES) {
    for (const tok of tokens) {
      if (tok === 'ml' && rule.canonical === 'Mercado Livre') {
        matchedTokens.add(tok);
        return { merchant: rule.canonical, categoryHint: rule.categoryId, matchedTokens };
      }
      if (rule.aliases.some((alias) => (alias.length <= 3 ? tok === alias : fuzzyMatchWord(tok, alias)))) {
        matchedTokens.add(tok);
        return { merchant: rule.canonical, categoryHint: rule.categoryId, matchedTokens };
      }
    }
  }

  return { matchedTokens };
}

function detectCategory(tokens: string[], fullNorm: string, type: TransactionType, merchantHint?: CategoryId): CategoryId {
  if (type === 'income') {
    if (fuzzyIncludesAny(tokens, CATEGORY_KEYWORDS.salario)) return 'salario';
    if (fuzzyIncludesAny(tokens, CATEGORY_KEYWORDS.investimentos)) return 'investimentos';
    return 'freela';
  }

  for (const [catId, words] of Object.entries(CATEGORY_KEYWORDS) as [CategoryId, string[]][]) {
    if (catId === 'salario' || catId === 'freela' || catId === 'investimentos') {
      continue;
    }
    for (const kw of words) {
      if (kw.includes(' ')) {
        if (fullNorm.includes(kw)) return catId;
      } else if (tokens.some((t) => (kw.length <= 3 ? t === kw : fuzzyMatchWord(t, kw)))) {
        return catId;
      }
    }
  }

  return merchantHint ?? 'outros';
}

function buildCleanTitle(rawTextWithoutAmount: string, matchedMerchantTokens: Set<string>, merchant?: string, type?: TransactionType): string {
  const words = rawTextWithoutAmount
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const kept: string[] = [];
  for (const originalWord of words) {
    const norm = normalizeText(originalWord);
    if (!norm) continue;
    if (NOISE_WORDS.has(norm)) continue;
    if (matchedMerchantTokens.has(norm)) continue;
    if (norm in WRITTEN_UNITS || norm in WRITTEN_TENS || norm in WRITTEN_HUNDREDS) continue;
    // Also filter fuzzy noise verbs like "coprei" / "pague" / "gaste"
    if (['comprei', 'gastei', 'paguei', 'recebi', 'ganhei', 'parcelei', 'ontem', 'anteontem'].some((n) => fuzzyMatchWord(norm, n))) {
      continue;
    }
    kept.push(originalWord);
  }

  if (kept.length > 0) {
    const joined = kept.join(' ').trim();
    return joined.charAt(0).toUpperCase() + joined.slice(1);
  }

  if (merchant) return merchant;
  return type === 'income' ? 'Receita' : '';
}

function detectQueryIntent(norm: string): ChatParseResult | null {
  const hasQuestionCue =
    norm.includes('?') ||
    /^(?:quanto|qual|quais|como|me\s+mostr|mostra|ver|resumo|saldo|limite|total)\b/.test(norm);

  if (!hasQuestionCue) return null;

  if (/\b(?:saldo|sobrou|restante|balanco)\b/.test(norm)) {
    return { kind: 'query', scope: 'balance' };
  }
  if (/\blimite\b/.test(norm)) {
    return { kind: 'query', scope: 'limit' };
  }
  if (/\b(?:recebi|entrada|entradas|ganhei|salario|receita|receitas)\b/.test(norm)) {
    return { kind: 'query', scope: 'month_income' };
  }
  if (/\b(?:hoje|hj)\b/.test(norm) && /\b(?:gastei|gasto|gastos|comprei|saiu)\b/.test(norm)) {
    return { kind: 'query', scope: 'today_expense' };
  }
  if (/\b(?:ultimas|ultimos|recentes|transacoes|historico)\b/.test(norm)) {
    return { kind: 'query', scope: 'recent' };
  }

  // Category specific query ("quanto gastei com alimentacao?")
  const tokens = norm.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  for (const [catId] of Object.entries(CATEGORY_KEYWORDS) as [CategoryId, string[]][]) {
    if (tokens.some((t) => fuzzyMatchWord(t, catId))) {
      return { kind: 'query', scope: 'category', categoryId: catId };
    }
  }

  if (/\b(?:gastei|gasto|gastos|mes|total|resumo|saiu|saidas)\b/.test(norm)) {
    return { kind: 'query', scope: 'month_expense' };
  }

  return null;
}

export function parseChatInput(
  rawInput: string,
  pendingDraft?: ParsedTransactionDraft | null,
  now: Date = new Date(),
): ChatParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) return { kind: 'unknown' };

  // 1. Extract optional URL first so URL digits never interfere with amount parsing
  const { productUrl, textWithoutUrl } = extractProductUrl(trimmed);

  // If user sent ONLY a product link
  if (productUrl && !textWithoutUrl) {
    if (pendingDraft) {
      return {
        kind: 'needs_amount',
        draft: { ...pendingDraft, productUrl },
        missingPrompt: `Link salvo em ${pendingDraft.title}! Qual foi o valor?`,
      };
    }
    return { kind: 'attach_link', productUrl };
  }

  const norm = normalizeText(textWithoutUrl);

  // 2. Help / greeting check (only when no amount present)
  if (/^(?:oi|ola|bom dia|boa tarde|boa noite|ajuda|help|como funciona|o que voce faz)[!.\s]*$/i.test(norm)) {
    return { kind: 'help' };
  }

  // 3. Query check
  const queryMatch = detectQueryIntent(norm);
  if (queryMatch) return queryMatch;

  // 4. Transaction extraction
  const { dateISO, stripped } = extractDateAndStrip(textWithoutUrl, now);
  const { amount, installments, textWithoutAmount } = extractAmountAndInstallments(stripped);

  // Complete a pending draft if user replied with just the missing amount or missing title
  if (pendingDraft) {
    if (pendingDraft.amount == null && amount != null) {
      const completed: ParsedTransactionDraft = {
        ...pendingDraft,
        amount,
        installments: installments ?? pendingDraft.installments,
        productUrl: productUrl ?? pendingDraft.productUrl,
        dateISO: dateISO || pendingDraft.dateISO,
        rawMessage: `${pendingDraft.rawMessage} ${trimmed}`.trim(),
      };
      return { kind: 'transaction', draft: completed };
    }
  }

  const tokens = normalizeText(textWithoutAmount)
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const STRONG_INCOME_VERBS = ['recebi', 'ganhei', 'faturei', 'vendi', 'lucrei', 'entrou', 'caiu', 'reembolso', 'depositaram', 'pagaram'];
  const leadsWithIncome = fuzzyIncludesAny(tokens.slice(0, 2), STRONG_INCOME_VERBS);
  const isIncomeWord = fuzzyIncludesAny(tokens, INCOME_TRIGGER_WORDS);
  const isExpenseWord = fuzzyIncludesAny(tokens, EXPENSE_TRIGGER_WORDS);
  const type: TransactionType = leadsWithIncome || (isIncomeWord && !isExpenseWord) ? 'income' : 'expense';

  const detectedMerchant = detectMerchant(tokens, normalizeText(textWithoutAmount));
  const merchant = detectedMerchant.merchant ?? inferMerchantFromUrl(productUrl);
  const categoryId = detectCategory(tokens, normalizeText(textWithoutAmount), type, detectedMerchant.categoryHint);
  const paymentMethod = extractPaymentMethod(normalizeText(textWithoutUrl));
  const title = buildCleanTitle(textWithoutAmount, detectedMerchant.matchedTokens, merchant, type);

  const draft: ParsedTransactionDraft = {
    type,
    title: title || (type === 'income' ? 'Receita' : 'Compra'),
    merchant,
    amount,
    categoryId,
    dateISO,
    paymentMethod,
    installments,
    productUrl,
    rawMessage: trimmed,
  };

  // Pending-title check when user entered just "200 reais" or "comprei 200"
  if (!title && amount != null) {
    return {
      kind: 'needs_title',
      draft,
      missingPrompt: `Valor de R$ ${amount.toFixed(2).replace('.', ',')} anotado! O que você ${type === 'income' ? 'recebeu' : 'comprou'}?`,
    };
  }

  if (pendingDraft && !pendingDraft.title && title) {
    const completed: ParsedTransactionDraft = {
      ...pendingDraft,
      title,
      merchant: merchant ?? pendingDraft.merchant,
      categoryId: categoryId !== 'outros' ? categoryId : pendingDraft.categoryId,
      productUrl: productUrl ?? pendingDraft.productUrl,
    };
    if (completed.amount != null) {
      return { kind: 'transaction', draft: completed };
    }
  }

  if (amount == null) {
    if (!title) return { kind: 'unknown' };
    return {
      kind: 'needs_amount',
      draft,
      missingPrompt: `Entendi "${draft.title}"${merchant ? ` (${merchant})` : ''}! Qual foi o valor?`,
    };
  }

  return { kind: 'transaction', draft };
}
