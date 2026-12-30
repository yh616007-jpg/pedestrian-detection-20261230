// AI编写：统一导航，不包含个人身份信息。
const header=document.getElementById('site-header');
if(header){const page=location.pathname.split('/').pop()||'index.html';header.outerHTML=`<header class="site-nav"><div class="wrap"><a class="site-name" href="index.html">复杂交通场景行人检测</a><nav class="site-links" aria-label="网站导航">${[['upload.html','上传检测'],['index.html','首页'],['research.html','研究展示'],['finetune.html','验证对比']].map(([url,label])=>`<a href="${url}" ${page===url?'aria-current="page"':''}>${label}</a>`).join('')}</nav></div></header>`;}
if(!document.querySelector('.site-footer')){const footer=document.createElement('footer');footer.className='site-footer';footer.textContent='图像处理课程研究 · HOG＋SVM主方法与YOLO对照 · 交互演示不替代正式实验';document.body.append(footer);}
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
