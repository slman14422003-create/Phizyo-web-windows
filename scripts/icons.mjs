import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const sharp=require(require.resolve('sharp',{paths:[process.cwd(),process.env.TOOLS_DIR||'/opt/npm-tools/node_modules']}));
const size=512,inner=Math.round(size*.8),pad=Math.round((size-inner)/2);
const buf=await sharp('icon-512.png').resize(inner,inner).extend({top:pad,bottom:size-inner-pad,left:pad,right:size-inner-pad,background:'#2A1B13'}).png().toBuffer();
await sharp(buf).toFile('icon-maskable-512.png');
