// 常青公寓（最早那版手写场景）的开发工程：Vite 的根是 src/，入口为 src/index.html。
// 仓库根目录只放收藏页入口 目录.html，不放开发入口。开发构建写 临时产物/，不进仓库。
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src',
  build: {
    outDir: '../临时产物/build/changqing-apartment',
    emptyOutDir: true,
  },
});
