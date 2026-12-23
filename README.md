# Portfolio — Camila Izumi

Site: https://camilaizumii-cmyk.github.io/portofolio/

## Onde colocar imagens e vídeos

**Tudo vai na pasta [`assets/uploads`](assets/uploads).** Depois você escreve o caminho no arquivo certo, por exemplo `assets/uploads/foto.jpg`.

1. Entre em `assets`, depois em `uploads`.
2. **Add file → Upload files**, arraste os arquivos e clique em **Commit changes**.

## O que você edita

| Onde | O que vai ali |
|---|---|
| [`assets/uploads`](assets/uploads) | Suas imagens, GIFs e vídeos |
| [`projetos.json`](projetos.json) | Os trabalhos: título, capa, textos, mídias do case e links |
| [`playground.json`](playground.json) | As peças do Playground |
| [`content/site.json`](content/site.json) | Nome, e-mail, bio, foto 3x4, "Who I am", prêmios, experiência, formação e links |

## O que não precisa mexer

| Onde | Para que serve |
|---|---|
| `index.html` | A base da página |
| `css` | Visual: cores, tamanhos, espaçamentos e animações |
| `js` | Funcionamento do site |
| `admin` | Painel de edição (`/admin/`) |
| `assets/fonts` | A fonte Inter |

## Como editar um arquivo

Abra o arquivo, clique no **lápis**, edite e clique em **Commit changes**. O site atualiza em alguns minutos.

## Exemplos para copiar

Mídias de um case (dentro de `"midia"`, em `projetos.json`):

```json
{ "url": "assets/uploads/imagem.jpg" },
{ "url": "assets/uploads/esquerda.gif", "largura": "metade" },
{ "url": "assets/uploads/direita.mp4", "largura": "metade" },
{ "url": "https://vimeo.com/NUMERO-DO-VIDEO" }
```

Capa de um projeto:

```json
"capa": "assets/uploads/capa.jpg",
```

Peça do Playground (dentro de `"playground"`):

```json
{ "url": "assets/uploads/peca.jpg" }
```

No Playground, todas as mídias têm a mesma largura e a altura segue a proporção do arquivo.

Vídeo na capa: `"capa": "assets/uploads/capa.mp4",` (ele toca mudo, em loop).

Foto 3x4 (em `content/site.json`):

```json
"portrait": "assets/uploads/retrato.jpg",
```

## Cuidados

- Nomes de arquivo sem espaço nem acento. Maiúsculas e minúsculas fazem diferença.
- Cada arquivo pode ter até 25 MB no envio pelo navegador. Prefira imagens até 1 MB e vídeos até 10 MB.
- Entre um item e outro vai uma vírgula; depois do último, não.
