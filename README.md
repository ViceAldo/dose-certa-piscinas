# 🏊 Dose Certa Piscinas

Calculadora completa de tratamento de piscinas, feita para piscineiros e
donos de piscina: você digita o volume e o resultado do teste da água e o
site devolve a **receita na ordem certa**, com a dose de cada produto e o
tempo de espera entre as aplicações.

> Projeto de portfólio do Vicente. As fórmulas foram conferidas contra a
> química e rótulos de fabricantes — ver [`docs/FORMULAS.md`](docs/FORMULAS.md).

## O que ele faz

- **Calculadora de receita**: rotina (água cristalina), água leitosa e
  resgate de água verde, cada um com sua ordem de aplicação.
- **Volume** por formato: retangular, redonda e oval (ou direto em litros).
- **Alcalinidade** com bicarbonato de sódio (1,68 g/1.000 L por ppm) e
  redução com ácido, sempre fracionado e com reteste.
- **Cloro pela concentração do rótulo** (dicloro 56%, hipoclorito 65%…),
  manutenção e supercloração por ppm alvo.
- **pH para cima e para baixo** em faixa estimada, porque a dose depende
  da alcalinidade — nada de número mágico.
- **Ácido cianúrico**: alerta de bloqueio do cloro e cálculo de quanto
  drenar para diluir.
- **Algicida, clarificante e sulfato de alumínio** por dose de rótulo.
- **Copiar receita** pronta para colar no WhatsApp do cliente.
- Guia rápido: faixas ideais, diagnóstico pela cor da água, biblioteca de
  produtos e segurança.

## Tecnologias

HTML, CSS e JavaScript puro (sem framework e sem build). As fórmulas ficam
isoladas em `assets/js/calc.js` e têm testes automatizados.

## Como rodar

Abra o `index.html` no navegador ou sirva a pasta:

```bash
python3 -m http.server 8000
# http://localhost:8000
```

Testes das fórmulas:

```bash
node tests/calc.test.mjs
```

## Publicar no GitHub Pages

1. Suba este repositório para o GitHub.
2. Em **Settings → Pages**, escolha a branch `main` e a pasta `/ (root)`.
3. O site fica em `https://SEU-USUARIO.github.io/dose-certa-piscinas/`.

## Ebook (link fixo)

O guia em PDF fica em `ebook/guia.pdf` e o link público é
`https://vicealdo.github.io/dose-certa-piscinas/ebook/`.
Para atualizar o ebook, substitua o arquivo mantendo o mesmo nome e pasta —
o link continua o mesmo.

## Aviso

Ferramenta de apoio ao cálculo. As doses são estimativas: **o rótulo do
fabricante prevalece** e o produto deve ser aplicado fracionado, com
reteste. Não substitui um profissional de tratamento de piscinas.

## Próximos passos

- [ ] Cadastro de piscinas de clientes e histórico de testes
- [ ] Rota semanal do piscineiro e relatório por cliente
- [ ] Custo estimado de cada receita
- [ ] Modo offline (PWA) para usar na beira da piscina sem internet
