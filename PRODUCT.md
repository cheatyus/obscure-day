# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Stack

React Native + Expo (Expo Router, TypeScript, React Native Reanimated, React Native Gesture Handler, Expo Haptics, AsyncStorage com abstração pronta para futura migração para SQLite).

## Users

Usuários no Brasil que querem controlar entradas, saídas, orçamento mensal, metas, parcelamentos e categorias diretamente pelo celular de forma instantânea, digitando ou falando do jeito natural (inclusive com abreviações, gírias e erros de digitação), sem depender de integração externa com WhatsApp.

## Product Purpose

Centralizar o controle financeiro pessoal em um aplicativo móvel com chat inteligente integrado dentro do próprio app (`Obscure Day`), substituindo a dependência de WhatsApp externo para registrar compras, receitas, parcelamentos e links opcionais de produtos em segundos.

## Positioning

Diferente de apps financeiros cheios de formulários burocráticos ou dependentes de WhatsApp externo, o **Obscure Day** traz o chat de registro para dentro do próprio app: basta digitar algo como `"comprei camiseta shoppe 200 reais"` (com link opcional do produto para consulta rápida) para salvar automaticamente valor, item, loja, categoria e data, atualizando saldo, limite de gastos e gráficos na hora.

## Operating Context

- Uso diário rápido no celular (iOS e Android), em modo claro e modo escuro neutro.
- Registro principal via chat próprio do app em linguagem natural tolerante a erros de ortografia e gírias brasileiras, além de ações rápidas de registro/histórico na Visão Geral.
- Dados salvos localmente no dispositivo (`AsyncStorage`), com arquitetura desacoplada por repositório para futura troca para `SQLite`; o app inicia limpo (sem dados fictícios) e desinstalar ou limpar dados do app remove o armazenamento local.

## Capabilities and Constraints

- **Visão Geral (Entradas / Saídas):** Alternância de aba, filtro de período (`Este mês`, `Mês anterior`, `Últimos 3 meses`, etc.), cards de Total Recebido / Total Gasto com variação percentual, Saldo do Mês, Limite de Gastos com barra de progresso, Gráfico de Gastos por Categoria interativo (rosca + barras por categoria) e transações recentes.
- **Chat Próprio Obscure Day:** Compreende português informal com erros de digitação, abreviações (`hj`, `vc`, `6k`, `conto`), valores por extenso/numéricos (`200 reais`, `R$ 199,90`, `3x de 100`), loja/origem (`shoppe` → Shopee, `amazom` → Amazon, `ifod` → iFood), tipo (Entrada/Saída) e link opcional do produto (`https://...`), além de responder perguntas sobre saldo, gastos e resumo do mês e permitir editar/desfazer o lançamento na hora.
- **Navegação Lateral (Drawer) e Telas Completas:** Visão Geral, Chat Obscure Day, Análises, Histórico (com filtro, busca e links de produtos), Fixos, Metas & Investimentos, Categorias, Parcelamentos, Formas de Pagamento, Conta, Ajuda e alternância de Modo Escuro, com botão de menu lateral acessível diretamente no cabeçalho de todas as páginas.
- **Restrições:** Sem backend obrigatório; sem dependência de WhatsApp ou chave de API paga para o parser funcionar.

## Brand Commitments

- Nome do produto: **Obscure Day** (*Assistente Financeiro*).
- Identidade visual: fundo claro limpo ou modo escuro neutro grafite/carvão (sem tons esverdeados nas superfícies), cards com bordas suaves, acentos funcionais para receitas/saídas, categorias com badges coloridas e emblema geométrico de eclipse (**Obscure Day**).
- Suporte completo a Modo Escuro neutro de primeira classe.

## Evidence on Hand

- 5 telas de referência enviadas pelo usuário mostrando: Visão Geral (Entradas), Visão Geral (Saídas), Limite de Gastos, Gastos por Categoria (gráfico de rosca + lista com barras), e Menu Lateral (Drawer com 10 seções + Sair + Modo Escuro, onde o ícone do WhatsApp é substituído pelo Chat próprio no aplicativo).

## Product Principles

1. **Zero atrito para registrar:** Digitar uma frase solta no chat registra tudo na hora; o link do produto é totalmente opcional e nunca trava o fluxo.
2. **Tolerância real à fala brasileira:** Abreviações, erros de digitação e formatos variados de moeda devem funcionar localmente sem falhar.
3. **Precisão numérica e legibilidade:** Valores monetários sempre formatados em `pt-BR` (`R$`) com algarismos tabulares e contraste legível nos modos claro e escuro.
4. **Feedback nativo instantâneo:** Alvos táteis mínimos de 44pt/48dp, resposta imediata ao toque, gestos naturais e respeito a Reduce Motion.
