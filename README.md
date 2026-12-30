# Echo • Discos

Na raiz do repositório, use Node 24 atualizado e execute `node vinyl/server.mjs`. Abra http://localhost:3000 ou, no Android e na TV na mesma rede privada, use o IP local do computador e a porta 3000. No Render, use o Dockerfile da raiz. Não são necessárias chaves para consultar o catálogo de metadados da Apple. Resultados dependem do país, do provedor e dos limites da API. Os links do YouTube abrem a busca oficial externa. O servidor não baixa gravações.

Abra uma capa para ver as faixas. Deslize para trocar de álbum ou use as setas, Enter, espaço e Esc. O botão + importa arquivos locais. A leitura das etiquetas e a reprodução dependem do formato e do navegador. Arquivos e favoritos ficam no armazenamento local de cada navegador. Não há sincronização entre dispositivos. Mantenha os originais. A limpeza dos dados do navegador remove as cópias. A versão local em arquivo HTML funciona sem servidor para ouvir as demos e importar arquivos, com persistência dependente das permissões locais do navegador.

O código anterior em client/ e server/ não integra a nova imagem de produção. O novo site não usa Supabase. Antes de substituir a implantação e excluir dados, confira o projeto, exporte banco e arquivos, valide a restauração numa cópia isolada e preserve a configuração do Render de forma segura. Não versione backups ou segredos.

Arte e faixas de demonstração originais geradas para este projeto. Ícones Lucide e jsmediatags distribuídos com licenças em vinyl/public/licenses.txt.

Para gerar o HTML portátil, execute `node vinyl/bundle.mjs` na raiz. Abra Echo.html no navegador.
