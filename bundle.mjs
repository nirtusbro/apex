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
// Include the room thumbnails in the offline build too.
const style=read('style.css').replace(/url\("\.\/(previews\/[a-z-]+\.webp)"\)/g,(_,p)=>'url("'+inline(p,'image/webp')+'")');
// A single file has no manifest or service worker beside it, so it cannot be installed.
const html=read('index.html').replace('<link rel="manifest" href="./manifest.webmanifest">','').replace(/<script type="importmap">.*<\/script>/,'').replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+style+'</style>').replace('<script type="module" src="./js/main.js"></script>',()=>'<!--\n'+read('LICENSE.txt')+'\n'+read('lib/three-LICENSE.txt')+'\n-->\n<script type="module">'+script+'</script>');
fs.writeFileSync(process.argv[2]||'Apex-Drifters.html',html);
console.log('Standalone build',html.length);

