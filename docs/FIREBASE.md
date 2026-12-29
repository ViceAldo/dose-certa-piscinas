# Firebase — Dose Certa Piscinas

Sistema de contas e histórico mês a mês.

## Estrutura de dados (Firestore)

```
users/{uid}
  pools/{poolId}            nome, volume, formato, tipo de cloro
    tests/{testId}          data, pH, alcalinidade, cloro livre, cianúrico,
                            dureza, cor da água, receita aplicada
```

## Segurança

- Login com Google (Firebase Auth).
- Regras em `firestore.rules`: cada usuário só lê/escreve os próprios dados.
- A `firebaseConfig` (apiKey etc.) é pública por natureza — quem protege os
  dados são as regras acima, não o sigilo da config.

## Configuração do projeto (console do Firebase)

1. Criar projeto `dose-certa-piscinas` (Analytics desligado).
2. Adicionar app da Web `</>` e copiar a `firebaseConfig`.
3. Authentication → ativar provedor Google.
4. Firestore Database → criar banco (modo produção) e publicar as regras
   de `firestore.rules`.
5. Authentication → Settings → Authorized domains: adicionar
   `vicealdo.github.io`.
