# ECHO — deploy Docker no Render

Este patch adiciona `Dockerfile` e `.dockerignore` à raiz do repositório. Ele pressupõe que o repositório tenha:
- `client/` com `package.json` e `package-lock.json`
- `server/` com `package.json`, `package-lock.json` e `index.js`
- a página Downloader e as rotas `/api/downloader/*` já aplicadas no projeto.

A imagem instala Node.js 22, Python, yt-dlp e FFmpeg. O Express serve também o build do Vite.

## 1. Aplicar os arquivos

Extraia `ECHO-RENDER-DOCKER-PATCH.zip` na raiz do repositório `echo-mvp` (a mesma pasta que contém `client/` e `server/`).

## 2. Testar localmente (opcional, recomendado)

Com Docker Desktop instalado e aberto, na raiz do projeto:

```powershell
docker build -t echo:docker .
docker run --rm -p 3001:3001 -e PORT=3001 -e ACCESS_CODE="SEU_CODIGO" echo:docker
```

Abra `http://localhost:3001`. O serviço usa o mesmo código de acesso configurado no ambiente.

Para testar a ferramenta dentro da imagem:

```powershell
docker run --rm echo:docker yt-dlp --version
docker run --rm echo:docker ffmpeg -version
```

## 3. Enviar para o GitHub

Na raiz do projeto:

```powershell
git status
git add Dockerfile .dockerignore
git commit -m "build: add Docker image with yt-dlp and ffmpeg"
git push origin main
```

Não adicione arquivos `.env` nem credenciais ao Git.

## 4. Configurar o Render

O serviço Docker precisa usar a raiz do repositório como contexto:

- Runtime / Language: `Docker`
- Branch: `main` (ou a branch que você publica)
- Root Directory: vazio (raiz do repositório)
- Dockerfile Path: `./Dockerfile`
- Docker Context: `.` (raiz do repositório)
- Docker Command: vazio (usar o CMD do Dockerfile)
- Health Check Path: `/` (o Express entrega o site nessa rota)

O Render documenta que serviços Docker são construídos a partir do Dockerfile do repositório e que o `CMD` do Dockerfile é usado quando não há Docker Command customizado.

**Se o seu serviço atual não permitir trocar o runtime Node para Docker**, crie um novo Web Service conectado ao mesmo repositório, selecione Docker e configure os campos acima. Teste a nova URL antes de trocar o domínio ou desativar o serviço antigo.

## 5. Variáveis de ambiente no Render

Mantenha/adapte as variáveis que o ECHO já utiliza:

- `YT_KEY` — chave da YouTube Data API usada pelo backend.
- `ACCESS_CODE` — defina um código forte; não deixe vazio se o site não for público.
- `SUPABASE_URL` — URL do projeto Supabase, se usar o cache.
- `SUPABASE_KEY` — chave de servidor usada pelo backend para o cache, se usar o cache.
- `VITE_SUPABASE_URL` — URL pública do projeto, usada no build do frontend.
- `VITE_SUPABASE_ANON_KEY` — chave publicável do Supabase, usada no build do frontend.

O Dockerfile declara `ARG` apenas para `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`, que são configurações destinadas ao frontend. **Nunca** passe `SUPABASE_KEY`, `YT_KEY`, `ACCESS_CODE`, Spotify Client Secret ou outra credencial privada como build argument; mantenha segredos somente como variáveis de runtime no Render.

`YTDLP_PATH` não precisa ser cadastrada: a imagem já define `/usr/local/bin/yt-dlp`.

Depois de salvar variáveis, faça deploy com build novo.

## 6. Observações importantes

- Supabase não instala nem hospeda yt-dlp; o executável precisa estar no container do Render.
- O download usa armazenamento temporário do container (`/tmp`). Não é uma biblioteca permanente; os arquivos temporários são apagados após o envio.
- A instalação de yt-dlp e FFmpeg resolve o erro `spawn yt-dlp ENOENT`, mas não garante que todo site seja compatível ou permita download.
- Spotify e Deezer continuam bloqueados para extração de áudio protegido, conforme a implementação atual.
- Mantenha `ACCESS_CODE` definido e não exponha chaves privadas no frontend.
