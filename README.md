# 复杂交通场景行人检测

GitHub Pages部署专用，静态资源位于public，工作流位于.github/workflows/pages.yml。
已通过GitHub Actions发布： https://yh616007-jpg.github.io/pedestrian-detection-20261230/

仓库Settings / Pages的Source为GitHub Actions，推送main可更新站点。
研究展示与120图补充验证分开呈现，首页为轻量导航。

浏览器内真实HOG/YOLO推理与LAB增强，不依赖chatgpt.site，也不依赖作者电脑开机。包含模型、浏览器组件和验证样例；不发布课程报告或个人身份信息。HOG为课程主方法，YOLO为对照与扩展。图片仅在访问者浏览器处理，不上传服务器。

支持进度、结果坐标CSV/JSON、10图批量、当前模型离线缓存及缓存清除。冷启动体积见public/runtime-budget.json；检测参数与浮点权重保持不变。网页结果不替代正式200图AP50。

原正式200图研究归档与最新120图验证候选分开展示，不重新训练、不更改冻结结果。新增浏览器适配及发布脚本为AI生成，既有代码来源记录不变。公开站点资源会在公开仓库中可见。

参考：https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
