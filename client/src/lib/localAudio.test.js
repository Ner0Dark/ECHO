import test from 'node:test';
import assert from 'node:assert/strict';
import { audioId, scanAudio } from './localAudio.js';

const audio = (name, size = 100, lastModified = 11000) => new File([new Uint8Array(size)],name,{lastModified});
const entry = file => ({kind:'file',name:file.name,getFile:async () => file});
const dir = items => ({values:async function* () { yield* items; }});

test('só lê áudios da pasta escolhida e ignora arquivos vazios e parciais', async () => {
  const a = audio('voz.MP3');
  const skip = () => { throw new Error('arquivo indevido'); };
  const d = dir([entry(a),entry(audio('sem-som.ogg',0)),{kind:'directory',name:'sub.mp3',getFile:skip},
    ...['foto.jpg','letra.txt','teste.wav.crdownload','incompleto.mp3.part','.temp.flac'].map(name => ({name,kind:'file',getFile:skip}))]);
  const r = await scanAudio(d,new Set(),new Set(),20000);
  assert.deepEqual(r.additions,[[audioId(a),a]]);
});
test('novos downloads devem estar estáveis antes da cópia', async () => {
  const d = dir([entry(audio('voz.wav'))]);
  const first = await scanAudio(d,new Set(),new Set(),12000);
  assert.equal(first.additions.length,0);
  const second = await scanAudio(d,new Set(),first.seen,14000);
  assert.equal(second.additions.length,1);
  const growing = await scanAudio(dir([entry(audio('voz.wav',120,13000))]),new Set(),first.seen,14000);
  assert.equal(growing.additions.length,0);
});
test('não duplica arquivos já importados nem recupera removidos', async () => {
  const files=['a.flac','b.m4a','c.opus'].map(n=>audio(n));
  const r=await scanAudio(dir(files.map(entry)),new Set(files.slice(0,2).map(audioId)),new Set(),20000);
  assert.deepEqual(r.additions.map(a=>a[1].name),['c.opus']);
});
test('ignora arquivo que sumiu entre a lista e a leitura e respeita desconexão',async()=>{
  const d = dir([{kind:'file',name:'apagado.mp3',getFile:async()=>{throw new DOMException('','NotFoundError');}},entry(audio('ok.wav'))]);
  assert.equal((await scanAudio(d,new Set(),new Set(),20000)).additions.length,1);
  assert.equal((await scanAudio(d,new Set(),new Set(),20000,()=>false)).additions.length,0);
});
