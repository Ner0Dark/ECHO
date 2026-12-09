# ECHO Downloader

## O que foi adicionado
- Nova página `/downloader` integrada à sidebar e à navegação mobile.
- API Express para analisar links e baixar áudio MP3 ou vídeo MP4 com yt-dlp.
- Seleção de qualidade de vídeo: melhor disponível, até 1080p, 720p ou 480p.
- Acesso protegido pelo mesmo `ACCESS_CODE` do restante da API.

## Limites de integração
- YouTube, SoundCloud e outros extractors compatíveis com yt-dlp podem funcionar para conteúdos que o usuário tem direito/permissão para baixar.
- Spotify e Deezer são tratados como fontes de pesquisa/metadados, não como origem para extrair áudio protegido por assinatura/streaming.
- Conteúdos do próprio ECHO podem ser baixados por URL quando o arquivo estiver acessível e o yt-dlp conseguir reconhecer a URL. Para arquivos privados do Supabase, implemente uma rota autenticada com URL assinada em vez de expor o bucket.

## Dependências no servidor
Node.js 20+ (compatível com a versão do projeto), Python 3.10+ recomendado, yt-dlp e FFmpeg.

### Windows (PowerShell)
```powershell
winget install Python.Python.3.12
winget install Gyan.FFmpeg
py -m pip install -U yt-dlp
```
Feche e reabra o terminal após instalar para atualizar o PATH.

### Linux
```bash
python3 -m pip install -U yt-dlp
sudo apt update && sudo apt install -y ffmpeg
```

## Rodar localmente
Terminal 1:
```bash
cd server
npm install
npm run dev
```
Terminal 2:
```bash
cd client
npm install
npm run dev
```
O Vite deve abrir o frontend na porta indicada no terminal. A API local usa `http://localhost:3001`.

Se o comando `yt-dlp` não for encontrado no Windows, configure `YTDLP_PATH` no `server/.env` com o caminho completo do executável, por exemplo:
```env
YTDLP_PATH=C:\Users\SEU_USUARIO\AppData\Roaming\Python\Python312\Scripts\yt-dlp.exe
```

## Publicação
O ambiente de hospedagem também precisa ter yt-dlp e FFmpeg instalados. Instalar apenas as dependências npm não é suficiente. Configure `YTDLP_PATH` se necessário. O processo de download mantém o arquivo temporário no servidor até o envio ao navegador e limita cada arquivo a 500 MB.

## Segurança e uso
Use apenas conteúdo próprio, licenciado ou cujo download esteja autorizado. Não use a ferramenta para contornar DRM, paywalls, autenticação ou restrições técnicas. O endpoint rejeita links Spotify/Deezer para extração de áudio protegido. Não exponha `ACCESS_CODE`, chaves Supabase ou outras variáveis privadas no frontend.
