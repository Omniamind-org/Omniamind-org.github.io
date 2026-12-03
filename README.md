# omniamind-org.github.io

Site da Omniamind e páginas dos produtos, publicado pelo GitHub Pages em https://omniamind-org.github.io.

| Caminho | Página |
|---|---|
| `/` | Omniamind (página inicial) |
| `/aprendu/` | Aprendu (`/educai/` redireciona para cá) |
| `/obranexo/` | ObraNexo |
| `/obranexo/canvas/` | Business Model Canvas do ObraNexo (cópia de `obranexo/bmc/site/`) |
| `/ignis/` | Ignis |

HTML e CSS estáticos, sem etapa de build: o Pages publica o conteúdo da branch `main` como está.
O estilo comum fica em `assets/css/site.css`; cada página define a própria cor em `--accent` no `<body>`.

## Ver localmente

```
python3 -m http.server 8000
```

e abra http://localhost:8000.

## Novo produto

1. Copie a pasta de um produto (ex.: `ignis/`) com o novo nome.
2. Troque textos, logo e a cor em `--accent` / `--accent-soft`.
3. Adicione o card na seção **Produtos** de `index.html` e o link no menu de todas as páginas.
