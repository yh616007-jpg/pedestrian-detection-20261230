// AI编写：浏览器适配；检测算法与浮点模型不变。
let py,manifest,session,current,readBytes=0,cachedBytes=0,expected=1,phase='',lastProgress=0;
const originalFetch=self.fetch.bind(self);
const hash=async bytes=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
function progress(force=false){if(!force&&performance.now()-lastProgress<100)return;lastProgress=performance.now();postMessage({type:'progress',bytes:readBytes,cached:cachedBytes,total:expected,phase});}
function status(text){phase=text;postMessage({type:'status',text});progress(true);}
// 统计实际读取的响应体，缓存命中单列，避免把缓存读取误称为网络下载。
self.fetch=async(input,options)=>{
 const response=await originalFetch(input,options);if(!response.ok)throw Error('资源读取失败：'+response.status+' '+String(input));
 if(!response.body)return response;
 const reader=response.body.getReader(),cached=response.headers.get('X-Local-Cache')==='HIT';
 const stream=new ReadableStream({async pull(controller){try{const {done,value}=await reader.read();if(done){controller.close();return;}readBytes+=value.byteLength;if(cached)cachedBytes+=value.byteLength;progress();controller.enqueue(value);}catch(e){controller.error(e);}},cancel(){return reader.cancel();}});
 const headers=new Headers(response.headers);headers.delete('content-encoding');headers.delete('content-length');
 return new Response(stream,{status:response.status,headers});
};
async function parts(entries,label){
 const result=new Array(entries.length);let next=0,done=0;
 async function download(){while(next<entries.length){const i=next++,entry=entries[i],data=await(await fetch(entry.url)).arrayBuffer();if(data.byteLength!==entry.bytes||await hash(data)!==entry.sha256)throw Error(label+'分片校验失败');result[i]=new Uint8Array(data);status(`${label} ${++done}/${entries.length}`);}}
 await Promise.all(Array.from({length:Math.min(3,entries.length)},download));return result;
}
function join(parts,size){const bytes=new Uint8Array(size||parts.reduce((n,p)=>n+p.length,0));let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}return bytes;}
async function init(){
 if(py)return;
 status('初始化Python与NumPy');
 importScripts('vendor/pyodide/pyodide.js');
 py=await loadPyodide({indexURL:'vendor/pyodide/'});await py.loadPackage(['numpy']);
 const info=await(await fetch('vendor/pyodide/opencv-parts.json')).json();
 const wheel=join(await parts(info.parts,'加载OpenCV'));
 if(await hash(wheel)!==info.sha256)throw Error('OpenCV整体校验失败');
 status('初始化OpenCV');py.unpackArchive(wheel,'zip',{extractDir:'/lib/python3.12/site-packages'});
 for(const name of ['geometry.py','historical.py','enhancement.py','browser_detect.py'])py.FS.writeFile('/'+name,await(await fetch(name)).text());
 py.runPython("import sys;sys.path.insert(0,'/');from browser_detect import *");
}
async function getSession(model){
 if(session&&current===model)return session;
 if(!self.ort){status('初始化YOLO运行组件');importScripts('vendor/ort/ort.wasm.min.js');ort.env.wasm.wasmPaths=new URL('vendor/ort/',self.location.href).href;ort.env.wasm.numThreads=1;}
 if(session){await session.release();session=null;}
 const entry=manifest[model],bytes=join(await parts(entry.chunks,'加载模型'),entry.bytes);
 if(await hash(bytes)!==entry.sha256)throw Error('模型整体校验失败');
 status('准备YOLO推理会话');session=await ort.InferenceSession.create(bytes,{executionProviders:['wasm'],graphOptimizationLevel:'all'});current=model;return session;
}
self.onmessage=async({data})=>{
 try{
  const started=performance.now();readBytes=0;cachedBytes=0;
  const budget=await(await fetch('runtime-budget.json')).json();
  expected=(py?0:budget.hogBytes)+(data.detector==='hog'?16000:current===data.detector?0:budget[data.detector+'ModelBytes']+(self.ort?0:budget.ortBytes));
  manifest=manifest||await(await fetch('models/manifest.json')).json();
  await init();
  const digest=await hash(data.bytes),sealed=await(await fetch('sealed-test-hashes.json')).json();
  if(sealed.includes(digest))throw Error('此图属于封存正式测试集，请换用自己的图片或验证样例');
  py.FS.writeFile('/input.bin',new Uint8Array(data.bytes));py.globals.set('method',data.method);py.globals.set('detector',data.detector);
  status('读取图片并执行亮度处理');const meta=JSON.parse(py.runPython('prepare(method, detector)'));let result;
  if(data.detector==='hog'){
   const vector=await(await fetch('models/hog_candidate.npy')).arrayBuffer();if(await hash(vector)!==manifest.hog_candidate.sha256)throw Error('HOG权重校验失败');py.FS.writeFile('/hog.npy',new Uint8Array(vector));
   status('HOG多尺度整图搜索');postMessage({type:'ready'});result=JSON.parse(py.runPython('run_hog()'));
  }else{
   const model=await getSession(data.detector);status('YOLO真实推理');postMessage({type:'ready'});
   const input=py.FS.readFile('/tensor.bin'),tensor=new ort.Tensor('float32',new Float32Array(input.buffer.slice(input.byteOffset,input.byteOffset+input.byteLength)),meta.shape);
   const start=performance.now(),outputs=await model.run({[model.inputNames[0]]:tensor}),out=outputs[model.outputNames[0]];
   py.FS.writeFile('/output.bin',new Uint8Array(out.data.buffer,out.data.byteOffset,out.data.byteLength));py.globals.set('output_shape',py.toPy(out.dims));result=JSON.parse(py.runPython('post_yolo(output_shape, detector)'));result.seconds=(performance.now()-start)/1000;
  }
  progress(true);const original=py.FS.readFile('/original.png'),processed=py.FS.readFile('/processed.png');
  postMessage({type:'result',...meta,...result,original,processed,model:data.detector,method:data.method,sha256:digest,totalSeconds:(performance.now()-started)/1000,resourceBytes:readBytes,cachedBytes,runtime:'OpenCV 4.10.0 / ORT Web 1.20.1 · WASM CPU'});
 }catch(e){const raw=String(e.message||e);console.error(raw);const expectedError=raw.includes('ValueError:')||raw.includes('封存');postMessage({type:'error',text:raw.includes('ValueError:')?raw.split('ValueError:').pop().trim():raw,fatal:!expectedError});}
};
