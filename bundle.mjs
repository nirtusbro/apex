// Optional single-file build. npm install --no-save rolldown
import fs from 'node:fs';
import path from 'node:path';
const {rolldown}=await import(process.env.BUNDLER || 'rolldown');
const read=p=>fs.readFileSync('dist/'+p,'utf8');
const inline=(p,type)=>'data:'+type+';base64,'+fs.readFileSync('dist/'+p).toString('base64');
const bundle=await rolldown({input:'dist/js/main.js',resolve:{alias:{three:path.resolve('dist/lib/three.module.js')}},plugins:[{name:'offline',transform(s,id){
 if(id.endsWith('Audio.js'))return s.replace("'audio/skid.ogg'",JSON.stringify(inline('audio/skid.ogg','audio/ogg')));
}}]});
const built=await bundle.generate({format:'es',minify:true,codeSplitting:false});
const script=built.output[0].code.replace(/<\/script/gi,'<\\/script');
const html=read('index.html').replace(/<script type="importmap">.*<\/script>/,'').replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+read('style.css')+'</style>').replace('<script type="module" src="./js/main.js"></script>',()=>'<!--\n'+read('LICENSE.txt')+'\n'+read('lib/three-LICENSE.txt')+'\n-->\n<script type="module">'+script+'</script>');
fs.writeFileSync(process.argv[2]||'Apex-Daily.html',html);
console.log('Standalone build',html.length);

