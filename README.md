# omniamind-org.github.io

Site da Omniamind e páginas dos produtos, publicado pelo GitHub Pages em https://omniamind-org.github.io.

| Caminho | Página |
|---|---|
| `/` | Omniamind (página inicial) |
| `/aprendu/` | Aprendu (`/educai/` redireciona para cá) |
| `/obranexo/` | ObraNexo |
| `/obranexo/canvas/` | Business Model Canvas do ObraNexo (cópia de `obranexo/bmc/site/`) |
| `/ignis/` | Ignis |
| `/viravoce/` | Vira Você (os botões levam a https://viravoce.com) |

HTML e CSS estáticos, sem etapa de build: o Pages publica o conteúdo da branch `main` como está.
O estilo comum fica em `assets/css/site.css` (tema escuro de rede neural, com modo claro em `html[data-theme="light"]`) e a animação dos neurônios em `assets/js/neural.js`;
cada página define as próprias cores em `--accent-d` (modo escuro) e `--accent-l` (modo claro) no `<body>` e as cores da rede no `data-colors` do `<canvas class="neural">`.

## Ver localmente

```
python3 -m http.server 8000
```

e abra http://localhost:8000.

## Novo produto

1. Copie a pasta de um produto (ex.: `ignis/`) com o novo nome.
2. Troque textos, logo, a cor em `--accent` e as cores da rede em `data-colors`.
3. Adicione o card na seção **Produtos** de `index.html` e o link no menu de todas as páginas.
