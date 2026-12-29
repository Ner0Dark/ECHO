import test from 'node:test';
import assert from 'node:assert/strict';
import {matches} from './matching.js';
const target = {title:'Céu Azul (Official Video)',artist:{name:'Teste'},duration:200};
const row = {title:'Ceu Azul', by:'Teste',duration:201};
test('prioriza título, artista e tempo, preserva diferenças e exclui título sem relação',()=>{
  const list = [ {...row,title:'Céu Azul (Cover)'}, {...row,by:'Outro'}, {...row,duration:270},
    {...row,title:'Azul'},row,{title:'Teste_Ceu_Azul.mp3',file:true} ].map((t,id)=>({...t,id}));
  assert.deepEqual(matches(list,'azul',target).map(r=>r.label),[
    'Provável correspondência','Título e artista coincidem','Versão diferente','Artista diferente','Duração diferente'
  ]);
});
test('busca geral aceita ordem diferente, sem duplicar fontes',()=>{
  const t = {...row,stream:'test'};
  assert.equal(matches([t,t],'teste azul ceu').length,1);
  assert.equal(matches([t],'céu verde').length,0);
});
test('não confirma gravações sem artista ou com remix',()=>{
  const t = [{id:1,title:'ceu azul'},{id:2,title:'ceu azul remix',by:'Teste'}];
  assert.deepEqual(matches(t,'',target).map(r=>r.score),[3,1]);
});
