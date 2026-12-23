# Portfolio — Camila Izumi

Site estático (HTML, CSS e JS, sem build) com painel de conteúdo (Sveltia CMS) em `/admin`.

## Ver no computador
Na pasta do projeto: `python3 -m http.server 8000` e abra http://localhost:8000
(abrir o index.html com duplo clique não funciona).

## Editar no computador (sem conta)
1. Use Chrome ou Edge e abra http://localhost:8000/admin/index.html
2. A pasta precisa ser um repositório git (rode `git init` uma vez).
3. Clique em "Work with Local Repository" e escolha a pasta do projeto.
4. Salve. As alterações vão direto para `content/site.json` e `assets/uploads/`.

## Publicar e editar online
1. Crie um repositório no GitHub e envie esta pasta.
2. Troque `SEU-USUARIO/portfolio` em `admin/config.yml`.
3. Conecte o repositório a um host estático (Netlify, Cloudflare Pages, Vercel ou GitHub Pages).
4. Abra `seusite/admin/`, clique em "Sign In with Token" e siga o link para gerar o token.

## Como colocar conteúdo (no painel)
- **Projeto:** Conteúdo > Portfolio > Projetos. Preencha título, endereço, capa e textos. Arraste para reordenar.
- **Capas:** "Capa na Home" e "Capa dentro do case" aceitam imagem, GIF ou vídeo.
- **Galeria:** adicione blocos (largura total, dupla ou trio) e escolha a proporção. "Original" não corta a mídia.
- **Playground:** adicione peças; marque "proporção original" para não cortar.
- **Retrato e links:** em About.
- Clique em **Save** ao terminar.

## Formatos
- Imagens: JPG, PNG, WebP ou GIF. Procure ficar abaixo de 1 MB.
- Vídeos: MP4 (H.264) funciona em qualquer navegador. Ficam mudos e em loop, a menos que marque "com som".
- Vídeos ou GIFs pesados (acima de ~10 MB): converta GIF para MP4, ou use um link do Vimeo/YouTube num bloco.
