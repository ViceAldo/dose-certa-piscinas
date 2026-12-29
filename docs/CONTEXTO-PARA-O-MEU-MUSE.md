# Contexto do projeto — para continuar em outra conta do Muse

Este projeto foi construído em 29/12/2025 em uma conta compartilhada do Muse
(a conta da Lyandra, esposa do Vicente). O Vicente pretende continuar o projeto
na conta própria dele. Este arquivo resume tudo o que o próximo Muse precisa saber.

## Quem é o dono

- **Vicente Arnaldo do Nascimento Siqueira**, GitHub **ViceAldo**.
- Gosta de hardware, redes e automação residencial (começando do zero).
- Prefere explicações simples, poucos comandos por vez, analogias do dia a dia.
- O repositório `ViceAldo/iplustv-android` é dele e **não deve ser mexido** sem pedido.

## O projeto: Dose Certa Piscinas

- Site ao vivo: https://vicealdo.github.io/dose-certa-piscinas/
- Repositório: https://github.com/ViceAldo/dose-certa-piscinas (GitHub Pages, branch main, raiz)
- Ebook (link fixo): https://vicealdo.github.io/dose-certa-piscinas/ebook/
- Nasceu de um guia em PDF que o Vicente tinha feito com outra IA. As fórmulas
  foram conferidas uma a uma (ver `docs/FORMULAS.md`) e 3 correções foram aplicadas:
  choque de cloro calculado pela concentração, dose de decantação do clarificante
  por marca/rótulo e sulfato de alumínio com pH 7,2–7,8 (não 7,8–8,2).
- Stack: HTML + CSS + JavaScript puro (módulos ES), sem framework. Testes em
  `tests/calc.test.mjs` (`node tests/calc.test.mjs`).
- O ebook é gerado por `ebook/gerar_ebook.py` (Python + reportlab). Para editar:
  mudar o script, gerar novo `guia.pdf` e substituir mantendo nome e pasta —
  o link fixo continua o mesmo.

## Decisões de produto já tomadas

- Público: iniciante total. Linguagem simples, sem jargão ("faixa baixa" foi removido
  porque o Vicente não entendeu; a receita mostra a dose inicial concreta).
- Visual intuitivo: botões com a cor da água, desenhos dos tipos de teste
  (gota, fita, escala de cor), glossário de termos.
- Cloro recomendado para piscina no sol: hipoclorito de cálcio 65–70%
  (não gera cianúrico), cianúrico mantido em 30–50 ppm por fora.
- Segurança sempre visível: rótulo prevalece, nunca misturar cloro com ácido,
  só nadar com cloro livre abaixo de 5 ppm após choque.
- Fórmulas-chave: bicarbonato 1,7 g/1.000 L sobe 1 ppm de alcalinidade;
  volume oval/redonda usa × 785, retangular × 1.000; cloro calculado por ppm
  e concentração; cianúrico/dureza altos só baixam diluindo (seção "Drenar água").

## Ideias futuras (não aprovadas ainda)

- Modo piscineiro profissional: clientes, histórico de testes, rota semanal,
  relatório no WhatsApp, estoque e cobrança.
- Estimativa de custo por receita.
- PWA / modo offline.
- TechHub: página inicial personalizada que o Vicente quer refazer quando tiver PC,
  com papel de parede e favoritos do Chrome.
- Monitor de internet caseiro num Moto X1 antigo (Termux + Healthchecks.io):
  foi um teste de aprendizado, ele não pretende manter por muito tempo.

## Como publicar alterações

Commit na branch `main` publica automaticamente no GitHub Pages em 1–2 minutos.
Arquivos de texto vão por commit normal; o `guia.pdf` (binário) sobe pela
página de upload do GitHub na pasta `ebook`.
