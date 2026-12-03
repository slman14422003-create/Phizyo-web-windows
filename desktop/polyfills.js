/* Small runtime polyfills for Chromium 108 (Electron 22, Windows 7/8/8.1). Desktop build only. */
(function(){
  var A=Array.prototype;
  function def(o,n,f){if(!o[n])Object.defineProperty(o,n,{value:f,writable:true,configurable:true})}
  def(A,'toSorted',function(c){return this.slice().sort(c)});
  def(A,'toReversed',function(){return this.slice().reverse()});
  def(A,'toSpliced',function(){var a=this.slice();A.splice.apply(a,arguments);return a});
  def(A,'with',function(i,v){var a=this.slice();i=i<0?a.length+i:i;if(i<0||i>=a.length)throw new RangeError('Invalid index');a[i]=v;return a});
  if(!Object.groupBy)Object.groupBy=function(it,f){var o=Object.create(null),i=0;for(var x of it){var k=f(x,i++);(o[k]||(o[k]=[])).push(x)}return o};
  if(!Map.groupBy)Map.groupBy=function(it,f){var m=new Map(),i=0;for(var x of it){var k=f(x,i++);if(!m.has(k))m.set(k,[]);m.get(k).push(x)}return m};
  if(!Promise.withResolvers)Promise.withResolvers=function(){var r={};r.promise=new Promise(function(a,b){r.resolve=a;r.reject=b});return r};
})();
