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

## Como adicionar um projeto (projetos.json)
No GitHub, abra `projetos.json`, clique no lápis, copie o bloco abaixo para depois do último projeto
(com uma vírgula antes), edite e clique em "Commit changes".

```json
{
  "titulo": "Nome do projeto",
  "cliente": "Estúdio",
  "cor": "#dddddd",
  "capa": "assets/uploads/capa.jpg",
  "descricao": "Texto do case.",
  "premios": [{ "titulo": "Prêmio 2026", "detalhe": "1x Silver" }],
  "papel": "O que você fez.",
  "equipe": "Quem participou.",
  "midia": [
    { "url": "assets/uploads/imagem.jpg" },
    { "url": "assets/uploads/animacao.gif", "largura": "metade" },
    { "url": "assets/uploads/video.mp4", "largura": "metade" },
    { "url": "https://vimeo.com/ID-DO-VIDEO" },
    { "url": "https://www.youtube.com/watch?v=ID-DO-VIDEO" }
  ],
  "link_projeto": "",
  "link_repositorio": ""
}
```

- Só `titulo` é obrigatório. O que ficar vazio ou faltar não aparece.
- `largura`: `inteira` (padrão), `metade` ou `terco`.
- `proporcao`: `16:9` (padrão), `auto` (sem cortar), `1:1`, `4:5`, `9:16`.
- `"som": true` mostra os controles e o áudio de um vídeo mp4/webm (sem isso ele toca mudo em loop).
- Envie as mídias para `assets/uploads` (Add file > Upload files). Nomes sem espaço nem acento;
  maiúsculas e minúsculas fazem diferença.

## Playground (playground.json)
Funciona como o projetos.json: cada peça é um item da lista. Envie o arquivo para `assets/uploads` e escreva o caminho em `"url"`.

```json
{ "url": "assets/uploads/peca.jpg", "altura": 386 },
{ "url": "assets/uploads/peca.gif", "proporcao": "auto" },
{ "url": "assets/uploads/peca.mp4", "altura": 311 },
{ "url": "https://vimeo.com/ID-DO-VIDEO" }
```

A ordem da lista é a ordem no site. Dá para adicionar quantas peças quiser.
