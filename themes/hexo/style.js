/* eslint-disable react/no-unknown-property */
import Head from 'next/head'
import { themeConsoleStyle } from '@/lib/themeConsoleStyle'
import { siteConfig } from '@/lib/config'
import CONFIG from './config'

/**
 * 这里的css样式只对当前主题生效
 * 主题客制化css
 *
 * 纯静态选择器规则已外置到 /vendor/hexo/hexo.css（可长缓存、只下载一次）；
 * 本组件只保留“配置驱动的颜色变量”和 themeConsoleStyle 调色板——
 * 二者运行时从站点配置取值，必须内联进 HTML。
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
    <>
      <Head>
        <link rel='stylesheet' href='/vendor/hexo/hexo.css' />
      </Head>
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

        ${themeConsoleStyle('hexo', CONFIG)}
      `}</style>
    </>
  )
}

export { Style }
