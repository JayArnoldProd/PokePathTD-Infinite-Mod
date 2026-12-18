const [root,dir,out]=process.argv.slice(2);
const esbuild=require(root+'/node_modules/esbuild');
esbuild.buildSync({entryPoints:[dir+'/simulation.js'],bundle:true,format:'esm',target:'es2022',platform:'neutral',charset:'utf8',minify:true,legalComments:'none',outfile:out,logLevel:'error'});
