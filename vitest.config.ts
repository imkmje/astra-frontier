import { configDefaults, defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

// 보조 작업용 사본(.claude/worktrees)의 시험은 함께 돌리지 않는다
export default mergeConfig(viteConfig, defineConfig({
  test: { exclude: [...configDefaults.exclude, '.claude/**'] },
}));
