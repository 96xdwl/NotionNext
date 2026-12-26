/* eslint-disable react/no-unknown-property */
import { themeConsoleStyle } from '@/lib/themeConsoleStyle'
import { siteConfig } from '@/lib/config'
import CONFIG from './config'

/**
 * 这里的css样式只对当前主题生效
 * 主题客制化css
 * @returns
 */
const Style = () => {
  // 从配置中获取主题色，如果没有配置则使用默认值 #928CEE
  const legacyThemeColor = siteConfig('HEXO_THEME_COLOR', '#928CEE', CONFIG)
  const primary = siteConfig('HEXO_COLOR_PRIMARY', legacyThemeColor, CONFIG)
  const primaryDark = siteConfig('HEXO_COLOR_PRIMARY_DARK', primary, CONFIG)
  const background = siteConfig('HEXO_COLOR_BG', '#f5f5f5', CONFIG)
  const backgroundDark = siteConfig('HEXO_COLOR_BG_DARK', '#000000', CONFIG)
  const surface = siteConfig('HEXO_COLOR_CARD', '#ffffff', CONFIG)
  const surfaceDark = siteConfig('HEXO_COLOR_CARD_DARK', '#101414', CONFIG)
  const title = siteConfig('HEXO_COLOR_TITLE', '#4b5563', CONFIG)
  const titleDark = siteConfig('HEXO_COLOR_TITLE_DARK', '#f3f4f6', CONFIG)
  const text = siteConfig('HEXO_COLOR_TEXT', '#374151', CONFIG)
  const textDark = siteConfig('HEXO_COLOR_TEXT_DARK', '#d1d5db', CONFIG)
  const textSecondary = siteConfig('HEXO_COLOR_TEXT_SECONDARY', '#9ca3af', CONFIG)
  const textSecondaryDark = siteConfig('HEXO_COLOR_TEXT_SECONDARY_DARK', '#6b7280', CONFIG)
  const border = siteConfig('HEXO_COLOR_BORDER', '#e5e7eb', CONFIG)
  const borderDark = siteConfig('HEXO_COLOR_BORDER_DARK', '#000000', CONFIG)

  return (
    <style jsx global>{`
      #theme-hexo {
        --hexo-color-primary-light: ${primary};
        --hexo-color-primary-dark: ${primaryDark};
        --hexo-color-bg-light: ${background};
        --hexo-color-bg-dark: ${backgroundDark};
        --hexo-color-card-light: ${surface};
        --hexo-color-card-dark: ${surfaceDark};
        --hexo-color-title-light: ${title};
        --hexo-color-title-dark: ${titleDark};
        --hexo-color-text-light: ${text};
        --hexo-color-text-dark: ${textDark};
        --hexo-color-text-secondary-light: ${textSecondary};
        --hexo-color-text-secondary-dark: ${textSecondaryDark};
        --hexo-color-border-light: ${border};
        --hexo-color-border-dark: ${borderDark};
        --theme-color: var(--hexo-color-primary-light);
        --hexo-color-bg: var(--hexo-color-bg-light);
        --hexo-color-card: var(--hexo-color-card-light);
        --hexo-color-title: var(--hexo-color-title-light);
        --hexo-color-text: var(--hexo-color-text-light);
        --hexo-color-text-secondary: var(--hexo-color-text-secondary-light);
        --hexo-color-border: var(--hexo-color-border-light);
      }

      .dark #theme-hexo {
        --theme-color: var(--hexo-color-primary-dark);
        --hexo-color-bg: var(--hexo-color-bg-dark);
        --hexo-color-card: var(--hexo-color-card-dark);
        --hexo-color-title: var(--hexo-color-title-dark);
        --hexo-color-text: var(--hexo-color-text-dark);
        --hexo-color-text-secondary: var(--hexo-color-text-secondary-dark);
        --hexo-color-border: var(--hexo-color-border-dark);
      }

      #theme-hexo,
      #theme-hexo .bg-hexo-background-gray {
        background-color: var(--hexo-color-bg);
      }

      #theme-hexo #blog-post-card,
      #theme-hexo .card,
      #theme-hexo #announcement-wrapper,
      #theme-hexo .article {
        background-color: var(--hexo-color-card);
        border-color: var(--hexo-color-border);
      }

      #theme-hexo #blog-post-card h2 .menu-link {
        color: var(--hexo-color-title);
      }

      #theme-hexo #blog-post-card main,
      #theme-hexo #blog-post-card p {
        color: var(--hexo-color-text);
      }

      #theme-hexo #blog-post-card .text-gray-400 {
        color: var(--hexo-color-text-secondary);
      }

      /*  菜单下划线动画（只用于单行场景：导航项、分类、日期等） */
      #theme-hexo .menu-link {
        text-decoration: none;
        background-image: linear-gradient(
          var(--theme-color),
          var(--theme-color)
        );
        background-repeat: no-repeat;
        background-position: bottom center;
        background-size: 0 2px;
        transition: background-size 100ms ease-in-out;
      }

      #theme-hexo .menu-link:hover {
        background-size: 100% 2px;
        color: var(--theme-color);
      }

      /**
       * 文章标题（line-clamp 限制行数，可能折成两行）改用原生 text-decoration 画下划线。
       *
       * 渐变背景的方案在标题折行时会失效：span 是 inline 元素，标题折成两行后 inline 盒被拆成
       * 两个行盒（实测 440×35 与 48×35），背景只会铺一次，于是第一行的线不满宽、第二行完全没有线。
       * text-decoration 由浏览器逐行盒绘制，两行都能盖到；用 text-decoration-color 做淡入。
       */
      #theme-hexo a[class*='line-clamp-'] .menu-link,
      #theme-hexo #blog-post-card h2 .menu-link {
        background-image: none;
        text-decoration: underline;
        text-decoration-color: transparent;
        text-decoration-thickness: 2px;
        text-underline-offset: 4px;
        transition: text-decoration-color 120ms ease-in-out;
      }

      /**
       * line-clamp 容器是 overflow: hidden，最后一行标题的下划线正好压在内容盒底边，
       * 下半截被裁掉，于是同一张卡上第一行是 2px、最后一行只剩 1px（肉眼就是粗细不一致）。
       * 留 2px 底部内边距把线完整露出来，文字位置不变。
       */
      #theme-hexo a[class*='line-clamp-'] {
        padding-bottom: 2px;
      }

      #theme-hexo a[class*='line-clamp-'] .menu-link:hover,
      #theme-hexo #blog-post-card h2:hover .menu-link {
        text-decoration-color: var(--theme-color);
        color: var(--theme-color);
      }

      /* 文章列表中标题行悬浮时的文字颜色 */
      #theme-hexo h2:hover .menu-link {
        color: var(--theme-color) !important;
      }
      .dark #theme-hexo h2:hover .menu-link {
        color: var(--theme-color) !important;
      }

      /* 下拉菜单悬浮背景色 */
      #theme-hexo li[class*='hover:bg-indigo-500']:hover {
        background-color: var(--theme-color) !important;
      }

      /* tag标签悬浮背景色 */
      #theme-hexo a[class*='hover:bg-indigo-400']:hover {
        background-color: var(--theme-color) !important;
      }

      /* 社交按钮悬浮颜色 */
      #theme-hexo i[class*='hover:text-indigo-600']:hover {
        color: var(--theme-color) !important;
      }
      .dark #theme-hexo i[class*='dark:hover:text-indigo-400']:hover {
        color: var(--theme-color) !important;
      }

      /* MenuGroup 悬浮颜色 */
      #theme-hexo #nav div[class*='hover:text-indigo-600']:hover {
        color: var(--theme-color) !important;
      }
      .dark #theme-hexo #nav div[class*='dark:hover:text-indigo-400']:hover {
        color: var(--theme-color) !important;
      }

      /* 最新发布文章悬浮颜色 */
      #theme-hexo div[class*='hover:text-indigo-600']:hover,
      #theme-hexo div[class*='hover:text-indigo-400']:hover {
        color: var(--theme-color) !important;
      }

      /* 分页组件颜色 */
      #theme-hexo .text-indigo-400 {
        color: var(--theme-color) !important;
      }
      #theme-hexo .border-indigo-400 {
        border-color: var(--theme-color) !important;
      }
      #theme-hexo a[class*='hover:bg-indigo-400']:hover {
        background-color: var(--theme-color) !important;
        color: white !important;
      }
      /* 移动设备下，搜索组件中选中分类的高亮背景色 */
      #theme-hexo div[class*='hover:bg-indigo-400']:hover {
        background-color: var(--theme-color) !important;
      }
      #theme-hexo .hover\:bg-indigo-400:hover {
        background-color: var(--theme-color) !important;
      }
      #theme-hexo .bg-indigo-400 {
        background-color: var(--theme-color) !important;
      }
      #theme-hexo a[class*='hover:bg-indigo-600']:hover {
        background-color: var(--theme-color) !important;
        color: white !important;
      }

      /* 右下角悬浮按钮背景色 */
      #theme-hexo .bg-indigo-500 {
        background-color: var(--theme-color) !important;
      }
      .dark #theme-hexo .dark\:bg-indigo-500 {
        background-color: var(--theme-color) !important;
      }

      // 移动设备菜单栏选中背景色
      #theme-hexo div[class*='hover:bg-indigo-500']:hover {
        background-color: var(--theme-color) !important;
      }

      /* 文章浏览进度条颜色 */
      #theme-hexo .bg-indigo-600 {
        background-color: var(--theme-color) !important;
      }
      /* 当前浏览位置标题高亮颜色 */
      #theme-hexo .border-indigo-800 {
        border-color: var(--theme-color) !important;
      }
      #theme-hexo .text-indigo-800 {
        color: var(--theme-color) !important;
      }
      .dark #theme-hexo .dark\:text-indigo-400 {
        color: var(--theme-color) !important;
      }
      .dark #theme-hexo .dark\:border-indigo-400 {
        border-color: var(--theme-color) !important;
      }
      .dark #theme-hexo .dark\:border-white {
        border-color: var(--theme-color) !important;
      }
      /* 目录项悬浮时的字体颜色 */
      #theme-hexo a[class*='hover:text-indigo-800']:hover {
        color: var(--theme-color) !important;
      }
      /* 深色模式下目录项的默认文字颜色和边框线颜色 */
      .dark #theme-hexo .catalog-item {
        color: white !important;
        border-color: white !important;
      }
      .dark #theme-hexo .catalog-item:hover {
        color: var(--theme-color) !important;
      }
      /* 深色模式下当前高亮标题的边框线颜色 */
      .dark #theme-hexo .catalog-item.font-bold {
        border-color: var(--theme-color) !important;
      }

      /* 文章底部版权声明组件左侧边框线颜色 */
      #theme-hexo .border-indigo-500 {
        border-color: var(--theme-color) !important;
      }

      /* 归档页面文章列表项悬浮时左侧边框线颜色 */
      #theme-hexo li[class*='hover:border-indigo-500']:hover {
        border-color: var(--theme-color) !important;
      }

      /* 自定义右键菜单悬浮高亮颜色 */
      #theme-hexo .hover\:bg-blue-600:hover {
        background-color: var(--theme-color) !important;
      }
      .dark #theme-hexo li[class*='dark:hover:border-indigo-300']:hover {
        border-color: var(--theme-color) !important;
      }
      /* 深色模式下，归档页面文章列表项默认状态左侧边框线颜色 */
      .dark #theme-hexo li[class*='dark:border-indigo-400'] {
        border-color: var(--theme-color) !important;
      }
      /* 深色模式下，归档页面文章标题悬浮时的文字颜色 */
      .dark #theme-hexo a[class*='dark:hover:text-indigo-300']:hover {
        color: var(--theme-color) !important;
      }

      /* 设置了从上到下的渐变黑色 */
      #theme-hexo .header-cover::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: linear-gradient(
          to bottom,
          rgba(0, 0, 0, 0.55) 0%,
          rgba(0, 0, 0, 0.28) 24%,
          rgba(0, 0, 0, 0.34) 50%,
          rgba(0, 0, 0, 0.28) 76%,
          rgba(0, 0, 0, 0.62) 100%
        );
      }

      /* Custem */
      .tk-footer {
        opacity: 0;
      }

      // 选中字体颜色
      ::selection {
        background: color-mix(in srgb, var(--theme-color) 30%, transparent);
      }

      // 自定义滚动条
      ::-webkit-scrollbar {
        width: 5px;
        height: 5px;
      }

      ::-webkit-scrollbar-track {
        background: transparent;
      }

      ::-webkit-scrollbar-thumb {
        background-color: var(--theme-color);
      }

      * {
        scrollbar-width: thin;
        scrollbar-color: var(--theme-color) transparent;
      }

      ${themeConsoleStyle('hexo', CONFIG)}

      /* ===== 首屏美化：页面背景 / 文章卡片 / Hero / 侧栏信息卡 ===== */

      /* 浅灰底叠一道极淡渐变，避免大面积死灰；深色模式保持纯黑 */
      #theme-hexo .bg-hexo-background-gray {
        background-image: linear-gradient(180deg, #f3f4f6 0, #f5f5f5 260px);
      }
      .dark #theme-hexo .bg-hexo-background-gray {
        background-image: none;
      }

      /* 文章卡片：分层柔和阴影 + 16px 圆角，悬浮轻微抬升 */
      #theme-hexo #blog-post-card {
        border: 1px solid var(--hexo-color-border);
        border-radius: 16px;
        box-shadow: 0 1px 2px rgba(16, 24, 40, .05), 0 1px 3px rgba(16, 24, 40, .08);
        transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease;
      }
      #theme-hexo #blog-post-card:hover {
        transform: translateY(-4px);
        border-color: color-mix(in srgb, var(--theme-color) 35%, var(--hexo-color-border));
        box-shadow: 0 16px 32px -12px rgba(16, 24, 40, .22);
      }
      #theme-hexo #blog-post-card h2 {
        letter-spacing: -0.01em;
      }
      #theme-hexo #blog-post-card main {
        line-height: 1.75;
      }

      /* 侧栏卡片：同样的圆角与柔和阴影，静态不抬升 */
      #theme-hexo .card {
        border: 1px solid var(--hexo-color-border);
        border-radius: 16px;
        box-shadow: 0 1px 2px rgba(16, 24, 40, .05), 0 1px 3px rgba(16, 24, 40, .07);
      }

      /* Hero 标题 / 欢迎语：字距优化 + 入场淡入上移；加深阴影保证浅亮封面可读 */
      #theme-hexo .hero-title {
        letter-spacing: .05em;
        font-weight: 800;
        text-shadow: 0 2px 18px rgba(0, 0, 0, .65), 0 1px 4px rgba(0, 0, 0, .75);
        animation: hero-fade-up .8s ease both;
      }
      #theme-hexo .hero-greeting {
        letter-spacing: .03em;
        text-shadow: 0 1px 10px rgba(0, 0, 0, .6), 0 1px 2px rgba(0, 0, 0, .6);
        animation: hero-fade-up .8s .12s ease both;
      }
      @keyframes hero-fade-up {
        from { opacity: 0; transform: translateY(14px); }
        to { opacity: 1; transform: translateY(0); }
      }

      /* Hero 分类按钮：玻璃拟态 + 悬浮上浮；底色加深保证白字可读，悬浮反白 */
      #theme-hexo #home-nav-button a {
        border: 1px solid rgba(255, 255, 255, .28) !important;
        background: rgba(18, 18, 18, .20) !important;
        -webkit-backdrop-filter: blur(10px);
        backdrop-filter: blur(10px);
        border-radius: 14px;
        letter-spacing: .04em;
        color: #fff;
        text-shadow: 0 1px 3px rgba(0, 0, 0, .6);
        transition: transform .22s ease, background .22s ease, border-color .22s ease, box-shadow .22s ease, color .22s ease;
      }
      #theme-hexo #home-nav-button a:hover {
        background: rgba(255, 255, 255, .94) !important;
        border-color: rgba(255, 255, 255, .5) !important;
        transform: translateY(-2px);
        box-shadow: 0 10px 24px -10px rgba(0, 0, 0, .5);
        color: #1f2937 !important;
        text-shadow: none;
      }

      /* 侧栏头像描边光环 + 名字/简介层级 */
      #theme-hexo .info-avatar .rounded-full {
        border: 2px solid rgba(255, 255, 255, .9);
        box-shadow: 0 6px 18px -6px rgba(16, 24, 40, .35);
      }
      #theme-hexo .info-bio {
        color: var(--hexo-color-text-secondary);
      }

      /* 文章卡片标题 / 摘要排版 */
      #theme-hexo #blog-post-card h2 {
        line-height: 1.35;
      }
      #theme-hexo #blog-post-card h2 .menu-link {
        font-weight: 700;
      }
      #theme-hexo #blog-post-card main {
        line-height: 1.75;
        color: var(--hexo-color-text);
      }
      /* 列表卡片之间留出更舒适的纵向间距 */
      #theme-hexo #container .space-y-6 > * + * {
        margin-top: 28px;
      }

      /* 侧栏统计：名字 / 数字层级 + 悬浮底色 */
      #theme-hexo .info-name {
        font-weight: 700;
        letter-spacing: .01em;
      }
      #theme-hexo #nav > a {
        border-radius: 12px;
        transition: background-color .2s ease;
      }
      #theme-hexo #nav > a:hover {
        background: color-mix(in srgb, var(--theme-color) 8%, transparent);
      }
      #theme-hexo #nav .font-semibold {
        font-size: 1.05rem;
        color: var(--hexo-color-title);
      }

      /* 侧栏社交图标悬浮 */
      #theme-hexo .card .space-x-3 a {
        color: var(--hexo-color-text-secondary);
        transition: color .2s ease, transform .2s ease;
      }
      #theme-hexo .card .space-x-3 a:hover {
        color: var(--theme-color);
        transform: translateY(-2px);
      }

      /* 最新发布条目：悬浮底色 + 封面圆角 */
      #theme-hexo #sideRight .card a.my-3 {
        border-radius: 12px;
        padding: 4px;
        transition: background-color .2s ease;
      }
      #theme-hexo #sideRight .card a.my-3:hover {
        background: color-mix(in srgb, var(--theme-color) 7%, transparent);
      }
      #theme-hexo #sideRight .card a.my-3 .lazy-image-placeholder,
      #theme-hexo #sideRight .card a.my-3 img {
        border-radius: 8px;
      }

      /* ===== 文章页：外层白卡 / 上下篇导航 / 版权块；归档 / 分类索引 ===== */

      /* 文章外层卡片：分层柔和阴影 + 圆角 */
      #theme-hexo .article {
        border: 1px solid var(--hexo-color-border);
        border-radius: 16px;
        box-shadow: 0 1px 2px rgba(16, 24, 40, .05), 0 1px 3px rgba(16, 24, 40, .08);
      }

      /* 上下篇导航卡片：白底圆角 + 悬浮抬升 */
      #theme-hexo .adjacent-card {
        background-color: var(--hexo-color-card);
        border: 1px solid var(--hexo-color-border);
        border-radius: 14px;
        box-shadow: 0 1px 2px rgba(16, 24, 40, .05), 0 1px 3px rgba(16, 24, 40, .07);
        transition: transform .22s ease, border-color .22s ease, box-shadow .22s ease;
      }
      #theme-hexo .adjacent-card:hover {
        transform: translateY(-2px);
        border-color: color-mix(in srgb, var(--theme-color) 35%, var(--hexo-color-border));
        box-shadow: 0 12px 24px -12px rgba(16, 24, 40, .25);
      }
      #theme-hexo .adjacent-card .lazy-image-placeholder,
      #theme-hexo .adjacent-card img {
        border-radius: 8px;
      }

      /* 版权声明块：圆角（保留左侧主题色竖条） */
      #theme-hexo article .border-indigo-500 {
        border-radius: 12px;
      }

      /* 归档页条目：悬浮底色 + 圆角 */
      #theme-hexo .archive-item {
        border-radius: 10px;
        transition: background-color .2s ease, border-color .2s ease;
      }
      #theme-hexo .archive-item:hover {
        background: color-mix(in srgb, var(--theme-color) 7%, transparent);
      }

      /* 分类索引条目：圆角芯片 + 悬浮底色 */
      #theme-hexo #category-list > a > div {
        border-radius: 10px;
        transition: background-color .2s ease;
      }
      #theme-hexo #category-list > a:hover > div {
        background: color-mix(in srgb, var(--theme-color) 8%, transparent);
      }
  `}</style>
  )
}

export { Style }
