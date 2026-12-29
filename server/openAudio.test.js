import test from 'node:test';
import assert from 'node:assert/strict';
import {registerOpenAudio,parseOpenverse,parseArchive} from './openAudio.js';
const cc0 = 'https://creativecommons.org/publicdomain/zero/1.0/';
test('Openverse exige licença e hosts conhecidos',()=>{
  const row = {license:'cc0',license_url:cc0,url:'https://upload.wikimedia.org/a.ogg',
    foreign_landing_url:'https://commons.wikimedia.org/wiki/A',duration:25000};
  assert.equal(parseOpenverse(row).duration,25);
  assert.equal(parseOpenverse({...row,license_url:''}),null);
  assert.equal(parseOpenverse({...row,url:'https://upload.wikimedia.org.example.org/a.mp3'}),null);
});
test('Archive exclui privados, registros restritos e licenças desconhecidas',()=>{
  const metadata = {mediatype:'audio',identifier:'demo',licenseurl:cc0};
  const files = [{name:'teste 1.mp3', length:'3:21'},{name:'outro.mp3',private:true}];
  const run = changes=>parseArchive('demo',{metadata:{...metadata,...changes},files});
  assert.equal(run().length,1);
  assert.equal(run()[0].duration,201);
  assert.equal(run({licenseurl:null}).length,0);
  assert.equal(run({'access-restricted-item':'true'}).length,0);
});

test('uma falha no Archive mantém resultados do Openverse',async t=>{
  t.mock.method(globalThis,'fetch',async url=>{
    if (!url.startsWith('https://api.openverse.org/')) throw new Error('offline');
    return Response.json({results:[{license:'cc0',license_url:cc0,title:'Demo',
      url:'https://upload.wikimedia.org/a.ogg',foreign_landing_url:'https://commons.wikimedia.org/wiki/A'}]});
  });
  let handler;
  registerOpenAudio({get:(_,fn)=>{handler=fn;}},async (_,fn)=>fn());
  let result;
  await handler({query:{q:'Demo'}},{json:r=>{result=r;}});
  assert.deepEqual(result.unavailable,['Internet Archive']);
  assert.equal(result.data[0].title,'Demo');
});
